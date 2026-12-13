# Your Thoughts in AI

[Your Thoughts in AI](https://extraction.mercuriusdream.com/) follows people’s answers about AI from interview transcripts to pretraining data for a small language model. The model learned to predict the next token in both the interviewer’s questions and the participants’ replies.

[Research report (PDF)](report.pdf) · [Methods and results (PDF)](supplement.pdf) · [BibTeX](references.bib) · [Five released checkpoints](https://huggingface.co/MercuriusDream/reasoning_extraction)

**Citation:** mercuriusdream. (2026). *Your Thoughts in AI*. Independent technical report, December 13. [extraction.mercuriusdream.com/report.pdf](https://extraction.mercuriusdream.com/report.pdf).

## From interviews to training data

The Anthropic Institute’s [*Your thoughts on AI*, public release v1](https://institute.anthropic.com/your-thoughts-on-ai/download/) contains **187,098 interviews in 82 languages**. Anthropic released the corpus under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This independent project used a filtered English subset.

The model inherited 50,855,936 next-token targets before replay from the language stages of Foundation-002, 003 and 005. Foundation-001 was a separate pilot. The later 003 specialist checkpoints and 004 were not ancestors of 005.

One interview can supply many question–answer pairs. Foundation-005 continued training an earlier model on **471,076 pairs from 32,768 additional English interviews**. This language training stage covered 39,845,888 next-token prediction targets, including the markers that separate questions and replies.

The selection is not representative of public opinion. Generated text should never be attributed to a participant. This static site publishes no raw interview excerpts and does not run the model. No endorsement by Anthropic is implied.

[Plain-text overview](llms.txt) · [Model and training history](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/main/NOTICE.md) · [Compute record](compute.json) for two later synthetic training runs only, **not interview pretraining**.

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

[training.json](training.json) contains language-stage volumes, test losses, timings, matched-answer and excerpt tests, development histories and blind quotation results. Each source is identified by a SHA-256 digest. The blind protocol and released evaluation are linked by the protocol digest. The deterministic word-overlap control solved 412/768 fictional pairs; `main` solved 162/768. These are not estimates about interview participants.

Run `python3 scripts/render_figures.py` to regenerate the static comparison charts and development traces. No source records are required. For maintainers with the original aggregate archive, `python3 scripts/training_snapshot.py ARCHIVE EVALUATION_JSON PROTOCOL_JSON` refreshes the allowlisted numeric fields. Use the immutable evaluation URL in `training.json` and the matching protocol serialized with sorted keys, two-space indentation and a final newline. The archive, individual interviews and job logs are not part of this repository.

## Validation loss curves

[losses.json](losses.json) contains the recorded validation points for the four Foundation-005 stages leading to `base`, not the later synthetic quotation runs. Each point is `[optimizer update, validation loss]`. Test loss is reported separately and was not used to pick the checkpoint.

`python3 scripts/render_losses.py` regenerates the inline SVGs from the checked-in snapshot, without the original corpus or any JavaScript. To refresh the snapshot and graphs together, pass `--source /path/to/docs/model/measurements005.json`. The build checks that the graphs match the snapshot.

## Publish

Set **Settings → Pages → Source** to **GitHub Actions**. The [workflow](.github/workflows/pages.yml) validates the site, stages the public files listed in [validate.py](validate.py) and tests them in Chrome. Pull requests run checks only. Pushes to `main` and manual runs on `main` deploy the tested static files and verify published checksums.

- To stage the same files locally, run `python3 validate.py --stage /path/to/new-directory` with a destination that does not yet exist.
- With a local preview running, `node scripts/publication.mjs` prints the report and supplement from the same static figures and bibliography and renders the 2400 × 1260 social card from [og.html](og.html). It checks page fit before printing. Set `EXTRACTION_TEST_URL` to use a different local preview. Then run `uv run scripts/check_papers.py --metadata` to set the PDF metadata and verify the tagged PDFs, links and key values. Omit `--metadata` for a read-only check. Run validation and browser tests again before publishing.
- The official source paper and the independent project reports are different works. See [the Institute’s report](https://institute.anthropic.com/your-thoughts-on-ai/analysis/what-half-a-million-people-want-from-ai.pdf) for study methods and findings. The project PDFs report only aggregate model results.
- Configure the Pages custom domain as `extraction.mercuriusdream.com` (see [CNAME](CNAME)) and point the `extraction` DNS CNAME to `MercuriusDream.github.io`.

The [site code](LICENSE) uses AGPL v3. The local Zalando Sans and Zen Kaku Gothic New subsets use the [SIL Open Font License](fonts/). The [Hugging Face logo](https://huggingface.co/front/assets/huggingface_logo-noborder.svg) identifies the model host and belongs to Hugging Face.
