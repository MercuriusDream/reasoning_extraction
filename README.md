# Your Thoughts in AI

[Ask `reasoning_extraction` a question in the playground](https://extraction.mercuriusdream.com/playground/). I trained this small model on English interviews about AI. Take the interviewer’s seat, try a follow-up or ask the same question twice. Its first-person replies are generated, sometimes invented or repetitive. They don’t represent participants or public opinion. This is a specialized interview model, not a general assistant.

## People in the weights

Use a WebGPU browser on HTTPS or localhost. The first submission requests [base Q4_0](https://huggingface.co/MercuriusDream/reasoning_extraction-native-gguf/resolve/7c2ca8fd7efde94b06ef23700486aabc4345eb47/foundation005-base-q4_0.gguf?download=true) (56,238,400 bytes) from Hugging Face, or choose **Open saved weights** to use that file locally. I check the file size and SHA-256 before parsing its embedded tokenizer and weights. The page never sends interview text to a server or stores it in browser storage. The file host receives an ordinary download request, including your network address. Keep personal details out of questions.

[The UI](interview.js) retains complete exchanges in tab memory. [The tokenizer and sampler](interview-model.js) use the interview format (`Q`, question, `A`), the newest exchanges that fit in 192 input tokens, and up to 64 new tokens (top 24, temperature 0.7; stop on `SUMMARY` or `END`). [My WebGPU decoder](interview-gpu.js) reads packed Q4_0 matrices, performs the learned depth mixing and caches keys and values. Adjust temperature (0–1.5), top K (1–64) and reply length (1–64) in the settings panel. Zero temperature or top K of one gives greedy decoding. **New interview** clears the conversation; **Clear & unload** also destroys the GPU device. Reloading may reuse the browser’s HTTP cache.

The playground uses `base`, the Foundation-005 checkpoint of `reasoning_extraction` before quotation training. The papers below test separate tasks, including the selection of `main`. Sentence-copying scores do not evaluate free-form interview replies.

[Run locally on Apple Silicon with MLX](tools/mlx.md) · [4-bit and 8-bit downloads](https://huggingface.co/MercuriusDream/reasoning-extraction-mlx) · Original FP32 also supported.

## Research

- [Residual routing and optimizer design](docs/mechanisms/README.md) · Block AttnRes, additive initialization, vector Muon updates and per-head QK correction.

- [When copying is not answering](https://extraction.mercuriusdream.com/paper/) · [22-page working paper](paper.pdf) · [Markdown](paper.md). Twelve figures compare five checkpoints and three rules. The separate precision study measures all 30 variants using 24 open fictional passages.
- [Deep dive](https://extraction.mercuriusdream.com/deep-dive/) · [16-page PDF](deep-dive.pdf). Eleven chapters trace the search index, allocations, training decisions, controls, statistical uncertainty, compute and copying checks.
- [Foundation](https://extraction.mercuriusdream.com/deep-dive/#foundation) · [47-page book](foundation.pdf) · [Markdown](foundation.md). Fifteen articles on the corpus, extraction, search, training and replication.
- [System card](https://extraction.mercuriusdream.com/system-card/) · [11-page PDF](system-card.pdf) · [Markdown](system-card.md). The five historical experiments, the data behind them, capabilities, risks and release boundaries.
- [Measurements on Hugging Face](https://huggingface.co/datasets/MercuriusDream/foundation-measurements) · [238 observations across 21 training stages](stages.json). All five downloadable branches of `reasoning_extraction` come from run 005. The earlier fingerprints identify evaluated artifacts.
- [CPU runner](https://huggingface.co/MercuriusDream/reasoning_extraction#run-locally) · [Native GGUF](https://huggingface.co/MercuriusDream/reasoning_extraction-native-gguf). I packaged each release as FP32, FP16, Q8_0, Q6_K and Q4_0 GGUF plus scaled FP8 SafeTensors. The Python decoder supports all formats; the WebGPU interview supports only base Q4_0. Stock llama.cpp does not support this architecture. [LM Studio tool setup](tools/gguf.md#lm-studio) uses a separate Python MCP server; this is not native LM Studio loading. The runner in `tools/run.py` uses the adjacent `native_model.py` and files in each Hub release. The Hub runner and its card are CC BY 4.0.
- [Model card](https://extraction.mercuriusdream.com/model-card/) · [12-page PDF](model-card.pdf). I document the five released branches, how to use them, their training recipe and their failure modes.

[Research report (PDF)](report.pdf) · [Methods and results (PDF)](supplement.pdf) · [BibTeX](references.bib) · [Five released branches of `reasoning_extraction`](https://huggingface.co/MercuriusDream/reasoning_extraction)

**Citation:** mercuriusdream. (2026). *Your Thoughts in AI*. Independent technical report, December 13. [extraction.mercuriusdream.com/report.pdf](https://extraction.mercuriusdream.com/report.pdf).

## From interviews to training data

The Anthropic Institute’s [*Your thoughts on AI*, public release v1](https://institute.anthropic.com/your-thoughts-on-ai/download/) contains **187,098 interviews in 82 languages**. Anthropic released the corpus under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This independent project used a filtered English subset.

Foundation-001 through Foundation-005 are numbered checkpoints of `reasoning_extraction`. The language stages of training runs 002, 003 and 005 contributed 50,855,936 next-token targets before replay to the released weights. Run 001 was a separate pilot. Run 005 resumed from the language weights of run 003, bypassing its later specialist checkpoints and run 004.

One interview can supply many question–answer pairs. In run 005, I continued training on **471,076 pairs from 32,768 additional English interviews**. This language training stage covered 39,845,888 next-token prediction targets, including the markers that separate questions and replies.

The study recruited volunteers who used Claude. I publish aggregate measurements and a fictional usage example. The model can invent quotations. Keep participant information private and always check generated text against the source.

[Plain-text overview](llms.txt) · [Model and training history](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/main/NOTICE.md) · [Compute record](compute.json) for the two synthetic training runs leading to `main`.

## Develop locally

From the repository root, use [Bun](https://bun.sh/) and Python 3.9 or later:

```sh
bun run build    # validate the static files; no bundle is generated
bun run dev      # serve the checkout at http://localhost:8000/
bun run preview  # same dependency-free static server
```

The static preview needs no package install. Open [localhost:8000](http://localhost:8000/) at the top of the page to see the introduction. The opening and closing quotation marks are built from first-person pronouns (“I” and “we”) in different languages. The opening starts with “Your Thoughts on AI”. Sixty translations of that title crossfade in 2.93 seconds, including Arabic, Hebrew, Persian and Urdu. The last few linger as the surrounding page fades in. Scrolling or using the keyboard reveals the page immediately. English returns for a second before a stroke crosses out “on” and the words slide apart to make room for “in”. The bracketed alias stays centered above the title throughout. Its note links to Anthropic’s [post on distillation attacks](https://www.anthropic.com/news/detecting-and-preventing-distillation-attacks). Reduced motion skips the sequence. The English article, accessible heading and title shared with the homepage stay in place. The translations are not examples from the interviews or a list of training languages.

Following a link ends the introduction. Scrolling, typing or clicking empty space does not interrupt it. With reduced motion, the title and section headings start in their final form and plots appear full-size. The numbered references and their backlinks also work without JavaScript.

For browser tests, leave the preview running and use a second terminal with Google Chrome installed:

```sh
bun install --frozen-lockfile
bun run test     # set EXTRACTION_TEST_URL to test another server
```

`bun run test:live` targets the deployed site, not the local preview. To include the real WebGPU checks, set `FOUNDATION_Q4` to the absolute path of `foundation005-base-q4_0.gguf` before running `bun run test`. Four fixed questions check tokenization, first-step logits and 32 greedy token decisions against the Python decoder. A separate test disconnects the browser after loading the saved weights and exercises the interview controls.

## Figures and data

[corpus.json](corpus.json) holds the aggregate counts drawn in the scale and reply-test figures: the public release, the English selection, language training in run 005, and the reply losses for five checkpoints. `python3 validate.py` checks that the page's figures match it.

[training.json](training.json) contains language-stage volumes, test losses, timings, matched-answer and excerpt tests, development histories and blind quotation results. Each source is identified by a SHA-256 digest. The blind protocol and released evaluation are linked by the protocol digest. The deterministic word-overlap control solved 412/768 fictional pairs; `main` solved 162/768. The interactive comparison breaks those totals down by scenario group. Each group contains 16 scenarios and 256 pairs.

Run `python3 scripts/render_figures.py` to regenerate the static comparison charts and development traces. No source records are required. For maintainers with the original aggregate archive, `python3 scripts/training_snapshot.py ARCHIVE EVALUATION_JSON PROTOCOL_JSON` refreshes the allowlisted numeric fields. Use the immutable evaluation URL in `training.json` and the matching protocol serialized with sorted keys, two-space indentation and a final newline. The archive, individual interviews and job logs are not part of this repository.

## Validation loss curves

[losses.json](losses.json) contains the recorded validation points for the four stages of run 005 leading to `base`, not the later synthetic quotation runs. Each point is `[optimizer update, validation loss]`. Test loss is reported separately and was not used to pick the checkpoint.

`python3 scripts/render_losses.py` regenerates the inline SVGs from the checked-in snapshot, without the original corpus or any JavaScript. To refresh the snapshot and graphs together, pass `--source /path/to/docs/model/measurements005.json`. The build checks that the graphs match the snapshot.

## Publish

Set **Settings → Pages → Source** to **GitHub Actions**. The [workflow](.github/workflows/pages.yml) validates the site, stages the public files listed in [validate.py](validate.py) and tests them in Chrome. Pull requests run checks only. Pushes to `main` and manual runs on `main` deploy the tested static files and verify published checksums.

- To stage the same files locally, run `python3 validate.py --stage /path/to/new-directory` with a destination that does not yet exist.
- The online edition adds a switchable interview inventory, a [five-run explorer](https://extraction.mercuriusdream.com/deep-dive/#run-001) and a [matching vs. quotation plot](https://extraction.mercuriusdream.com/#tradeoff). [docs/history.json](docs/history.json) supplies the short and long accounts from the same audited run records. [corpus.json](corpus.json) counts the ten largest groups for each metadata field separately, with remainders and missing country codes. The print editions retain the fixed papers.
- `python3 scripts/stages.py /path/to/docs/model` extracts only the stage statistics from the two measurement snapshots. Run `python3 scripts/dataset.py /new/directory` to export the ten CSV configurations and two Markdown volumes without uploading.
- Edit the Foundation articles under `docs/foundation/`, the profiles under `docs/system/`, the eleven reviewed fragments under [docs/chapters](docs/chapters) or refresh [docs/model-card.md](docs/model-card.md) from the generated `main` card on the Hub. `bun scripts/editions.mjs` builds the static pages with shared navigation, references and artwork. `bun scripts/editions.mjs --check` verifies the checked-in results. Use Bun 1.4.2 for the Markdown renderer.
- To reproduce the paper, download `evaluation.json` and `protocol.json` from the source model repository. Run `python3 scripts/comparisons.py evaluation.json protocol.json --check` against [comparisons.json](comparisons.json). The two source hashes are pinned. To repeat the open test, see [the package instructions](tools/gguf.md#open-precision-test). The output [precision.json](precision.json) records content hashes, numerical scores and timings, which depend on the machine. Edit `docs/paper/` and run `bun scripts/editions.mjs` to refresh the figures, manuscript and references. Then use `node scripts/paper-pdf.mjs` with the preview running to typeset the paper.
- Run `node scripts/social.mjs` to render the six 2400 × 1260 covers from [og.html](og.html). The homepage and playground use `social-05.png`, with `social-04.png` as a legacy alias on both pages. The other four pages still use `social-04.png`. All six have matching `og.png` fallbacks. With a local preview running, `node scripts/publication.mjs` prints the report and supplement, and `node scripts/companions.mjs` prints the deep dive and both cards. Both check page fit. `node scripts/foundation-pdf.mjs` prints the long book. Set `EXTRACTION_TEST_URL` for an alternate preview. Run `uv run scripts/check_papers.py --metadata` to set PDF metadata and verify all seven tagged PDFs, contents links and key values. Omit `--metadata` for a read-only check. Run validation and browser tests again before publishing.
- The official source paper and the independent project reports are different works. See [the Institute’s report](https://institute.anthropic.com/your-thoughts-on-ai/analysis/what-half-a-million-people-want-from-ai.pdf) for study methods and findings. The project PDFs report only aggregate model results.
- Configure the Pages custom domain as `extraction.mercuriusdream.com` (see [CNAME](CNAME)) and point the `extraction` DNS CNAME to `MercuriusDream.github.io`.

The [site code](LICENSE) uses AGPL v3. The local Zalando Sans and Zen Kaku Gothic New subsets use the [SIL Open Font License](fonts/). The [Hugging Face logo](https://huggingface.co/front/assets/huggingface_logo-noborder.svg) identifies the model host and belongs to Hugging Face.
