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

ROOT = Path(__file__).resolve().parent
HOST = 'extraction.mercuriusdream.com'
ORIGIN = f'https://{HOST}/'
TITLE = 'Your Thoughts in AI'
PUBLIC = (
    'CNAME', 'LICENSE', 'index.html', 'favicon.svg', 'og.png',
    'robots.txt', 'sitemap.xml', 'llms.txt', 'compute.json', 'styles.css', 'site.js', 'veil.js',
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
        if tag == 'meta' and 'property' in values:
            self.meta[values['property']] = values.get('content')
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
    page = Page()
    page.feed((root / 'index.html').read_text(encoding='utf-8'))
    page.close()
    require(len(page.headings) == 1, 'exactly one h1 is required')
    require(' '.join((page.heading_label or page.headings[0]).split()) == TITLE, 'incorrect h1 name')
    require(page.disclosures == 0, 'unbalanced disclosure tags')
    require({'main', 'compute', 'evaluation'} <= page.ids, 'missing public fragment target')
    require(page.meta.get('og:title') == TITLE, 'incorrect social title')
    check_aggregate_text(''.join(page.text), 'index.html')
    require(page.canonicals == [ORIGIN] and page.meta.get('og:url') == ORIGIN, 'incorrect canonical or og:url')
    require(page.meta.get('og:image') == ORIGIN + 'og.png', 'incorrect og:image')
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
    summary = (root / 'llms.txt').read_text(encoding='utf-8')
    require(ORIGIN in summary and summary.startswith('# ' + TITLE), 'incorrect title or canonical URL in llms.txt')
    check_aggregate_text(summary, 'llms.txt')
    page = validate_page(root)
    compute = json.loads((root / 'compute.json').read_text(), parse_float=Decimal)
    stages = compute['stages']
    require([s['revision'] for s in stages] == ['tight-kl', 'main'], 'incorrect compute stages')
    for stage in stages:
        require(0 < stage['selected_step'] <= stage['scheduled_steps'], f'invalid step for {stage["revision"]}')
    for metric in ('training_loop_seconds', 'reference_precompute_seconds'):
        require(all(s[metric] > 0 for s in stages) and sum(s[metric] for s in stages) == compute['combined'][metric],
                f'incorrect compute total: {metric}')
    print(f'OK: {len(page.ids)} unique IDs, {len(page.references)} references, {len(PUBLIC)} public files, exact compute totals')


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
