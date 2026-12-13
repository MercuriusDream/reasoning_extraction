"""Compare the MLX port with native_model.py from a trusted local checkpoint."""
import argparse
import sys
from pathlib import Path

import torch
from safetensors.torch import load_file
from run_mlx import Tokenizer, generate, logits, mx


def main(root):
    sys.path.insert(0, str(root.resolve()))
    from native_model import Config, Student
    model = Student(Config()).eval()
    path = str(root / 'model.safetensors')
    model.load_state_dict(load_file(path))
    weights = mx.load(path)
    tokenizer = Tokenizer.from_file(str(root / 'tokenizer.json'))
    for length in (1, 17, 192, 256):
        ids = [(i * 7919 + 1) % 16384 for i in range(length)]
        ref = model(torch.tensor([ids]))[0, -1]
        for device in (mx.cpu, mx.gpu):
            with mx.stream(device):
                actual = torch.tensor(logits(weights, ids).tolist())
            print(device, length, 'max absolute error:', (actual - ref).abs().max().item())
            if device == mx.cpu:
                torch.testing.assert_close(actual, ref, atol=1e-4, rtol=1e-5)
            if not torch.isfinite(actual).all() or actual[4:].argmax() != ref[4:].argmax():
                raise AssertionError(f'Invalid logits or different next token on {device}')
    passage = 'I left my bag at the station. I bought a ticket online.'
    for q in ('Evidence: Where did I leave my bag?', 'Evidence: How did I buy a ticket?'):
        ids = [1, *tokenizer.encode(q).ids, 2, *tokenizer.encode(passage).ids, 3]
        output = []
        for _ in range(64):
            token = model(torch.tensor([ids + output]))[0, -1, 4:].argmax().item() + 4
            if token == 4:
                break
            output.append(token)
        expected = tokenizer.decode(output).strip(), len(output) < 64
        for device in (mx.cpu, mx.gpu):
            with mx.stream(device):
                if generate(weights, tokenizer, q, passage) != expected:
                    raise AssertionError(f'Different greedy result on {device} for {q}')
        print(q, expected)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    with torch.inference_mode():
        main(parser.parse_args().directory)
