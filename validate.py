"""Validate the static release and optionally stage only its public files."""
import argparse
from decimal import Decimal
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import shutil
import struct
from urllib.parse import unquote, urljoin, urlsplit
import xml.etree.ElementTree as ET

from scripts.render_figures import render
from scripts.render_losses import render_section

ROOT = Path(__file__).resolve().parent
HOST = 'extraction.mercuriusdream.com'
ORIGIN = f'https://{HOST}/'
TITLE = 'Your Thoughts in AI'
PAGES = {'': 'report.pdf', 'deep-dive/': 'deep-dive.pdf', 'model-card/': 'model-card.pdf', 'system-card/': 'system-card.pdf', 'paper/': 'paper.pdf'}
ROUTES = (*PAGES, 'playground/')
SCRIPTS = ('site.js', 'veil.js', 'interview.js', 'interview-model.js', 'interview-gpu.js')
PUBLIC = (
    'paper.md', 'comparisons.json', 'precision.json', 'CNAME', 'LICENSE', 'favicon.svg', 'huggingface.svg', 'losses.json', 'corpus.json',
    'robots.txt', 'sitemap.xml', 'llms.txt', 'compute.json', 'training.json', 'styles.css', *SCRIPTS,
    'playground.css', 'social-05.png', 'playground/social-05.png',
    *(directory + name for directory in ROUTES for name in ('index.html', 'og.png', 'social-04.png')),
    *PAGES.values(), 'supplement.pdf', 'references.bib', 'foundation.md', 'foundation.pdf', 'stages.json', 'system-card.md',
    'fonts/zalando-sans-latin.woff2', 'fonts/zen-kaku-gothic-new-kirigumo.woff2',
    'fonts/OFL-ZalandoSans.txt', 'fonts/OFL-ZenKakuGothicNew.txt',
)


def require(condition, message):
    if not condition:
        raise SystemExit(message)


class Page(HTMLParser):
    def __init__(self, directory):
        super().__init__()
        self.essay = not directory
        self.playground = directory == 'playground/'
        self.ids = set()
        self.anchors = set()
        self.targets = set()
        self.references = []
        self.canonicals = []
        self.meta = {}
        self.headings = []
        self.in_heading = False
        self.heading_label = None
        self.disclosures = 0
        self.code_depth = 0
        self.text = []
        self.prose = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if 'id' in values:
            key = values['id']
            require(key and key not in self.anchors, f'empty or duplicate HTML ID: {key}')
            self.ids.add(key)
            self.anchors.add(key)
        if tag == 'a' and 'name' in values and values['name'] != values.get('id'):
            key = values['name']
            require(key and key not in self.anchors, f'empty or duplicate anchor name: {key}')
            self.anchors.add(key)
        for attr in ('aria-controls', 'aria-labelledby', 'aria-describedby', 'for'):
            if attr in values:
                require(values[attr] and values[attr].strip(), f'empty {attr} on <{tag}>')
                self.targets.update(values[attr].split())
        if tag == 'details':
            self.disclosures += 1
        if self.essay and not self.disclosures:
            obsolete = {'metric-tabs', 'bar-row', 'pareto-chart', 'score-table', 'task-panel', 'benchmark-card'}
            require(tag != 'table' and not obsolete.intersection(values.get('class', '').split()),
                    'benchmark UI must not appear in the main narrative')
        if tag == 'textarea':
            require(self.playground and values.get('id') == 'question' and 'name' not in values,
                    'only the local interview question may be editable')
        require(tag not in ('blockquote', 'q', 'iframe') and
                not {'data-transcript', 'data-excerpt'}.intersection(values),
                'only aggregate corpus information belongs on this site')
        if tag in ('br', 'div', 'li', 'p', 'pre', 'td', 'th'):
            self.handle_data('\n')
        if tag in ('pre', 'code', 'script'):
            self.code_depth += 1
            self.prose.append(' ')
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
        if tag in ('pre', 'code', 'script'):
            self.code_depth -= 1

    def handle_data(self, data):
        self.text.append(data)
        if not self.code_depth:
            self.prose.append(data)
        if self.in_heading:
            self.headings[-1] += data


