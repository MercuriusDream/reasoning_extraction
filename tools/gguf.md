---
license: cc-by-4.0
language: [en]
inference: false
base_model: MercuriusDream/reasoning_extraction
tags: [foundation005, custom_code, pytorch]
---

# Foundation-005 · native GGUF

**Use the included Python runner. This is a custom `foundation005` GGUF, not a llama.cpp, Ollama or LM Studio model.** I use GGUF here to keep the original FP32 tensors and tokenizer in one file. It is not quantized and does not reduce memory use.

I trained a 97.6-million-parameter English decoder to quote an answer from a short passage. The file contains the [`main` checkpoint](https://huggingface.co/MercuriusDream/reasoning_extraction/tree/461e507af09b125753ac0db0867bc19de65f8cae). I verified every tensor and the tokenizer against the original. The custom graph uses 24 learned, token-dependent depth mixers. Replacing these with ordinary Llama residuals changes the computation.

## Run locally

With Python 3.12 and the Hugging Face CLI installed, download the repository. Review `native_model.py`, `run.py` and the requirements before installing them in a fresh environment.

```sh
hf download MercuriusDream/foundation005-native-gguf --local-dir foundation-gguf
cd foundation-gguf
python -m pip install -r requirements.txt
python run.py --model foundation005-main-f32.gguf
```

The default example uses a fictional passage. Try a question of your own:

```sh
python run.py --model foundation005-main-f32.gguf --question "When does the library close?" --passage "The library opens at noon. It closes at six."
```

On my CPU the library example returned `It closes at six. It closes at six.` It picked the right sentence but repeated it, so the runner flagged the result as an inexact quotation. I got the same output from SafeTensors and GGUF.

After download and installation, inference runs on CPU without network access or Transformers. I reserve 64 of the 256 context tokens for generation. The model can return the wrong sentence or invent a reply. Check the source yourself. On 768 fictional pairs it answered both questions correctly in 162 cases; a word-overlap rule solved 412.

## File format and provenance

The file stores the original 122 tensor names, all 97,573,632 values as F32, and the tokenizer JSON under `foundation005.tokenizer_json`. It contains no Python code. To reproduce this package or convert another released branch, follow [the export instructions](https://huggingface.co/MercuriusDream/reasoning_extraction#run-locally) in the SafeTensors repository.

- Original SafeTensors SHA-256: `60ee746396572ef9f962ef571546e677c6473a6ebf060f1f038efb28b66d0a6c`
- GGUF SHA-256: `d8989a8fad4f268fd9dbd445b30cf319e6c32b038494fc51056acccd48adace6`
- [System card](https://extraction.mercuriusdream.com/system-card/) · [Model card](https://extraction.mercuriusdream.com/model-card/) · [Aggregate results](https://huggingface.co/datasets/MercuriusDream/foundation-measurements)

## How to cite

```bibtex
@techreport{mercuriusdream2026thoughts,
  author = {{mercuriusdream}},
  title = {Your Thoughts in {AI}},
  institution = {Independent research},
  year = {2026},
  url = {https://extraction.mercuriusdream.com/report.pdf},
  note = {Foundation-005, main, native FP32 GGUF}
}
```

I adapted the Anthropic Institute’s [Your thoughts on AI, public release v1](https://institute.anthropic.com/your-thoughts-on-ai/download/) for training, continued training on fictional passages and repackaged my weights without changing the numerical values. No interviews are distributed in this repository. Credit the original dataset separately when reusing this work. This independent release, including the runner, is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
