"""Convert a reasoning_extraction FP32 checkpoint to packed MLX affine weights."""
import argparse
from hashlib import file_digest
from pathlib import Path

import mlx.core as mx


def convert(source, target, bits):
    if bits not in (4, 8) or target.exists() or target.suffix != '.safetensors':
        raise ValueError('Choose 4 or 8 bits and a new .safetensors output')
    weights = mx.load(str(source))
    if weights['embed.weight'].shape != (16384, 768) or sum(x.size for x in weights.values()) != 97573632:
        raise ValueError('Expected a reasoning_extraction checkpoint')
    with source.open('rb') as f:
        digest = file_digest(f, 'sha256').hexdigest()
    packed = {}
    for key, value in weights.items():
        if value.dtype != mx.float32 or value.ndim not in (1, 2):
            raise ValueError(f'Unexpected source tensor: {key}')
        if value.ndim == 1:
            packed[key] = value
            continue
        name = key.removesuffix('.weight')
        packed[key], packed[name + '.scales'], packed[name + '.biases'] = mx.quantize(
            value, group_size=64, bits=bits, mode='affine')
    mx.save_safetensors(str(target), packed, metadata={
        'source_sha256': digest, 'bits': str(bits), 'group_size': '64', 'mode': 'affine',
        'mlx_version': mx.__version__})


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('target', type=Path)
    parser.add_argument('--bits', type=int, choices=(4, 8), required=True)
    args = parser.parse_args()
    convert(args.source, args.target, args.bits)