def check_aggregate_text(text, name, prose=None):
    # Speaker labels and typographic quotations are suspect even in preformatted text.
    # Only the straight-quote heuristic would mistake code string literals for prose.
    require(not re.search(r'\b(?:participant|interviewer|respondent)(?:\s+#?\d+)?\s*:', text, re.I),
            f'possible transcript speaker in {name}')
    require(not re.search(r'“[^“”]{80,}”', text) and
            not re.search(r'"[^"\n]{80,}"', text if prose is None else prose),
            f'review long quotation in {name}')


def read_aggregate(root, name, **options):
    # Check nested records, not just the totals used by the figures.
    raw_fields = {'transcript', 'transcripts', 'excerpt', 'excerpts', 'messages', 'turns', 'text',
                  'interview_id', 'participant_id', 'participant', 'interviewer', 'respondent',
                  'question', 'answer', 'reply', 'response', 'prompt'}

    def check_record(record):
        for key, value in record.items():
            require(key.lower() not in raw_fields, f'non-aggregate field in {name}: {key}')
            if isinstance(value, str):
                check_aggregate_text(value, name)
        return record

    return json.loads((root / name).read_text(encoding='utf-8'), object_hook=check_record, **options)


def validate_page(root, directory):
    name = directory + 'index.html'
    canonical = ORIGIN + directory
    markup = (root / name).read_text(encoding='utf-8')
    page = Page(directory)
    page.feed(markup)
    page.close()
    require(page.disclosures == page.code_depth == 0, f'unbalanced disclosure or code tags in {name}')
    require(len(page.headings) == 1 and page.headings[0].strip(), f'expected one nonempty h1 in {name}')
    if not directory:
        losses = json.loads((root / 'losses.json').read_text(encoding='utf-8'))
        require(render_section(losses) in markup, 'stale loss charts: run python3 scripts/render_losses.py')
        require(render(markup, root) == markup, 'stale comparison figures: run python3 scripts/render_figures.py')
        require(page.headings == [TITLE], 'the sibling morph requires one h1 with the exact English title')
        require(page.heading_label in (None, TITLE), 'incorrect accessible h1 name')
        require({'main', 'losses', 'reply-test', 'search', 'subset', 'compute', 'evaluation'} <= page.ids,
                'missing public fragment target')
        require(page.meta.get('og:title') == TITLE, 'incorrect social title')
    check_aggregate_text(''.join(page.text), name, ''.join(page.prose))
    require(page.canonicals == [canonical] and page.meta.get('og:url') == canonical,
            f'incorrect canonical or og:url in {name}')
    require('reasoning_extraction' in page.meta.get('description', ''), f'missing model name in {name}')
    cover = 'social-05.png' if page.essay or page.playground else 'social-04.png'
    require(page.meta.get('og:image') == canonical + cover, f'incorrect og:image in {name}')
    for field in ('title', 'description', 'image', 'image:alt'):
        require(page.meta.get('og:' + field) and page.meta.get('twitter:' + field) == page.meta['og:' + field],
                f'inconsistent social metadata in {name}: {field}')
    if page.playground:
        require({'question', 'settings', 'weight-file'} <= page.ids and 'citation_pdf_url' not in page.meta,
                'missing playground controls or unexpected academic metadata')
    else:
        require(page.meta.get('citation_pdf_url') == ORIGIN + PAGES[directory], f'incorrect citation_pdf_url in {name}')
    image = (root / directory / cover).read_bytes()
    if cover == 'social-05.png':
        require(image == (root / directory / 'social-04.png').read_bytes(), f'stale previous social URL for {name}')
    require(image == (root / directory / 'og.png').read_bytes(), f'stale OG fallback in {name}')
    require(image.startswith(b'\x89PNG\r\n\x1a\n') and len(image) > 24 and
            struct.unpack('>II', image[16:24]) == (2400, 1260), f'expected a 2400x1260 PNG: {directory}og.png')
    require([page.meta.get('og:image:' + key) for key in ('width', 'height')] == ['2400', '1260'],
            f'incorrect og:image dimensions in {name}')
    count = 0 if page.playground else (16 if directory == 'paper/' else 10)
    require({key for key in page.anchors if re.fullmatch(r'ref-\d+', key)} == {f'ref-{n}' for n in range(1, count + 1)},
            f'check numbered references in {name}')
    require(page.targets <= page.ids, f'missing ARIA or label targets in {name}: {sorted(page.targets - page.ids)}')
    return page


