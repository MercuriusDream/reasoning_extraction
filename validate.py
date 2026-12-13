"""Validate the static release and optionally stage only its public files."""
import argparse
from decimal import Decimal
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import shutil
import struct
from urllib.parse import unquote, urlsplit
import xml.etree.ElementTree as ET

from scripts.render_figures import render
from scripts.render_losses import render_section

ROOT = Path(__file__).resolve().parent
HOST = 'extraction.mercuriusdream.com'
ORIGIN = f'https://{HOST}/'
TITLE = 'Your Thoughts in AI'
PUBLIC = (
    'CNAME', 'LICENSE', 'index.html', 'favicon.svg', 'huggingface.svg', 'og.png', 'losses.json', 'corpus.json',
    'robots.txt', 'sitemap.xml', 'llms.txt', 'compute.json', 'training.json', 'styles.css', 'site.js', 'veil.js',
    'report.pdf', 'supplement.pdf', 'references.bib',
    'fonts/zalando-sans-latin.woff2', 'fonts/zen-kaku-gothic-new-kirigumo.woff2',
    'fonts/OFL-ZalandoSans.txt', 'fonts/OFL-ZenKakuGothicNew.txt',
)


def require(condition, message):
    if not condition:
        raise SystemExit(message)


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.targets = set()
        self.references = []
        self.canonicals = []
        self.meta = {}
        self.headings = []
        self.in_heading = False
        self.heading_label = None
        self.disclosures = 0
        self.text = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if 'id' in values:
            key = values['id']
            require(key and key not in self.ids, f'empty or duplicate HTML ID: {key}')
            self.ids.add(key)
        for attr in ('aria-controls', 'aria-labelledby', 'aria-describedby', 'for'):
            if attr in values:
                require(values[attr] and values[attr].strip(), f'empty {attr} on <{tag}>')
                self.targets.update(values[attr].split())
        if tag == 'details':
            self.disclosures += 1
        if not self.disclosures:
            obsolete = {'metric-tabs', 'bar-row', 'pareto-chart', 'score-table', 'task-panel', 'benchmark-card'}
            require(tag != 'table' and not obsolete.intersection(values.get('class', '').split()),
                    'benchmark UI must not appear in the main narrative')
        require(tag not in ('blockquote', 'q') and 'data-transcript' not in values,
                'only aggregate corpus information belongs on this site')
        if tag == 'h1':
            self.in_heading = True
            self.headings.append('')
            self.heading_label = values.get('aria-label')
        if tag == 'html':
            require(values.get('lang'), 'missing document language')
        if tag == 'meta' and ('property' in values or 'name' in values):
            self.meta[values.get('property', values.get('name'))] = values.get('content')
        if tag == 'link' and values.get('rel') == 'canonical':
            self.canonicals.append(values.get('href'))
            return
        for field in ('href', 'src'):
            if field in values:
                self.references.append((tag, field, values[field]))

    def handle_endtag(self, tag):
        if tag == 'h1':
            self.in_heading = False
        if tag == 'details':
            self.disclosures -= 1

    def handle_data(self, data):
        self.text.append(data)
        if self.in_heading:
            self.headings[-1] += data


def check_aggregate_text(text, name):
    # Guard against accidental transcript formatting/quotes without needing any source records.
    require(not re.search(r'(?im)^\s*(participant|interviewer|respondent)(?:\s+#?\d+)?\s*:', text),
            f'possible transcript speaker in {name}')
    require(not re.search(r'[“"][^”"\n]{80,}[”"]', text), f'review long quotation in {name}')


