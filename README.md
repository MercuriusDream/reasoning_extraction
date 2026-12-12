# Your Thoughts in AI

[Your Thoughts in AI](https://extraction.mercuriusdream.com/) follows people’s answers about AI from interview transcripts to pretraining data for a small language model. The model learned to predict the next token in both the interviewer’s questions and the participants’ replies.

## From interviews to training data

The Anthropic Institute’s [*Your thoughts on AI*, public release v1](https://institute.anthropic.com/your-thoughts-on-ai/download/) contains **187,098 interviews in 82 languages**. Anthropic released the corpus under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This independent project used a filtered English subset.

One interview can supply many question–answer pairs. Foundation-005 continued training an earlier model on **471,076 pairs from 32,768 additional English interviews**. This language training stage covered 39,845,888 next-token prediction targets, including the markers that separate questions and replies.

The selection is not representative of public opinion. Generated text should never be attributed to a participant. This static site publishes no raw interview excerpts and does not run the model. No endorsement by Anthropic is implied.

[Plain-text overview](llms.txt) · [Model and training history](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/main/NOTICE.md) · [Compute record](compute.json) for two later synthetic training runs only, **not interview pretraining**.

## Develop locally

From the repository root, use [Bun](https://bun.sh/) and Python 3.9 or later:

```sh
bun run build    # validate the static files; no bundle is generated
bun run dev      # serve the checkout at http://127.0.0.1:8000/
bun run preview  # same dependency-free static server
```

The static preview needs no package install. Reload after editing. For browser tests, leave the preview running and use a second terminal with Google Chrome installed:

```sh
bun install --frozen-lockfile
EXTRACTION_TEST_URL=http://127.0.0.1:8000 bun run test
```

`bun run test:live` targets the deployed site, not the local preview.

## Publish

Set **Settings → Pages → Source** to **GitHub Actions**. The [workflow](.github/workflows/pages.yml) validates the site, stages the public files listed in [validate.py](validate.py) and tests them in Chrome. Pull requests run checks only. Pushes to `main` and manual runs on `main` deploy the tested static files and verify published checksums.

- To stage the same files locally, run `python3 validate.py --stage /path/to/new-directory` with a destination that does not yet exist.
- After changing [og.html](og.html), regenerate `og.png` from the preview at 1200 × 630 CSS pixels and 2× scale after the fonts load. Pages publishes the PNG, not the template.
- Configure the Pages custom domain as `extraction.mercuriusdream.com` (see [CNAME](CNAME)) and point the `extraction` DNS CNAME to `MercuriusDream.github.io`.

The [site code](LICENSE) uses AGPL v3. The local Zalando Sans and Zen Kaku Gothic New subsets use the [SIL Open Font License](fonts/).
