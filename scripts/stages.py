"""Export only stage-level observations from the two verified Foundation reports."""
import hashlib
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
METRICS = {
    'pretrain': 'Token cross-entropy', 'mid': 'Token cross-entropy', 'sft': 'Token cross-entropy',
    'dpo': 'Preference loss', 'drill': 'Supervised drill loss',
    'rlvr': 'Expected failure', 'rank': 'Expected failure', 'logic': 'Expected failure', 'bind': 'Expected failure',
    'locate': 'Greedy error', 'quote': 'Greedy error',
}


def collect(directory):
    files = [directory / name for name in ('measurements.json', 'measurements005.json')]
    earlier, latest = [json.loads(path.read_bytes()) for path in files]
    series = dict(earlier['series'])
    for stage, row in latest['stages'].items():
        series['005.' + stage] = {**row, 'validation': latest['validation'][stage]}
    output = {}
    for key, row in series.items():
        points = row['validation']
        if ([x for x, _ in points] != sorted(set(x for x, _ in points)) or points[0][0] != 0
                or points[-1][0] != row['steps'] or min(points, key=lambda p: p[1])[0] != row['best_step']):
            raise ValueError(f'Invalid selection for {key}')
        output[key] = {name: row[name] for name in ('steps', 'batch', 'lr', 'best_step', 'test', 'validation')}
        output[key]['metric'] = METRICS[key.split('.')[1]]
        output[key]['selected_weights_sha256'] = row['sha256']
    if len(output) != 21:
        raise ValueError('Incomplete archive')
    return {'sources': {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in files},
            'notes': 'Validation points are [applied update, value]. Test uses the selected update. Each task has its own scale. Expected failure includes exploration; greedy error does not. Fingerprints identify original checkpoints, not downloadable conversions.',
            'series': output}


if __name__ == '__main__':
    snapshot = collect(Path(sys.argv[1]))
    (ROOT / 'stages.json').write_text(json.dumps(snapshot, ensure_ascii=False, allow_nan=False, indent=2) + '\n')
