# Your Thoughts in AI

I trained a small English decoder on interviews about AI. It matched 128 supplied summaries to the right replies. When I asked for an exact excerpt, it passed 66 cases. When I rephrased the request it passed zero. [Your Thoughts in AI](https://extraction.mercuriusdream.com/) follows that result from the training data to a blind test of sentence choice.

- [Deep dive](https://extraction.mercuriusdream.com/deep-dive/) · [16-page PDF](deep-dive.pdf). Eleven chapters trace the search index, allocations, training decisions, controls, statistical uncertainty, compute and copying checks.
- [Model card](https://extraction.mercuriusdream.com/model-card/) · [12-page PDF](model-card.pdf). I document five checkpoints, how to use them, their training recipe and their failure modes.

[Research report (PDF)](report.pdf) · [Methods and results (PDF)](supplement.pdf) · [BibTeX](references.bib) · [Five released checkpoints](https://huggingface.co/MercuriusDream/reasoning_extraction)

**Citation:** mercuriusdream. (2026). *Your Thoughts in AI*. Independent technical report, December 13. [extraction.mercuriusdream.com/report.pdf](https://extraction.mercuriusdream.com/report.pdf).

## From interviews to training data

The Anthropic Institute’s [*Your thoughts on AI*, public release v1](https://institute.anthropic.com/your-thoughts-on-ai/download/) contains **187,098 interviews in 82 languages**. Anthropic released the corpus under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This independent project used a filtered English subset.

The model inherited 50,855,936 next-token targets before replay from the language stages of Foundation-002, 003 and 005. Foundation-001 was a separate pilot. The later 003 specialist checkpoints and 004 were not ancestors of 005.

One interview can supply many question–answer pairs. Foundation-005 continued training an earlier model on **471,076 pairs from 32,768 additional English interviews**. This language training stage covered 39,845,888 next-token prediction targets, including the markers that separate questions and replies.

The study recruited volunteers who used Claude. I publish aggregate measurements and a fictional usage example. The model can invent quotations. Keep participant information private and always check generated text against the source.

[Plain-text overview](llms.txt) · [Model and training history](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/main/NOTICE.md) · [Compute record](compute.json) for the two synthetic training runs leading to `main`.

## Develop locally

From the repository root, use [Bun](https://bun.sh/) and Python 3.9 or later:

```sh
bun run build    # validate the static files; no bundle is generated
bun run dev      # serve the checkout at http://localhost:8000/
bun run preview  # same dependency-free static server
```

The static preview needs no package install. Open [localhost:8000](http://localhost:8000/) at the top of the page to see the introduction. The opening and closing quotation marks are built from first-person pronouns (“I” and “we”) in different languages. Only the temporary title changes language and reading direction, showing one of three sets of six translations before it settles on English. Each set includes a right-to-left language (Arabic, Hebrew or Persian). The English article, accessible heading and title shared with the homepage stay in place. The translations are not examples from the interviews or a list of training languages.

Following a link ends the introduction. Scrolling, typing or clicking empty space does not interrupt it. With reduced motion, the title and section headings start in their final form and plots appear full-size. The numbered references and their backlinks also work without JavaScript.

For browser tests, leave the preview running and use a second terminal with Google Chrome installed:

```sh
bun install --frozen-lockfile
bun run test     # set EXTRACTION_TEST_URL to test another server
```

`bun run test:live` targets the deployed site, not the local preview.

## Figures and data

[corpus.json](corpus.json) holds the aggregate counts drawn in the scale and reply-test figures: the public release, the English selection, Foundation-005 language training, and the reply losses for five checkpoints. `python3 validate.py` checks that the page's figures match it.

[training.json](training.json) contains language-stage volumes, test losses, timings, matched-answer and excerpt tests, development histories and blind quotation results. Each source is identified by a SHA-256 digest. The blind protocol and released evaluation are linked by the protocol digest. The deterministic word-overlap control solved 412/768 fictional pairs; `main` solved 162/768. The interactive comparison breaks those totals down by scenario group. Each group contains 16 scenarios and 256 pairs.

Run `python3 scripts/render_figures.py` to regenerate the static comparison charts and development traces. No source records are required. For maintainers with the original aggregate archive, `python3 scripts/training_snapshot.py ARCHIVE EVALUATION_JSON PROTOCOL_JSON` refreshes the allowlisted numeric fields. Use the immutable evaluation URL in `training.json` and the matching protocol serialized with sorted keys, two-space indentation and a final newline. The archive, individual interviews and job logs are not part of this repository.

## Validation loss curves

[losses.json](losses.json) contains the recorded validation points for the four Foundation-005 stages leading to `base`, not the later synthetic quotation runs. Each point is `[optimizer update, validation loss]`. Test loss is reported separately and was not used to pick the checkpoint.

`python3 scripts/render_losses.py` regenerates the inline SVGs from the checked-in snapshot, without the original corpus or any JavaScript. To refresh the snapshot and graphs together, pass `--source /path/to/docs/model/measurements005.json`. The build checks that the graphs match the snapshot.

## Publish

Set **Settings → Pages → Source** to **GitHub Actions**. The [workflow](.github/workflows/pages.yml) validates the site, stages the public files listed in [validate.py](validate.py) and tests them in Chrome. Pull requests run checks only. Pushes to `main` and manual runs on `main` deploy the tested static files and verify published checksums.

- To stage the same files locally, run `python3 validate.py --stage /path/to/new-directory` with a destination that does not yet exist.
- Edit the eleven reviewed fragments under [docs/chapters](docs/chapters) or refresh [docs/model-card.md](docs/model-card.md) from the generated `main` card on the Hub. `bun scripts/editions.mjs` builds the static pages with shared navigation, references and artwork. `bun scripts/editions.mjs --check` verifies the checked-in results. Use Bun 1.4.2 for the Markdown renderer.
- Run `node scripts/social.mjs` to render the three 2400 × 1260 covers from [og.html](og.html). With a local preview running, `node scripts/publication.mjs` prints the report and supplement, and `node scripts/companions.mjs` prints the deep dive and model card. Both check page fit. Set `EXTRACTION_TEST_URL` for an alternate preview. Run `uv run scripts/check_papers.py --metadata` to set PDF metadata and verify all four tagged PDFs, contents links and key values. Omit `--metadata` for a read-only check. Run validation and browser tests again before publishing.
- The official source paper and the independent project reports are different works. See [the Institute’s report](https://institute.anthropic.com/your-thoughts-on-ai/analysis/what-half-a-million-people-want-from-ai.pdf) for study methods and findings. The project PDFs report only aggregate model results.
- Configure the Pages custom domain as `extraction.mercuriusdream.com` (see [CNAME](CNAME)) and point the `extraction` DNS CNAME to `MercuriusDream.github.io`.

The [site code](LICENSE) uses AGPL v3. The local Zalando Sans and Zen Kaku Gothic New subsets use the [SIL Open Font License](fonts/). The [Hugging Face logo](https://huggingface.co/front/assets/huggingface_logo-noborder.svg) identifies the model host and belongs to Hugging Face.
