# Block AttnRes with mlx-lm

[The adapter](mlx_lm_adapter.py) calls `mlx_lm.generate.generate_step` for greedy generation. It wraps [run_mlx.logits](run_mlx.py), not a stock mlx-lm architecture. No model registration, conversion, `mlx_lm.load`, `mlx_lm.generate` CLI or chat template is involved.

## Run on Apple Silicon

From the repository root, put `tokenizer.json` and a checkpoint in the same directory. For example, download `main-4bit.safetensors` and `tokenizer.json` from [the packed release](https://huggingface.co/MercuriusDream/reasoning-extraction-mlx). With `uv`:

```sh
weights=weights-mlx
uv run --no-project --python 3.12 --with mlx-lm==0.32.2 python tools/mlx_lm_adapter.py "$weights" --weights main-4bit.safetensors \
  --question 'When does the library close?' --passage 'The library opens at noon. It closes at six.'
```

The tested 4-bit checkpoint returned `It closes at six.` Add `--cpu` for CPU execution, or `--raw` to omit the automatic `Quote the exact sentence that answers this: ` instruction. The default filename is `model.safetensors`. The adapter passes the original tensor mapping through unchanged; formats are those of `run_mlx.py` (FP32, BF16 or 3/4/6/8-bit MLX affine groups of 64), not arbitrary mlx-lm checkpoints.

## Scope

- One unpadded prompt: `[1, question…, 2, passage…, 3]`, at most 192 tokens including instruction and markers. Plain text cannot contain reserved IDs 0–4.
- mlx-lm splits prefill from the final prompt token, then supplies one new token at a time. A fresh `ArraysCache` per request holds **only token IDs**. The adapter joins these chunks and recomputes the full prefix, returning only the final position `[1, 1, vocab]`. There is no KV acceleration, batching, speculative decoding or reusable prompt cache support.
- IDs 0–3 are masked. ID 4 stops decoding; reaching 64 generated tokens without it prints the partial result and exits with status 2. mlx-lm's one-step lookahead fits within 256 positions. Do not increase these limits independently.

## Integration check

```sh
uv run --no-project --python 3.12 --with mlx-lm==0.32.2 python tools/test_mlx_lm_adapter.py "$weights/main-4bit.safetensors"
```

The check forces three-token prefill chunks, compares four steps of masked log probabilities and token choices against full-prefix inference, then compares decoded text and stop status on two requests using the same model. Add `--cpu` or supply additional checkpoint paths. This checks implementation agreement, not answer quality: the model may repeat or quote the wrong sentence.

Tested with Python 3.12.15, mlx-lm 0.32.2, MLX 0.32.5, tokenizers 0.23.3 and transformers 5.27.1 on `main` FP32, BF16 and all four packed bit widths (GPU), plus 4-bit on CPU.
