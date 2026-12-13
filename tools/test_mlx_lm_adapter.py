"""Integration check against run_mlx.py. Pass the path to a local checkpoint."""
import argparse
from pathlib import Path

import mlx.core as mx
from mlx_lm.generate import generate_step
from tokenizers import Tokenizer

import run_mlx
from mlx_lm_adapter import BlockAttnRes, generate, mask_markers


def check(path):
    weights = mx.load(str(path))
    tokenizer = Tokenizer.from_file(str(path.with_name('tokenizer.json')))
    model = BlockAttnRes(weights)
    # Split prefill into several chunks; compare every vocabulary score over
    # multiple steps, not only the decoded string or the first prediction.
    ids = [1, *tokenizer.encode('What time?').ids, 2, *tokenizer.encode('At noon.').ids, 3]
    prompt_length = len(ids)
    steps = generate_step(mx.array(ids), model, prefill_step_size=3, max_tokens=4,
                          stream=mx.default_stream(mx.default_device()),
                          logits_processors=[mask_markers])
    for token, logprobs in steps:
        scores = run_mlx.logits(weights, ids)[4:]
        expected = scores - mx.logsumexp(scores)
        assert mx.all(logprobs[:4] == -mx.inf).item()
        assert mx.allclose(logprobs[4:], expected, rtol=0, atol=1e-5).item()
        assert token == mx.argmax(scores).item() + 4
        ids.append(token)
    assert len(ids) == prompt_length + 4
    # Reuse the same model: no prefix should leak between requests.
    for question, passage in [
        ('Quote the exact sentence that answers this: When does the library close?',
         'The library opens at noon. It closes at six.'),
        ('What color is the door?', 'The wall is white. The door is blue.'),
    ]:
        expected = run_mlx.generate(weights, tokenizer, question, passage)
        actual = generate(model, tokenizer, question, passage)
        assert actual == expected, (actual, expected)
        print(path.name, actual)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('weights', type=Path, nargs='+')
    parser.add_argument('--cpu', action='store_true')
    args = parser.parse_args()
    if args.cpu:
        mx.set_default_device(mx.cpu)
    for file in args.weights:
        check(file)
