"""Apple Silicon inference for reasoning_extraction FP32, BF16 or MLX affine SafeTensors."""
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
    packed = table.dtype == mx.uint32
    if packed:
        bits = {72: 3, 96: 4, 144: 6, 192: 8}.get(table.shape[-1])
        if not bits or table.shape[0] != 16384 or weights['embed.scales'].shape != (16384, 12):
            raise ValueError('Expected 3/4/6/8-bit affine MLX weights, group size 64')
    elif table.shape != (16384, 768) or table.dtype not in (mx.float32, mx.bfloat16):
        raise ValueError('Expected FP32, BF16 or packed MLX weights')

    def linear(x, name):
        w = weights[name + '.weight']
        if not packed:
            # BF16 projections with an FP32 residual stream and attention scores.
            return (x.astype(w.dtype) @ w.T).astype(mx.float32)
        return mx.quantized_matmul(x, w, weights[name + '.scales'], weights[name + '.biases'],
                                   transpose=True, group_size=64, bits=bits)

    def norm(x, name):
        return mx.fast.rms_norm(x, weights[name + '.weight'].astype(mx.float32), 1e-6)

    def mix(sources, name):
        values = mx.stack(sources)
        keys = norm(values, name + '.keys')
        scores = keys @ weights[name + '.query'].astype(mx.float32)
        return (values * mx.softmax(scores, axis=0)[..., None]).sum(axis=0)

    def rotate(x):
        return mx.fast.rope(x, 64, traditional=False, base=10000., scale=1., offset=0)

    positions = mx.arange(t)
    causal = positions[:, None] >= positions[None, :]
    indices = mx.array(ids)
    embedding = table[indices]
    if packed:
        embedding = mx.dequantize(embedding, weights['embed.scales'][indices],
                                  weights['embed.biases'][indices], group_size=64, bits=bits)
    blocks = [embedding.astype(mx.float32)]
    partial = None
    for i in range(12):
        p = f'layers.{i}.'
        sources = blocks if partial is None else blocks + [partial]
        x = mix(sources, p + 'before_attention') if i else blocks[0]
        qkv = linear(norm(x, p + 'pre'), p + 'attn.qkv')
        q, k, v = qkv.reshape(1, t, 3, 12, 64).transpose(2, 0, 3, 1, 4)
        # Keep scores and probabilities in FP32 for parity with the CPU runner.
        scores = (rotate(q) @ rotate(k).swapaxes(-1, -2)) / 8
        value = mx.softmax(mx.where(causal, scores, -mx.inf), axis=-1) @ v
        out = linear(value.transpose(0, 2, 1, 3).reshape(t, 768), p + 'attn.out')
        partial = out if partial is None else partial + out
        x = mix(blocks + [partial], p + 'before_ff')
        gate, up = mx.split(linear(norm(x, p + 'post'), p + 'gate_up'), 2, axis=-1)
        partial = partial + linear(gate * mx.sigmoid(gate) * up, p + 'down')
        if (i + 1) % 3 == 0:
            blocks.append(partial)
            partial = None
    last = mix([block[-1:] for block in blocks], 'readout')
    return linear(norm(last, 'norm'), 'embed')[0]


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
    parser.add_argument('directory', type=Path, help='Folder with tokenizer.json and weights')
    parser.add_argument('--weights', type=Path, default=Path('model.safetensors'),
                        help='SafeTensors filename relative to the directory')
    parser.add_argument('--question', default='When does the library close?')
    parser.add_argument('--passage', default='The library opens at noon. It closes at six.')
    parser.add_argument('--raw', action='store_true', help='Use the question as written, without the quotation instruction')
    parser.add_argument('--cpu', action='store_true', help='Use MLX CPU for closer numerical agreement')
    args = parser.parse_args()
    if args.cpu:
        mx.set_default_device(mx.cpu)
    question = args.question if args.raw else 'Quote the exact sentence that answers this: ' + args.question
    result, stopped = generate(mx.load(str(args.directory / args.weights)),
                               Tokenizer.from_file(str(args.directory / 'tokenizer.json')),
                               question, args.passage)
    print(result)
    if not stopped:
        parser.exit(2, 'Reached the 64-token limit without an end marker.\n')
