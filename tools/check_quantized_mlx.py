"""Compare packed inference with an explicitly unpacked MLX reference on CPU."""
import argparse
from pathlib import Path

import mlx.core as mx
from run_mlx import logits


def check(path):
    packed, metadata = mx.load(str(path), return_metadata=True)
    bits = int(metadata['bits'])
    if bits not in (3, 4, 6, 8) or metadata['group_size'] != '64' or metadata['mode'] != 'affine':
        raise ValueError('Unsupported quantization')
    with mx.stream(mx.cpu):
        dense = {}
        matrices = 0
        for key, value in packed.items():
            if value.ndim == 1:
                dense[key] = value
            elif key.endswith('.weight'):
                matrices += 1
                name = key.removesuffix('.weight')
                dense[key] = mx.dequantize(value, packed[name + '.scales'],
                                           packed[name + '.biases'], group_size=64, bits=bits)
        if matrices != 49:
            raise ValueError('Expected 48 linear matrices and one shared embedding')
        errors = []
        for length in (1, 17, 256):
            ids = [(i * 7919 + 1) % 16384 for i in range(length)]
            actual, expected = logits(packed, ids), logits(dense, ids)
            error = mx.max(mx.abs(actual - expected)).item()
            if not error < 1e-4:
                raise AssertionError(f'{path}, length {length}: max logit error {error}')
            errors.append(error)
    return max(errors)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('weights', type=Path, nargs='+')
    for file in parser.parse_args().weights:
        print(file, check(file))
