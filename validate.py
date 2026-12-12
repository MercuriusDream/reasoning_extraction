"""Dependency-free structural checks for the static release site."""
from html.parser import HTMLParser
import json
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.ids = []
        self.references = []
        self.h1 = 0

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if 'id' in values:
            self.ids.append(values['id'])
        if tag == 'h1':
            self.h1 += 1
        for field in ('href', 'src'):
            if field in values:
                self.references.append((tag, field, values[field]))


def main():
    page = Page()
    page.feed((ROOT / 'index.html').read_text())
    assert page.h1 == 1, 'exactly one h1 is required'
    assert len(page.ids) == len(set(page.ids)), 'duplicate HTML IDs'
    for tag, field, reference in page.references:
        if reference.startswith('#'):
            assert reference[1:] in page.ids, f'missing anchor target: {reference}'
            continue
        parsed = urlsplit(reference)
        if parsed.scheme or reference.startswith('//') or reference.startswith('mailto:'):
            continue
        path = ROOT / parsed.path.lstrip('/')
        assert path.is_file(), f'missing local {field} on <{tag}>: {reference}'
    for name in ('styles.css', 'veil.js'):
        text = (ROOT / name).read_text()
        assert '@import' not in text and 'http://' not in text and 'https://' not in text, f'external dependency in {name}'
    compute = json.loads((ROOT / 'compute.json').read_text())
    assert round(sum(s['training_loop_seconds'] for s in compute['stages']), 2) == compute['combined']['training_loop_seconds']
    assert round(sum(s['reference_precompute_seconds'] for s in compute['stages']), 2) == compute['combined']['reference_precompute_seconds']
    assert len(compute['stages']) == 2
    print(f'OK: {len(page.ids)} unique IDs, {len(page.references)} references, local assets present, compute totals exact')


if __name__ == '__main__':
    main()