def validate_page(root):
    markup = (root / 'index.html').read_text(encoding='utf-8')
    losses = json.loads((root / 'losses.json').read_text(encoding='utf-8'))
    require(render_section(losses) in markup, 'stale loss charts: run python3 scripts/render_losses.py')
    require(render(markup, root) == markup, 'stale comparison figures: run python3 scripts/render_figures.py')
    page = Page()
    page.feed(markup)
    page.close()
    require(page.headings == [TITLE], 'the sibling morph requires one h1 with the exact English title')
    require(page.heading_label in (None, TITLE), 'incorrect accessible h1 name')
    require(page.disclosures == 0, 'unbalanced disclosure tags')
    require({'main', 'losses', 'reply-test', 'search', 'subset', 'compute', 'evaluation'} <= page.ids,
            'missing public fragment target')
    require(page.meta.get('og:title') == TITLE, 'incorrect social title')
    check_aggregate_text(''.join(page.text), 'index.html')
    require(page.canonicals == [ORIGIN] and page.meta.get('og:url') == ORIGIN, 'incorrect canonical or og:url')
    require(page.meta.get('og:image') == ORIGIN + 'og.png?v=2', 'incorrect og:image')
    for field in ('title', 'description', 'image', 'image:alt'):
        require(page.meta.get('og:' + field) and page.meta.get('twitter:' + field) == page.meta['og:' + field],
                f'inconsistent social metadata: {field}')
    require(page.meta.get('citation_pdf_url') == ORIGIN + 'report.pdf', 'incorrect academic metadata')
    require(all(f'ref-{n}' in page.ids and f'cite-{n}' in page.ids for n in range(1, 11)), 'incomplete references')
    for pdf in ('report.pdf', 'supplement.pdf'):
        raw = (root / pdf).read_bytes()
        require(raw.startswith(b'%PDF-') and raw.rstrip().endswith(b'%%EOF') and b'/StructTreeRoot' in raw,
                f'expected a complete tagged document: {pdf}')
    bib = (root / 'references.bib').read_text()
    require(len(set(re.findall(r'^@\w+\{([^,]+),', bib, re.M))) == 11, 'expected report and ten bibliography entries')
    image = (root / 'og.png').read_bytes()
    require(image.startswith(b'\x89PNG\r\n\x1a\n') and len(image) > 24, 'invalid og.png')
    width, height = struct.unpack('>II', image[16:24])
    require([page.meta.get('og:image:' + key) for key in ('width', 'height')] == [str(width), str(height)],
            'og:image dimensions do not match og.png')
    for tag, field, reference in page.references:
        require(reference, f'empty {field} on <{tag}>')
        url = urlsplit(reference)
        if url.scheme or url.netloc:
            require(tag == 'a' and url.scheme in ('https', 'mailto'), f'unexpected external {field}: {reference}')
            continue
        path = unquote(url.path).lstrip('/') or 'index.html'
        require(path in PUBLIC, f'unpublished local {field} on <{tag}>: {reference}')
        if path == 'index.html' and url.fragment:
            page.targets.add(unquote(url.fragment))
    require(page.targets <= page.ids, f'missing anchor or ARIA targets: {sorted(page.targets - page.ids)}')
    css = (root / 'styles.css').read_text(encoding='utf-8')
    require(not re.search(r'@import\b', css, re.I), 'stylesheet imports are not bundled')
    for asset in re.findall(r'''url\(\s*['"]?([^'"\s)]+)''', css, re.I):
        url = urlsplit(asset)
        require(not url.scheme and not url.netloc and url.path.lstrip('/') in PUBLIC,
                f'unpublished CSS asset: {asset}')
    for name in ('site.js', 'veil.js'):
        source = (root / name).read_text(encoding='utf-8')
        require(not re.search(r'https?://', source.replace('https://mercuriusdream.com/', '')),
                f'unexpected external dependency in {name}')
        for module in re.findall(r'''\b(?:from\s+|import\s*\(?\s*)['"]([^'"]+)['"]''', source):
            require(module.startswith(('./', '/')) and module.removeprefix('./').lstrip('/') in PUBLIC,
                    f'unpublished module in {name}: {module}')
    return page


