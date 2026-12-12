# extraction.mercuriusdream.com

A static GitHub Pages microsite for [`MercuriusDream/reasoning_extraction`](https://huggingface.co/MercuriusDream/reasoning_extraction): five open checkpoints, sealed blind results, matched controls, retention measurements, and tightly scoped H200 compute records.

No framework, package install, analytics, external fonts, or build step is required. `index.html` contains the whole readable page. JavaScript is used only for the optional two-way title/plane handoff with [mercuriusdream.com](https://mercuriusdream.com/).

## Preview

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

## Deploy

The repository is intended for GitHub Pages from the root of `main`. `CNAME` sets `extraction.mercuriusdream.com`. The DNS record should be a CNAME to `MercuriusDream.github.io`.

`llms.txt` is the compact machine-readable study summary. `compute.json` deliberately limits its claims to the two continuation runs leading to `main`; it does not invent total FLOPs, energy, cost, or project GPU-hours.

Fonts are local subsets of Zalando Sans and Zen Kaku Gothic New. Their SIL Open Font License texts are in `fonts/`.
