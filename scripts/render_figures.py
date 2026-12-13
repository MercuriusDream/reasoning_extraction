"""Render the article's comparison figures from checked-in aggregate data only."""
from html import escape
import json
from pathlib import Path
from textwrap import indent

ROOT = Path(__file__).resolve().parents[1]
LANGUAGES = {
    'en': 'English', 'es': 'Spanish', 'pt': 'Portuguese', 'ja': 'Japanese', 'fr': 'French',
    'de': 'German', 'ko': 'Korean', 'it': 'Italian', 'ru': 'Russian', 'zh': 'Chinese',
}


def bar(label, value, display, ceiling):
    if not 0 <= value <= ceiling:
        raise ValueError(f'Out of range: {label}')
    return (f'    <li><span>{escape(label)}</span>'
            f'<svg aria-hidden="true" viewBox="0 0 {ceiling} 1" preserveAspectRatio="none">'
            f'<rect width="{value}" height="1"/></svg><span>{escape(display)}</span></li>')


def bars(key, title, rows, ceiling, caption):
    """Keep labels and values in the document; only bar lengths depend on SVG."""
    lines = [f'<figure class="comparison" id="{key}" aria-labelledby="{key}-title">',
             f'  <h3 id="{key}-title">{escape(title)}</h3>', '  <ul>']
    lines.extend(bar(label, value, display, ceiling) for label, value, display in rows)
    lines.extend(['  </ul>', f'  <figcaption>{caption}</figcaption>', '</figure>'])
    return '\n'.join(lines)


def countries(corpus):
    names = {'US': 'United States', 'JP': 'Japan', 'BR': 'Brazil', 'IN': 'India', 'DE': 'Germany',
             'FR': 'France', 'KR': 'South Korea', 'IT': 'Italy', 'MX': 'Mexico', 'GB': 'United Kingdom'}
    data = corpus['countries']
    counts = data['top']
    if sum(counts.values()) + data['other_codes_total'] + data['missing'] != corpus['release']['interviews']:
        raise ValueError('Country counts do not cover the public release')
    return bars('countries', 'Interviews by country',
                [(names[k], n, f'{n:,}') for k, n in counts.items()], max(counts.values()),
                f'The ten largest counts in the public release. The other {data["distinct_codes"]-len(counts)} '
                f'country codes cover {data["other_codes_total"]:,} interviews. Another {data["missing"]} have no country code. '
                'These counts describe who shared an interview, not national opinion. <a href="/corpus.json">Country counts</a>')


def languages(corpus):
    data = corpus['languages']
    counts = data['top']
    total = corpus['release']['interviews']
    other = data['distinct_codes'] - len(counts)
    if sum(counts.values()) + data['other_codes_total'] != total or set(counts) != set(LANGUAGES):
        raise ValueError('Language counts do not cover the public release')
    pairs = [(LANGUAGES[k], v) for k, v in counts.items()] + [(f'Other {other}', data['other_codes_total'])]
    return bars('languages', 'Interviews by language',
                [(name, count, f'{count:,}') for name, count in pairs], max(counts.values()),
                f'English accounts for {counts["en"] / total:.1%} of the public interviews. '
                f'The other {total - counts["en"]:,} interviews are absent from this model’s training data. '
                '<a href="/corpus.json">Language counts</a>')


def panel(blind):
    groups = ('direct', 'near', 'extra')
    names = {'direct': 'Direct', 'near': 'Similar', 'extra': 'Three sentences'}
    n = blind['pairs_per_group']
    lines = ['<figure class="panel" aria-labelledby="panel-title">',
             '  <h3 id="panel-title">Both sentences correct</h3>',
             '  <div hidden role="group" aria-label="Scenario group">',
             '    <button type="button" aria-pressed="true">All</button>']
    for group in groups:
        lines.append(f'    <button type="button" aria-pressed="false">{names[group]}</button>')
    lines += ['  </div>', '  <ul aria-live="polite" aria-atomic="true">']
    for key, values in blind['group_successes'].items():
        total = sum(values.values())
        expected = (blind['control_correct_pairs'][key] if key == 'word_overlap'
                    else blind['released'][key]['both_correct'])
        if total != expected or any(not 0 <= values[g] <= n for g in groups):
            raise ValueError(f'Invalid group counts for {key}')
        counts = ','.join(str(v) for v in [total] + [values[g] for g in groups])
        label = 'Word overlap' if key == 'word_overlap' else key
        lines.append(f'    <li data-counts="{counts}"><span>{label}</span>'
                     f'<span aria-hidden="true"><i style="width:{total/(3*n):.4%}"></i></span>'
                     f'<span>{total} / {3*n}</span></li>')
    lines += ['  </ul>', '  <figcaption>Each group contributes 256 pairs. The word-overlap rule wins overall. '
              'All five branches and the rule solve fewer than 6% of the three-sentence pairs.</figcaption>', '</figure>']
    return '\n'.join(lines)