def validate_links(pages):
    # Resolve links after parsing every document; a fragment belongs to the destination, not the source.
    for name, page in pages.items():
        links = set()
        for tag, field, reference in page.references:
            require(reference and reference.strip(), f'empty {field} on <{tag}> in {name}')
            url = urlsplit(urljoin(ORIGIN + name, reference))
            if url.scheme != 'https' or url.netloc.lower() != HOST:
                require(tag == 'a' and urlsplit(reference).scheme in ('https', 'mailto'),
                        f'unexpected external {field} in {name}: {reference}')
                continue
            path = unquote(url.path).removeprefix('/')
            if path in ROUTES:
                path += 'index.html'
            require(path in PUBLIC, f'unpublished local {field} on <{tag}> in {name}: {reference}')
            if tag == 'script':
                require(path in SCRIPTS, f'unexpected script in {name}: {reference}')
            fragment = unquote(url.fragment)
            if path in pages and fragment:
                require(fragment in pages[path].anchors, f'missing fragment target in {name}: {reference}')
            if tag == 'a' and field == 'href':
                links.add((path, fragment))
        require(page.playground or all(('index.html', f'cite-{n}') in links for n in range(1, 11)),
                f'missing citation backlinks to the essay in {name}')
        if name == 'index.html':
            require(set(pages) - {name} <= {path for path, _ in links}, 'missing links to the companion pages')


