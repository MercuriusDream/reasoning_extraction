"""Build or remeasure six storage formats for each of the five reasoning_extraction branches.

All five branches come from the Foundation-005 checkpoint. See the release README for the input layout.

Only the open, synthetic probes in probes.json enter the model. Predictions never leave
this process. Each probe yields two orders x two questions x two candidate continuations.
"""
import argparse
import hashlib
import json
from pathlib import Path
import statistics
import time

import torch
from tokenizers import Tokenizer
from native_model import Config, Student
from run import load, export_fp8, export_gguf, generate

BRANCHES = {
    'base': 'c8ed9a9bb2bc573866fcecb75a211e6051efdd50',
    'plain-control': '5a6a44e1f0624af4a561d03bca83f47ce77936b1',
    'tight-kl': '2489c005ebbd16171142a8b3c20b416cf082bbf2',
    'main': 'fb65b887257441d582d39e7f2640877e1fb9bcb5',
    'unpinned-rep1': '08f6bcd43a8461d366f257cb9fd547db1c8df4ce',
}
FORMATS = ['f32', 'f16', 'q8_0', 'fp8', 'q6_k', 'q4_0']
PROBES = Path(__file__).with_name('probes.json')
PREFIX = 'Quote the exact sentence that answers this: '


def sha(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def inputs(tokenizer):
    rows = []
    scenes = json.loads(PROBES.read_text(encoding='utf8'))
    assert len(scenes) == 24
    for scene in scenes:
        answers = scene['sentences']
        assert len(set(answers)) == len(set(scene['questions'])) == 2
        for direction in (1, -1):
            context = tokenizer.encode(' '.join(answers[::direction])).ids
            for i, q in enumerate(scene['questions']):
                prompt = [1, *tokenizer.encode(PREFIX + q).ids, 2, *context, 3]
                for choice in (i, 1 - i):
                    target = tokenizer.encode(answers[choice]).ids + [4]
                    assert len(prompt) <= 192 and len(target) < 64
                    rows.append((prompt, target))
    return rows


def predict(model, rows):
    # Causal attention makes right-padding immaterial. The chosen output positions
    # are the last prompt token through the last candidate token, inclusive.
    nll, complete, tokens = [], [], []
    for start in range(0, len(rows), 8):
        batch = rows[start:start+8]
        n = max(len(t) for _, t in batch)
        length = max(len(p)+len(t)-1 for p, t in batch)
        ids = torch.zeros(len(batch), length, dtype=torch.long)
        pos = torch.zeros(len(batch), n, dtype=torch.long)
        for i, (p, t) in enumerate(batch):
            ids[i, :len(p)+len(t)-1] = torch.tensor(p+t[:-1])
            pos[i, :len(t)] = torch.arange(len(p)-1, len(p)+len(t)-1)
        scores = model(ids, positions=pos)[:, :, 4:].log_softmax(-1)
        for i, (_, target) in enumerate(batch):
            logp = scores[i, :len(target)]
            gold = torch.tensor(target) - 4
            nll.append(-logp[torch.arange(len(target)), gold].double().mean().item())
            if i % 2 == 0:
                pred = logp.argmax(-1)
                complete.append(torch.equal(pred, gold))
                tokens.extend(pred.tolist())
    wins = [a < b for a, b in zip(nll[::2], nll[1::2], strict=True)]
    return {'nats': statistics.mean(nll[::2]), 'ranked': sum(wins),
            'ranked_pairs': sum(a and b for a,b in zip(wins[::2],wins[1::2])),
            'exact_tokens': sum(complete), 'exact_pairs': sum(a and b for a,b in zip(complete[::2],complete[1::2])),
            'both_orders': sum(all(complete[i:i+4]) for i in range(0, len(complete), 4)),
            'positions': len(tokens)}, tokens, complete


def benchmark(model, rows):
    p = torch.tensor([rows[0][0]])
    pos = torch.tensor([[p.shape[1]-1]])
    for _ in range(3):
        model(p, positions=pos)
    times = []
    for _ in range(11):
        start = time.perf_counter()
        model(p, positions=pos)
        times.append(round(1000 * (time.perf_counter() - start), 3))
    return {'prefill_tokens': p.shape[1], 'prefill_ms': times}


@torch.inference_mode()
def evaluate(src, dest, build):
    result = {'schema_version': 1, 'probes_sha256': sha(PROBES), 'torch': str(torch.__version__),
              'threads': torch.get_num_threads(), 'variants': []}
    model = Student(Config()).eval()
    for branch, revision in BRANCHES.items():
        if build:
            original = src / branch / 'model.safetensors'
            source, text = load(original)
            digest = sha(original)
            if digest + '  model.safetensors' not in (original.parent/'SHA256SUMS').read_text():
                raise ValueError('Bad source checksum')
            assert (dest/'tokenizer.json').read_text(encoding='utf8') == text
        else:
            source, text = load(dest / f'foundation005-{branch}-f32.gguf')
            digest = None
        assert len(source) == 122 and sum(v.numel() for v in source.values()) == 97573632
        tok = Tokenizer.from_str(text)
        rows = inputs(tok)
        norm2 = sum(v.double().square().sum().item() for v in source.values())
        for fmt in FORMATS:
            path = dest / (f'foundation005-{branch}-{fmt}' + ('.safetensors' if fmt == 'fp8' else '.gguf'))
            if build and not path.exists():
                if fmt == 'fp8':
                    export_fp8(path, source)
                else:
                    export_gguf(path, source, text, fmt)
            start = time.perf_counter()
            state, actual = load(path)
            model.load_state_dict(state, strict=True, assign=True)
            restore = round(1000 * (time.perf_counter() - start), 2)
            assert actual == text and all(t.dtype == torch.float32 and torch.isfinite(t).all() for t in state.values())
            assert all(torch.equal(t, state[k]) for k,t in source.items() if fmt == 'f32' or t.ndim == 1)
            error2 = sum((v.double()-state[k]).square().sum().item() for k,v in source.items())
            metrics, tokens, exact = predict(model, rows)
            if fmt == 'f32':
                baseline = tokens, exact
            # Exercise the public greedy path on one prompt, independently of the batched test.
            first = json.loads(PROBES.read_text())[0]
            answer, stopped = generate(model, tok, PREFIX+first['questions'][0], ' '.join(first['sentences']))
            assert not exact[0] or (stopped and answer == first['sentences'][0])
            record = {'branch': branch, 'revision': revision, 'source_sha256': digest, 'format': fmt,
                      'file': path.name, 'sha256': sha(path), 'bytes': path.stat().st_size,
                      'restore_ms': restore, 'relative_l2': (error2/norm2)**0.5, **metrics,
                      'changed': sum(a != b for a,b in zip(baseline[0],tokens,strict=True)),
                      'lost': sum(a and not b for a,b in zip(baseline[1],exact)),
                      'gained': sum(b and not a for a,b in zip(baseline[1],exact)), **benchmark(model,rows)}
            result['variants'].append(record)
            print(branch, fmt, metrics, 'changes:',record['changed'],flush=True)
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path, help='folder of variants and tokenizer.json')
    parser.add_argument('--build-from', type=Path, help='source folder with one verified SafeTensors snapshot per branch')
    parser.add_argument('--out', default='replication.json', type=Path)
    args = parser.parse_args()
    torch.set_num_threads(4)
    data = evaluate(args.build_from, args.directory, args.build_from is not None)
    with args.out.open('x') as out:
        json.dump(data, out, indent=2, allow_nan=False)
        out.write('\n')