def tradeoff(blind):
    """Two distinct tasks; each observation is one released checkpoint."""
    lines = ['<figure id="tradeoff" aria-labelledby="tradeoff-title">',
             '  <h3 id="tradeoff-title">Recognizing a reply and choosing a quotation</h3>',
             '  <div class="y-label">Matched replies out of 128</div>',
             '  <div class="plane">']
    for value in range(116, 129, 3):
        lines.append(f'    <span class="y-tick" aria-hidden="true" style="bottom:{(value-116)/12:.0%}">{value}</span>')
    for value in range(0, 301, 75):
        lines.append(f'    <span class="x-tick" aria-hidden="true" style="left:{value/300:.0%}">{value}</span>')
    for branch, row in blind['released'].items():
        x, y = row['both_correct'], row['matches']
        if not (0 <= x <= 300 and 116 <= y <= 128):
            raise ValueError(f'Outside plot: {branch}')
        text = f'{branch}: {y}/128 matched replies · {x}/768 correct pairs'
        lines.append(f'    <span class="observation {branch}" style="left:{x/300:.4%};bottom:{(y-116)/12:.4%}" '
                     f'tabindex="0" role="img" aria-label="{text}"><span>{branch}</span></span>')
    main = blind['released']['main']
    lines += ['  </div>', '  <div class="x-label">Correct quotation pairs out of 768</div>',
              f'  <div class="reading" aria-live="polite">main: {main["matches"]}/128 matched replies · {main["both_correct"]}/768 correct pairs</div>',
              '  <figcaption>Each point is a released branch. I tested matching on interview replies and quotation on fictional passages. '
              '<code>base</code> matched every reply and solved zero quotation pairs. <code>unpinned-rep1</code> solved the most pairs '
              'and missed ten matches. The vertical axis starts at 116 to show the differences.</figcaption>', '</figure>']
    return '\n'.join(lines)


def training_figures(data):
    runs = data['language']['runs']
    stages = data['foundation_005']['stages']
    total = sum(row['targets'] for row in runs.values() if row['inherited'])
    duration = sum(row['seconds'] for row in stages.values())
    names = {'init': '003 language', 'pretrain': '005 language', 'mid': 'Midtraining',
             'sft': 'Summary SFT', 'dpo': 'DPO (base)', 'main': 'main'}
    matching = data['matching']
    blind = data['blind']
    return {
        'panel': panel(blind),
        'tradeoff': tradeoff(blind),
        'exposure': bars('exposure', 'Next-token targets per language run',
                         [(key, row['targets'], f'{row["targets"]:,}') for key, row in runs.items()],
                         max(row['targets'] for row in runs.values()),
                         f'The released model inherited <strong>{total:,} targets</strong> across 002, 003 and 005, '
                         'before counting any text replayed during later tasks. The 001 pilot is shown for comparison only.'),
        'holdout': bars('holdout', 'Language test loss · nats per target',
                        [(key, row['test_nats_per_target'], f'{row["test_nats_per_target"]:.3f}') for key, row in runs.items()], 5,
                        'I scored the same 4,096 next-token targets each time. Shorter bars mean better predictions. '
                        'Each score reflects changes to both the data and the training schedule.'),
        'stage-time': bars('stage-time', 'Checkpoint Foundation-005 · time by stage',
                           [('Language' if key == 'pretrain' else names[key],
                             row['seconds'], f'{row["seconds"] / 60:.2f} min') for key, row in stages.items()],
                           max(row['seconds'] for row in stages.values()),
                           f'These four runs took <strong>{duration / 60:.2f} minutes</strong> in all. '
                           'The timers include local evaluation and updates beyond the selected checkpoint. '
                           'They exclude earlier runs, teacher generation, setup, verification and the two experimental branches.'),
        'matching': bars('matching', 'Correctly matched replies out of 128',
                         [(names[key], count, str(count)) for key, count in matching['correct'].items()], matching['cases'],
                         'By midtraining the model could already pick the right reply in 127 cases. '
                         'I supplied the summary and asked the model to rank the replies.'),
        'wording': wording(data['literal'], names),
        'development': development(data['development']['runs']),
        'swap': bars('swap', 'Both questions correct · 576 reworded pairs',
                     [(branch, row['reworded'], str(row['reworded'])) for branch, row in blind['released'].items()],
                     blind['reworded_pairs'],
                     'These are the five released branches of Foundation-005. The highest score came from <code>unpinned-rep1</code>, '
                     'which had already failed the development check for changes to the model’s language predictions.'),
    }