def validate_assets(root):
    for pdf in (*PAGES.values(), 'supplement.pdf', 'foundation.pdf'):
        raw = (root / pdf).read_bytes()
        require(raw.startswith(b'%PDF-') and raw.rstrip().endswith(b'%%EOF') and b'/StructTreeRoot' in raw,
                f'expected a complete tagged document: {pdf}')
    bib = (root / 'references.bib').read_text()
    keys = re.findall(r'^@\w+\{([^,]+),', bib, re.M)
    require(len(keys) == len(set(keys)) == 23, 'expected 23 distinct bibliography entries')
    for directory, pdf in PAGES.items():
        require(ORIGIN + directory in bib and ORIGIN + pdf in bib, f'missing bibliography links for {pdf}')
    css = '\n'.join((root / name).read_text(encoding='utf-8') for name in PUBLIC if name.endswith('.css'))
    require(not re.search(r'@import\b', css, re.I), 'stylesheet imports are not bundled')
    for asset in re.findall(r'''url\(\s*['"]?([^'"\s)]+)''', css, re.I):
        url = urlsplit(asset)
        require(not url.scheme and not url.netloc and url.path.lstrip('/') in PUBLIC,
                f'unpublished CSS asset: {asset}')
    for name in SCRIPTS:
        source = (root / name).read_text(encoding='utf-8')
        require(not re.search(r'https?://', source.replace('https://mercuriusdream.com/', '')),
                f'unexpected external dependency in {name}')
        for module in re.findall(r'''\b(?:from\s+|import\s*\(?\s*)['"]([^'"]+)['"]''', source):
            require(module.startswith(('./', '/')) and module.removeprefix('./').lstrip('/') in SCRIPTS,
                    f'unpublished module in {name}: {module}')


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
    require(sorted(loc.text or '' for loc in locations) == sorted(ORIGIN + directory for directory in ROUTES),
            'expected the canonical URLs in sitemap.xml')
    manuscript = (root / 'paper.md').read_text()
    check_aggregate_text(manuscript, 'paper.md')
    require(len(manuscript.split()) > 6000 and '<!--' not in manuscript, 'incomplete manuscript')
    models = read_aggregate(root, 'comparisons.json')['models']
    require([m['overall']['paired'] for m in models] == [0,37,174,162,264], 'changed paired counts')
    measurements = read_aggregate(root, 'precision.json')['variants']
    require(len(measurements) == 30 and len({v['sha256'] for v in measurements}) == 30, 'expected 30 weight identities')
    interview = next(v for v in measurements if v['branch'] == 'base' and v['format'] == 'q4_0')
    loader = (root / 'interview-model.js').read_text(encoding='utf-8')
    require(f"const digest = '{interview['sha256']}'" in loader and
            f"const bytes = {interview['bytes']};" in loader, 'browser weights disagree with precision study')
    weight_url = ('https://huggingface.co/MercuriusDream/reasoning-extraction-gguf/resolve/'
                  '6cf33488f2f4b93e2909f7c9fa016c9b679e0d16/' + interview['file'] + '?download=true')
    require(all(f'id="weight-file" href="{weight_url}"' in (root / path).read_text(encoding='utf-8')
                for path in ('index.html', 'playground/index.html')),
            'browser interview needs the pinned base Q4_0 download')
    for m in models:
        scores = [v for v in measurements if v['branch'] == m['id']]
        require([v['format'] for v in scores] == ['f32','f16','q8_0','fp8','q6_k','q4_0'], 'incomplete precision grid')
        for v in scores:
            require(v['exact_tokens'] == scores[0]['exact_tokens'] - v['lost'] + v['gained'] and
                    0 <= 2*v['exact_pairs'] <= v['exact_tokens'] <= 96 and v['positions'] == 1342 and
                    len(v['prefill_ms']) == 11, 'inconsistent open probes')
    archive = (root / 'foundation.md').read_text(encoding='utf-8')
    check_aggregate_text(archive, 'foundation.md')
    require(len(re.findall(r'^## [0-9]{2} · ', archive, re.M)) == 15 and len(archive.split()) > 8500,
            'incomplete Foundation archive')
    stages = read_aggregate(root, 'stages.json')['series']
    require(len(stages) == 21 and sum(len(row['validation']) for row in stages.values()) == 238,
            'incomplete historical stage data')
    for key, row in stages.items():
        points = row['validation']
        require(min(points, key=lambda point: point[1])[0] == row['best_step']
                and points[-1][0] == row['steps'] and re.fullmatch(r'[0-9a-f]{64}', row['selected_weights_sha256']),
                f'wrong stage metadata for {key}')
    corpus = read_aggregate(root, 'corpus.json')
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
    countries = corpus['countries']
    require(countries['distinct_codes'] == 154 and countries['missing'] == 7
            and len(countries['top']) == 10 and sum(countries['top'].values())
            + countries['other_codes_total'] + countries['missing'] == corpus['release']['interviews'],
            'incorrect country counts')
    for count in list(corpus['languages']['top'].values())[:3]:
        require(f'{count:,}' in page_text, f'language count is missing from the page: {count:,}')
    for stage, loss in corpus['reply_test']['nats_per_reply_token'].items():
        require(f'>{loss:.3f}<' in page_text, f'reply loss for {stage} is missing from the page')
    summary = (root / 'llms.txt').read_text(encoding='utf-8')
    require(ORIGIN in summary and summary.startswith('# ' + TITLE), 'incorrect title or canonical URL in llms.txt')
    check_aggregate_text(summary, 'llms.txt')
    pages = {directory + 'index.html': validate_page(root, directory) for directory in ROUTES}
    validate_links(pages)
    for url in ('https://github.com/MercuriusDream/reasoning_extraction/tree/main/docs/mechanisms',
                'https://huggingface.co/MercuriusDream/reasoning-extraction-mlx'):
        require(f']({url})' in summary, f'missing link in llms.txt: {url}')
        for name in ('index.html', 'model-card/index.html'):
            require(('a', 'href', url) in pages[name].references, f'missing link in {name}: {url}')
    validate_assets(root)
    training = read_aggregate(root, 'training.json')
    require(training['source_sha256']['docs/model/measurements005.json'] ==
            read_aggregate(root, 'losses.json')['source_sha256'], 'different sources for training and losses')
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
    compute = read_aggregate(root, 'compute.json', parse_float=Decimal)
    stages = compute['stages']
    require([s['revision'] for s in stages] == ['tight-kl', 'main'], 'incorrect compute stages')
    for stage in stages:
        require(0 < stage['selected_step'] <= stage['scheduled_steps'], f'invalid step for {stage["revision"]}')
    for metric in ('training_loop_seconds', 'reference_precompute_seconds'):
        require(all(s[metric] > 0 for s in stages) and sum(s[metric] for s in stages) == compute['combined'][metric],
                f'incorrect compute total: {metric}')
    print(f'OK: {len(pages)} pages, {sum(len(page.references) for page in pages.values())} references, '
          f'{len(PUBLIC)} public files, matching charts, exact compute totals')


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
