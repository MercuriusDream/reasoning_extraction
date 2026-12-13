"""Run Block AttnRes with mlx-lm's single-sequence generate_step API."""
import argparse
from pathlib import Path

import mlx.core as mx
import mlx.nn as nn
from mlx_lm.generate import generate_step
from mlx_lm.models.cache import ArraysCache
from tokenizers import Tokenizer

from run_mlx import logits


class BlockAttnRes(nn.Module):
    def __init__(self, weights):
        super().__init__()
        self.weights = weights

    def make_cache(self):
        # One fresh token history per generation, not a layer-wise KV cache.
        return [ArraysCache(1)]

    def __call__(self, inputs, cache=None):
        if inputs.ndim != 2 or inputs.shape[0] != 1:
            raise ValueError('Expected one unpadded sequence')
        if cache is not None:
            history = cache[0]
            # mlx-lm sends prefill chunks, then individual tokens (including
            # the final prompt token). Recompute attention over all of them.
            if history[0] is not None:
                inputs = mx.concatenate([history[0], inputs], axis=1)
            history[0] = inputs
        return logits(self.weights, inputs[0])[None, None, :]


def mask_markers(tokens, scores):
    return mx.where(mx.arange(scores.shape[-1]) < 4, -mx.inf, scores)


def generate(model, tokenizer, question, passage):
    q, a = (tokenizer.encode(text).ids for text in (question, passage))
    ids = [1, *q, 2, *a, 3]
    if len(ids) > 192 or any(token < 5 for token in q + a):
        raise ValueError('Use plain text and at most 192 prompt tokens including markers')
    output = []
    # generate_step computes one token ahead: 192 + 64 still fits the context.
    for token, _ in generate_step(mx.array(ids), model, max_tokens=64,
                                  stream=mx.default_stream(mx.default_device()),
                                  logits_processors=[mask_markers]):
        if token == 4:
            return tokenizer.decode(output).strip(), True
        output.append(token)
    return tokenizer.decode(output).strip(), False


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path, help='Folder with tokenizer.json and weights')
    parser.add_argument('--weights', type=Path, default=Path('model.safetensors'))
    parser.add_argument('--question', default='When does the library close?')
    parser.add_argument('--passage', default='The library opens at noon. It closes at six.')
    parser.add_argument('--raw', action='store_true', help='Omit the quotation instruction')
    parser.add_argument('--cpu', action='store_true')
    args = parser.parse_args()
    if args.cpu:
        mx.set_default_device(mx.cpu)
    question = args.question if args.raw else 'Quote the exact sentence that answers this: ' + args.question
    model = BlockAttnRes(mx.load(str(args.directory / args.weights)))
    tokenizer = Tokenizer.from_file(str(args.directory / 'tokenizer.json'))
    result, stopped = generate(model, tokenizer, question, args.passage)
    print(result)
    if not stopped:
        parser.exit(2, 'Reached the 64-token limit without an end marker.\n')