def validate(root):
    for name in PUBLIC:
        path = root / name
        require(path.is_file() and path.resolve() == path, f'missing or linked public file: {name}')
        require(path.stat().st_size, f'empty public file: {name}')
        if name.endswith('.woff2'):
            require(path.read_bytes().startswith(b'wOF2'), f'invalid font: {name}')
    require((root / 'CNAME').read_text().strip() == HOST, 'incorrect Pages CNAME')
    require('Sitemap: ' + ORIGIN + 'sitemap.xml' in (root / 'robots.txt').read_text().splitlines(),
            'incorrect robots.txt sitemap')
    locations = ET.parse(root / 'sitemap.xml').findall('.//{http://www.sitemaps.org/schemas/sitemap/0.9}loc')
    require([loc.text for loc in locations] == [ORIGIN], 'incorrect sitemap URL')
    corpus = json.loads((root / 'corpus.json').read_text(encoding='utf-8'))
    require(corpus['release']['interviews'] == 187098 and corpus['release']['languages'] == 82,
            'incorrect public corpus totals')
    require(corpus['foundation_005_language']['interviews'] == 32768
            and corpus['foundation_005_language']['question_answer_pairs'] == 471076
            and corpus['foundation_005_language']['next_token_targets'] == 39845888,
            'incorrect Foundation-005 language totals')
    page_text = (root / 'index.html').read_text(encoding='utf-8')
    for figure, value, expected in (
            ('release interviews', corpus['release']['interviews'], '187,098'),
            ('original selection', corpus['original']['interviews'], '7,712'),
            ('F-005 interviews', corpus['foundation_005_language']['interviews'], '32,768'),
            ('F-005 pairs', corpus['foundation_005_language']['question_answer_pairs'], '471,076'),
            ('F-005 targets', corpus['foundation_005_language']['next_token_targets'], '39,845,888'),
    ):
        require(value == int(expected.replace(',', '')), f'{figure} disagrees with corpus.json')
        require(expected in page_text, f'{figure} is missing from the page: {expected}')
    require(corpus['languages']['distinct_codes'] == 82
            and sum(corpus['languages']['top'].values()) + corpus['languages']['other_codes_total'] == 187098,
            'incorrect language counts')
    for count in list(corpus['languages']['top'].values())[:3]:
        require(f'{count:,}' in page_text, f'language count is missing from the page: {count:,}')
    for stage, loss in corpus['reply_test']['nats_per_reply_token'].items():
        require(f'>{loss:.3f}<' in page_text, f'reply loss for {stage} is missing from the page')
    summary = (root / 'llms.txt').read_text(encoding='utf-8')
    require(ORIGIN in summary and summary.startswith('# ' + TITLE), 'incorrect title or canonical URL in llms.txt')
    check_aggregate_text(summary, 'llms.txt')
    page = validate_page(root)
    training = json.loads((root / 'training.json').read_text())
    require(training['source_sha256']['docs/model/measurements005.json'] ==
            json.loads((root / 'losses.json').read_text())['source_sha256'], 'different sources for training and losses')
    runs = training['language']['runs']
    require(all(r['targets'] == r['batch'] * r['updates'] * 256 for r in runs.values()), 'incorrect training volume')
    require(sum(r['targets'] for r in runs.values() if r['inherited']) == 50855936, 'incorrect inherited targets')
    require(sum(s['best_step'] for s in training['foundation_005']['stages'].values()) == 14869,
            'incorrect selected update total')
    dev = training['development']
    for branch, run in dev['runs'].items():
        points = run['points']
        require(all(p['eligible'] == (p['language_kl'] <= dev['max_language_kl'] and
                                      p['summary_kl'] <= dev['max_summary_kl']) for p in points), 'incorrect KL gate')
        require(max((p for p in points if p['eligible']), key=lambda p: p['correct'])['step'] == run['selected'],
                f'wrong development selection: {branch}')
    panel = training['blind']
    require(all(r['plain'] + r['reworded'] == r['both_correct'] for r in panel['released'].values()),
            'inconsistent blind pair counts')
    require(panel['released']['main']['both_correct'] == 162 and panel['control_correct_pairs']['word_overlap'] == 412,
            'blind outcome changed')
    compute = json.loads((root / 'compute.json').read_text(), parse_float=Decimal)
    stages = compute['stages']
    require([s['revision'] for s in stages] == ['tight-kl', 'main'], 'incorrect compute stages')
    for stage in stages:
        require(0 < stage['selected_step'] <= stage['scheduled_steps'], f'invalid step for {stage["revision"]}')
    for metric in ('training_loop_seconds', 'reference_precompute_seconds'):
        require(all(s[metric] > 0 for s in stages) and sum(s[metric] for s in stages) == compute['combined'][metric],
                f'incorrect compute total: {metric}')
    print(f'OK: {len(page.ids)} unique IDs, {len(page.references)} references, {len(PUBLIC)} public files, matching charts, exact compute totals')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--stage', type=Path, help='copy the validated release to a new directory')
    args = parser.parse_args()
    validate(ROOT)
    if args.stage:
        args.stage.mkdir()
        for name in PUBLIC:
            target = args.stage / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(ROOT / name, target)


if __name__ == '__main__':
    main()
