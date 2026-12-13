"""Apple Silicon inference for original reasoning_extraction FP32 SafeTensors."""
import argparse
from pathlib import Path

import mlx.core as mx
from tokenizers import Tokenizer


def logits(weights, ids):
    """Last-position logits for one unpadded sequence, without a KV cache."""
    t = len(ids)
    if not 1 <= t <= 256:
        raise ValueError('Expected 1–256 tokens')
    table = weights['embed.weight']
    if table.shape != (16384, 768) or table.dtype != mx.float32:
        raise ValueError('Use the original FP32 model.safetensors')

    def norm(x, name):
        return mx.fast.rms_norm(x, weights[name + '.weight'], 1e-6)

    def mix(sources, name):
        values = mx.stack(sources)
        keys = norm(values, name + '.keys')
        scores = keys @ weights[name + '.query']
        return (values * mx.softmax(scores, axis=0)[..., None]).sum(axis=0)

    def rotate(x):
        return mx.fast.rope(x, 64, traditional=False, base=10000., scale=1., offset=0)

    positions = mx.arange(t)
    causal = positions[:, None] >= positions[None, :]
    blocks = [table[mx.array(ids)]]
    partial = None
    for i in range(12):
        p = f'layers.{i}.'
        sources = blocks if partial is None else blocks + [partial]
        x = mix(sources, p + 'before_attention') if i else blocks[0]
        qkv = norm(x, p + 'pre') @ weights[p + 'attn.qkv.weight'].T
        q, k, v = qkv.reshape(1, t, 3, 12, 64).transpose(2, 0, 3, 1, 4)
        # Keep scores and probabilities in FP32 for parity with the CPU runner.
        scores = (rotate(q) @ rotate(k).swapaxes(-1, -2)) / 8
        value = mx.softmax(mx.where(causal, scores, -mx.inf), axis=-1) @ v
        out = value.transpose(0, 2, 1, 3).reshape(t, 768) @ weights[p + 'attn.out.weight'].T
        partial = out if partial is None else partial + out
        x = mix(blocks + [partial], p + 'before_ff')
        gate, up = mx.split(norm(x, p + 'post') @ weights[p + 'gate_up.weight'].T, 2, axis=-1)
        partial = partial + (gate * mx.sigmoid(gate) * up) @ weights[p + 'down.weight'].T
        if (i + 1) % 3 == 0:
            blocks.append(partial)
            partial = None
    last = mix([block[-1:] for block in blocks], 'readout')
    return norm(last, 'norm')[0] @ table.T


def generate(weights, tokenizer, question, passage):
    q, a = (tokenizer.encode(text).ids for text in (question, passage))
    ids = [1, *q, 2, *a, 3]
    if len(ids) > 192 or any(token < 5 for token in q + a):
        raise ValueError('Use plain text and at most 192 prompt tokens including markers')
    output = []
    for _ in range(64):
        token = mx.argmax(logits(weights, ids + output)[4:]).item() + 4
        if token == 4:
            break
        output.append(token)
    return tokenizer.decode(output).strip(), len(output) < 64


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('--question', default='When does the library close?')
    parser.add_argument('--passage', default='The library opens at noon. It closes at six.')
    parser.add_argument('--raw', action='store_true', help='Use the question as written, without the quotation instruction')
    parser.add_argument('--cpu', action='store_true', help='Use MLX CPU for closer numerical agreement')
    args = parser.parse_args()
    if args.cpu:
        mx.set_default_device(mx.cpu)
    question = args.question if args.raw else 'Quote the exact sentence that answers this: ' + args.question
    result, stopped = generate(mx.load(str(args.directory / 'model.safetensors')),
                               Tokenizer.from_file(str(args.directory / 'tokenizer.json')),
                               question, args.passage)
    print(result)
    if not stopped:
        parser.exit(2, 'Reached the 64-token limit without an end marker.\n')