def wording(literal, names):
    # Each track has the same denominator. Keep the two labels visible even for zero successes.
    lines = ['<figure class="comparison" id="wording" aria-labelledby="wording-title">',
             '  <h3 id="wording-title">Literal excerpts out of 128</h3>']
    for key, pair in literal['successes'].items():
        lines.extend([f'  <h4>{names[key]}</h4>', '  <ul>'])
        lines.extend(bar(label.capitalize(), count, str(count), literal['cases']) for label, count in pair.items())
        lines.append('  </ul>')
    lines.extend(['  <figcaption>On the same replies, <code>base</code> copied 66 excerpts with the ordinary instruction '
                  'and none with the reworded one. After synthetic training, <code>main</code> recovered some reworded '
                  'cases but lost many ordinary ones.</figcaption>', '</figure>'])
    return '\n'.join(lines)


def development(runs):
    def plot(branches, low, high, title, description):
        end = runs[branches[0]]['points'][-1]['step']
        lines = ['<figure>', f'  <h3>{title}</h3>', f'  <svg role="img" aria-label="{description}">']
        for tick in (low, (low + high) // 2, high):
            y = 100 * (high - tick) / (high - low)
            lines.append(f'    <line class="grid" x2="100%" y1="{y}%" y2="{y}%"/>')
            lines.append(f'    <text x="-10" y="{y}%" dy=".35em" text-anchor="end">{tick}</text>')
        for branch in branches:
            run = runs[branch]
            previous = None
            lines.append(f'    <g class="{branch}">')
            for p in run['points']:
                step, count = p['step'], p['correct']
                if not low <= count <= high or not 0 <= step <= end:
                    raise ValueError('Development point outside plot')
                x, y = f'{100 * step / end:.4f}%', f'{100 * (high - count) / (high - low):.4f}%'
                if previous:
                    lines.append(f'      <line class="series" x1="{previous[0]}" y1="{previous[1]}" x2="{x}" y2="{y}"/>')
                previous = x, y
            for p in run['points']:
                step, count = p['step'], p['correct']
                x, y = f'{100 * step / end:.4f}%', f'{100 * (high - count) / (high - low):.4f}%'
                mark = 'winner' if step == run['selected'] else 'point' if p['eligible'] else 'excluded'
                lines.append(f'      <circle class="{mark}" cx="{x}" cy="{y}" r="{6 if mark == "winner" else 3.5}">'
                             f'<title>{branch} · update {step:,} · {count}/2,048 · language KL {p["language_kl"]:.4f} · '
                             f'summary KL {p["summary_kl"]:.4f}</title></circle>')
            lines.append('    </g>')
        lines.extend(['    <text y="100%" dy="1.9em">0</text>',
                      f'    <text x="100%" y="100%" dy="1.9em" text-anchor="end">{end:,} updates</text>',
                      '  </svg>', f'  <figcaption>{description}</figcaption>', '</figure>'])
        return '\n'.join(lines)

    return '\n'.join(['<div class="curves development">',
                      indent(plot(['plain-control', 'tight-kl'], 0, 600, 'First run · correct pairs out of 2,048',
                                  'With varied instructions (solid line), the selected checkpoint scored 530 at update 10,000. '
                                  'The plain-only control (dashed line) scored 321 at update 12,000.'), '  '),
                      indent(plot(['main'], 520, 580, 'Second run · same test, closer scale',
                                  'The second run started from 530. I selected update 1,500 with 560 correct pairs. '
                                  'Update 2,000 scored 565, but its language KL was 0.160, above the 0.15 limit.'), '  '),
                      '</div>'])


def render(text, root):
    figures = {
        'languages': languages(json.loads((root / 'corpus.json').read_text())),
        'countries': countries(json.loads((root / 'corpus.json').read_text())),
        **training_figures(json.loads((root / 'training.json').read_text())),
    }
    for key, figure in figures.items():
        start, end = (f'<!-- {key}:{boundary} -->' for boundary in ('begin', 'end'))
        if text.count(start) != 1 or text.count(end) != 1 or text.index(start) >= text.index(end):
            raise ValueError(f'Expected one marker pair for {key}')
        text = text[:text.index(start) + len(start)] + '\n' + indent(figure, '        ') + '\n        ' + text[text.index(end):]
    return text


if __name__ == '__main__':
    page = ROOT / 'index.html'
    page.write_text(render(page.read_text(), ROOT))
