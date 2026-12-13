"""Render the Foundation-005 validation curves from the public aggregate snapshot."""
import argparse
import hashlib
import json
from math import isfinite
from pathlib import Path
from textwrap import indent

ROOT = Path(__file__).resolve().parents[1]
SPECS = (
    ('pretrain', 'Language modeling', 'cross-entropy'),
    ('mid', 'Midtraining', 'cross-entropy'),
    ('sft', 'Grounded SFT', 'cross-entropy'),
    ('dpo', 'Preference (DPO)', 'logistic loss'),
)
BEGIN = '<!-- LOSS CHARTS:BEGIN -->'
END = '<!-- LOSS CHARTS:END -->'


def extract(source):
    raw = source.read_bytes()
    measurements = json.loads(raw)
    charts = []
    for key, title, metric in SPECS:
        stage = measurements['stages'][key]
        charts.append({
            'id': key, 'title': title, 'metric': metric,
            'points': measurements['validation'][key],
            'selected_step': stage['best_step'], 'test': stage['test'],
        })
    return {
        'schema_version': 1,
        'source': 'docs/model/measurements005.json',
        'source_sha256': hashlib.sha256(raw).hexdigest(),
        'x_axis': 'optimizer updates',
        'note': 'Points are [update, validation loss]. The selected step is the first minimum. Test loss is measured separately.',
        'charts': charts,
    }


def figure(chart):
    title, metric = chart['title'], chart['metric']
    observations = chart['points']
    steps = [step for step, _ in observations]
    if len(steps) < 2 or steps[0] != 0 or steps != sorted(set(steps)) or not all(type(s) is int for s in steps):
        raise ValueError(f'Invalid optimizer updates: {title}')
    test = chart['test']
    if not all(isfinite(v) and v >= 0 for v in [test] + [loss for _, loss in observations]):
        raise ValueError(f'Invalid loss: {title}')
    selected, low = min(observations, key=lambda pair: pair[1])
    high = max(value for _, value in observations)
    if selected != chart['selected_step'] or high == low:
        raise ValueError(f'Expected a selected validation minimum: {title}')

    # Percentage coordinates let the plot grow independently of the type and marker sizes.
    def x(step):
        return f'{100 * step / steps[-1]:.4f}%'

    def y(value):
        return f'{100 * (high - value) / (high - low):.4f}%'

    label = (f'{title} validation {metric} starts at {observations[0][1]:.3f} '
             f'and reaches its minimum of {low:.3f} at update {selected:,}.')
    if selected != steps[-1]:
        label += f' It ends at {observations[-1][1]:.3f} after {steps[-1]:,} updates.'
    svg = []
    for value in (high, (high + low) / 2, low):
        svg.append(f'<line class="grid" x2="100%" y1="{y(value)}" y2="{y(value)}"/>')
        svg.append(f'<text x="-12" y="{y(value)}" dy=".35em" text-anchor="end">{value:.3f}</text>')
    for (a, va), (b, vb) in zip(observations, observations[1:]):
        svg.append(f'<line class="series" x1="{x(a)}" y1="{y(va)}" x2="{x(b)}" y2="{y(vb)}"/>')
    for step, value in observations:
        svg.append(f'<circle class="point" aria-hidden="true" focusable="false" cx="{x(step)}" cy="{y(value)}" r="3">'
                   f'<title>Update {step:,} · validation {value:.6f}</title></circle>')
    # Draw the selected checkpoint last, even when the last two measurements nearly coincide.
    svg.append(f'<circle class="winner" aria-hidden="true" focusable="false" cx="{x(selected)}" cy="{y(low)}" r="6">'
               f'<title>Selected update {selected:,} · validation {low:.6f}</title></circle>')
    middle = steps[-1] // 2
    svg.append('<text x="0" y="100%" dy="1.9em">0</text>')
    svg.append(f'<text class="mid-tick" x="{x(middle)}" y="100%" dy="1.9em" text-anchor="middle">{middle:,}</text>')
    svg.append(f'<text x="100%" y="100%" dy="1.9em" text-anchor="end">{steps[-1]:,} updates</text>')
    notes = {
        'pretrain': 'The model briefly got worse on the validation text before it improved. Its lowest loss came at the last update.',
        'mid': 'Most of the drop came early. By update 1,380 the loss had fallen from 4.372 to 1.034.',
        'sft': 'Training continued to update 1,524, but the validation loss was already at its lowest by update 456. I kept that earlier checkpoint.',
        'dpo': 'I compared two candidate answers at a time. Lower loss means the model shifted probability toward the preferred answer relative to the frozen reference.',
    }
    return '\n'.join([
        '<figure>',
        f'  <h3>{title} <span>{metric}</span></h3>',
        f'  <svg role="img" aria-label="{label}">',
        indent('\n'.join(svg), '    '),
        '  </svg>',
        f'  <figcaption><span>Step {selected:,}</span> <span>Validation {low:.3f}</span> <span>Test {test:.3f}</span>',
        f'    <p>{notes[chart["id"]]}</p>',
        '  </figcaption>',
        '</figure>',
    ])


def render_section(snapshot):
    charts = snapshot['charts']
    if tuple((c['id'], c['title'], c['metric']) for c in charts) != SPECS:
        raise ValueError('Expected the four Foundation-005 loss curves in training order')
    return indent('\n'.join([
        BEGIN,
        '<section id="losses" aria-labelledby="losses-title">',
        '  <h2 id="losses-title">Validation loss <span class="draft" aria-hidden="true">by stage</span></h2>',
        '  <p class="loss-note">Each training stage leading to checkpoint Foundation-005 has its own scale. The larger dot marks the update with the lowest '
        '<span class="cited">validation loss.<sup class="fn"><a id="cite-4" href="#ref-4" aria-label="[4] Loss data">[4]</a></sup></span></p>',
        '  <div class="curves">',
        indent('\n'.join(figure(chart) for chart in charts), '    '),
        '  </div>',
        '</section>',
        END,
    ]), '      ')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, help='refresh losses.json from the canonical measurements005.json')
    args = parser.parse_args()
    data = ROOT / 'losses.json'
    snapshot = extract(args.source) if args.source else json.loads(data.read_text())
    index = ROOT / 'index.html'
    text = index.read_text()
    if text.count(BEGIN) != 1 or text.count(END) != 1 or text.index(BEGIN) >= text.index(END):
        raise ValueError('Expected one loss-chart marker region')
    start = text.rindex('\n', 0, text.index(BEGIN)) + 1
    end = text.index(END) + len(END)
    updated = text[:start] + render_section(snapshot) + text[end:]
    if args.source:
        data.write_text(json.dumps(snapshot, indent=2) + '\n')
    index.write_text(updated)
    print(f'Rendered {len(SPECS)} static validation curves')


if __name__ == '__main__':
    main()
