---
license: cc-by-4.0
language: [en]
inference: false
base_model: MercuriusDream/reasoning_extraction
tags: [reasoning-extraction, custom_code, pytorch, quantized]
---

# reasoning_extraction · five branches, six storage formats

**These weights need the native Python decoder. They do not load as ordinary Llama models in llama.cpp, Ollama or LM Studio.** The optional [LM Studio tool](#lm-studio) runs Python separately. I restored each variant to FP32 on CPU before evaluation. Smaller downloads do not reduce the size of the restored tensors.

[Apple Silicon MLX weights](https://huggingface.co/MercuriusDream/reasoning-extraction-mlx) · [Architecture diagrams](https://github.com/MercuriusDream/reasoning_extraction/tree/main/docs/mechanisms) · [Working paper](./paper.pdf) · [Interactive figures](https://extraction.mercuriusdream.com/paper/) · [Measurements](./precision.json) · [Probes](./probes.json) · [Source model](https://huggingface.co/MercuriusDream/reasoning_extraction) · [System card](https://extraction.mercuriusdream.com/system-card/)

I trained `reasoning_extraction`, a 97,573,632-parameter decoder, to select evidence from short English passages. The five release branches share the Foundation-005 checkpoint from training run 005. The `base` branch holds that checkpoint before quotation training. The other four branches continue from it on synthetic examples. All five use the same tokenizer and computation graph. On the original evaluation, `main` answered both questions correctly on 162 of 768 fictional pairs, compared with 412 for a word-overlap rule. None of the compressed copies has a new score on that sealed test.

## Run locally

Use Python 3.12 in a new environment and install the Hugging Face CLI. Pick **one** weights file. This example downloads the 56 MB Q4_0 version of `main`. Review the Python files and requirements before running them.

```sh
hf download MercuriusDream/reasoning-extraction-gguf --local-dir foundation run.py native_model.py requirements.txt foundation005-main-q4_0.gguf
cd foundation
python -m pip install -r requirements.txt
python run.py --model foundation005-main-q4_0.gguf
```

I got `Reviews still take most of Friday.` on the fictional example. Supply both inputs to try another:

```sh
python run.py --model foundation005-main-q4_0.gguf --question "When does the library close?" --passage "The library opens at noon. It closes at six."
```

The model may repeat text, return the wrong sentence or invent a reply. I check whether the answer occurs verbatim, which does not check whether it answers the question. The built-in instruction and markers count toward the 192-token input limit. The runner reserves 64 steps for greedy generation including stop. Inference is offline after installation.

## Choose a file

Names are `foundation005-<branch>-<format>.gguf` except for FP8. Replace `main` with `base`, `plain-control`, `tight-kl` or `unpinned-rep1` to choose a different branch. [All 30 links by branch](https://extraction.mercuriusdream.com/paper/#downloads).

| Main file | MB | Changed next-token choices / 1,342 | Exact pairs / 48 |
|---|---:|---:|---:|
| [FP32](./foundation005-main-f32.gguf) | 391.46 | 0 | 11 |
| [FP16](./foundation005-main-f16.gguf) | 196.42 | 0 | 11 |
| [Q8_0](./foundation005-main-q8_0.gguf) | 105.00 | 0 | 11 |
| [Scaled FP8](./foundation005-main-fp8.safetensors) | 97.76 | 3 | 12 |
| [Q6_K](./foundation005-main-q6_k.gguf) | 81.38 | 2 | 11 |
| [Q4_0](./foundation005-main-q4_0.gguf) | 56.24 | 16 | 13 |

I verified every FP32 GGUF value and the tokenizer against the corresponding public SafeTensors release. The other variants change only the 49 matrices. All 73 vectors remain FP32, including parameters of the 24 learned depth mixers. The architecture ID is `reasoning-extraction`; its tokenizer is stored under `reasoning-extraction.tokenizer_json`. The runner also accepts the original `foundation005` headers. **FP8 is E4M3FN SafeTensors with one FP32 scale per matrix.** It needs the separate 1.15 MB `tokenizer.json` beside the file. This is not a standard Transformers checkpoint. For FP8, download these files instead:

```sh
hf download MercuriusDream/reasoning-extraction-gguf --local-dir foundation-fp8 run.py native_model.py requirements.txt tokenizer.json foundation005-main-fp8.safetensors
cd foundation-fp8
python -m pip install -r requirements.txt
python run.py --model foundation005-main-fp8.safetensors
```

### Open precision test

I used 24 new two-sentence fictional passages, two orders and two questions. I compared the highest-scoring allowed token with the FP32 prediction at each requested-answer prefix. Exact pairs require the target token sequence including stop for both questions. The 48 pairs reuse the same 24 passages. Small differences can go in either direction and do not establish a preferred precision. FP32 is the reference. See [the full methods](https://extraction.mercuriusdream.com/paper/#compression) for denominators, timing and limitations.

To remeasure all variants, download the complete repository (about 4.65 GB), install the requirements and run `python measure.py . --out replication.json`. This checks the variants against the FP32 files, without downloading anything else. The `source_sha256` field is null in this mode. For conversion from the original releases, supply `--build-from sources` with one pinned source directory per branch containing `model.safetensors`, `tokenizer.json` and `SHA256SUMS`. Use an empty output directory with a copy of `tokenizer.json`. `precision.json` lists the source revisions, current sizes and hashes. For GGUF, `measured_bytes` and `measured_sha256` identify the files used for the original measurements. Only the architecture metadata and padding have changed; the tensor data and tokenizer are identical. `SHA256SUMS` covers the distributed artifacts.

To convert just one file, run the following in the directory containing the **original** `model.safetensors` and tokenizer using this release’s `run.py` and `native_model.py`:

```sh
python run.py --model model.safetensors --export-gguf copy.gguf --precision q8_0
python run.py --model model.safetensors --export-fp8 copy.safetensors
```

GGUF choices: `f32`, `f16`, `q8_0`, `q6_k`, `q4_0`. Q6_K **export only** needs a trusted local GGML library with `quantize_row_q6_K_ref`; set `GGML_BASE_LIB` to its absolute path. I used the reference encoder from llama.cpp build 11669. Loading Q6_K requires no external GGML library.

## LM Studio

I tested the FP32 and Q4_0 files with the LM Studio 0.4.26+4 CLI and its llama.cpp 2.86.1 runtime. Neither appeared as a loadable model. Standalone llama.cpp build 11669 rejected the `foundation005` architecture. The new `reasoning-extraction` ID does not add runtime support. `Foundation-005` identifies the checkpoint, not the architecture. Relabeling the graph as Llama would silently change the residual computation.

For tool-capable chats, download [lm_tool.py](./lm_tool.py) next to the runner and install `mcp==1.30.0` into the same Python environment. In [LM Studio’s MCP configuration](https://lmstudio.ai/docs/app/mcp), merge this server entry with existing entries, substituting absolute paths. The Python process loads one fixed file and exposes `extract_quote(question, passage)` over stdio. The MCP server still identifies itself as `Foundation-005` for compatibility.

```json
{
  "mcpServers": {
    "reasoning_extraction": {
      "command": "/path/to/venv/bin/python",
      "args": ["/path/to/foundation/lm_tool.py", "--model", "/path/to/foundation/foundation005-main-q4_0.gguf"]
    }
  }
}
```

I verified the MCP exchange with the Python client on FP32, Q4_0 and FP8. I have not tested the end-to-end LM Studio chat UI. This is a tool a separate chat model can call, not a model in the picker. Check the exact tool arguments and output; the chat model can change either. Use invented examples only.

## Attribution, changes and limitations

I adapted the Anthropic Institute’s [Your thoughts on AI, public release v1](https://institute.anthropic.com/your-thoughts-on-ai/download/) for training. I continued four branches on synthetic examples. These are independent experiments, not Anthropic models. Original notices for [base](./notices/base.md), [plain-control](./notices/plain-control.md), [tight-kl](./notices/tight-kl.md), [main](./notices/main.md) and [unpinned-rep1](./notices/unpinned-rep1.md) concern the source weights. I repackaged them and made the precision changes described above. The original `main` FP32 GGUF is unchanged.

I distribute no interview records or sealed prompts. A limited prefix test on the original `base` is not a privacy guarantee for any version. Treat weights as potentially sensitive. Do not try to identify participants, attribute generated text to them or use outputs to make decisions about them. Credit the original dataset separately, retain the source notices and describe further changes. The release is licensed under [CC BY 4.0](./LICENSE.txt).

## How to cite

```bibtex
@techreport{mercuriusdream2026copying,
  author = {{mercuriusdream}},
  title = {When copying is not answering: Paired tests of evidence selection in a 97.6-million-parameter language model},
  institution = {Independent research},
  type = {Working paper},
  year = {2026},
  url = {https://extraction.mercuriusdream.com/paper/}
}
```

Record the branch, precision, file hash and runtime with your results. [Full bibliography](./references.bib).
