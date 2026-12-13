# /// script
# requires-python = ">=3.11"
# dependencies = ["pymupdf>=1.25,<3"]
# ///
"""Check publication PDFs. Pass --metadata immediately after printing to set the PDF author."""
import argparse
from pathlib import Path
from urllib.parse import urlsplit

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
PAPERS = {
    'paper.pdf': (22, 'When copying is not answering: Paired tests of evidence selection in a 97.6-million-parameter language model', ['Abstract', '21.09', '28.39', '103/129', '1,342', 'Q6_K', 'Figure 12', 'Rajpurkar']),
    'foundation.pdf': (47, 'Your Thoughts in AI: Foundation', ['187,098', '71,985', '97,573,632', '50.7%', '412']),
    'system-card.pdf': (11, 'Your Thoughts in AI: System Card', ['187,098', '50.7%', '21 original weight files', 'SHA256SUMS']),
    'report.pdf': (7, 'Your Thoughts in AI', ['143,773', '50,855,936', '412 of 768', '21.09%']),
    'supplement.pdf': (6, 'Your Thoughts in AI: Methods and Results', ['97,573,632', '14,869', '0.1465', '762', '1,879.18']),
    'deep-dive.pdf': (16, 'Your Thoughts in AI: Deep Dive', ['3,023,595', '72,384', '14.06', '28.39', '31.20']),
    'model-card.pdf': (12, 'Your Thoughts in AI: Model Card', ['97,573,632', '162/768', '129/576', '0.1596', 'AutoModelForCausalLM']),
}


KEYWORDS = 'reasoning_extraction, English interviews, language modeling, evidence selection, Foundation-005'


def check(name, metadata):
    path = ROOT / name
    count, title, expected = PAPERS[name]
    if metadata:
        with pymupdf.open(path) as doc:
            doc.set_metadata({**doc.metadata, 'author': 'mercuriusdream',
                              'subject': 'Independent research on language modeling and question-conditioned quotation',
                              'keywords': KEYWORDS})
            raw = doc.tobytes(garbage=3, deflate=True)
        path.write_bytes(raw)
    with pymupdf.open(path) as doc:
        assert (len(doc), doc.metadata['title'], doc.metadata['author']) == (count, title, 'mercuriusdream')
        assert doc.get_toc() and doc.xref_get_key(doc.pdf_catalog(), 'StructTreeRoot')[0] == 'xref'
        text = ' '.join(' '.join(p.get_text().split()) for p in doc)
        assert doc.metadata['keywords'] == KEYWORDS, name
        for phrase in expected + ['reasoning_extraction', 'References', 'Handa', 'Kimi Team', 'Rafailov']:
            assert phrase in text, (name, phrase)
        for i, page in enumerate(doc, 1):
            assert f'{i} / {count}' in page.get_text(), (name, i)
            for link in page.get_links():
                if 'uri' in link:
                    url = urlsplit(link['uri'])
                    assert url.scheme == 'https' and url.hostname not in {'localhost', '127.0.0.1'}, link
                else:
                    assert 0 <= link.get('page', -1) < count, link
        if name == 'paper.pdf':
            assert len(doc.get_toc()) >= 22
            assert all(len(page.get_text()) > 500 for page in doc)
            for page in doc:
                for block in page.get_text('blocks'):
                    assert page.rect.contains(pymupdf.Rect(*block[:4])), block
        if name in ('deep-dive.pdf', 'model-card.pdf', 'system-card.pdf', 'foundation.pdf'):
            destinations = [link['page'] for link in doc[0].get_links() if 'page' in link]
            assert destinations == sorted(destinations) and destinations[-1] == count - 1
            assert len(destinations) == {'deep-dive.pdf': 12, 'foundation.pdf': 16}.get(name, 10)
        print(f'{name}: {count} tagged pages, metadata, references, links and key results verified')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--metadata', action='store_true')
    args = parser.parse_args()
    for filename in PAPERS:
        with pymupdf.open(ROOT / filename) as source:
            stale = source.metadata['author'] != 'mercuriusdream' or source.metadata['keywords'] != KEYWORDS
        check(filename, args.metadata and stale)
