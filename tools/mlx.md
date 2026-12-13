# Apple Silicon · MLX inference

[Run this model on Hugging Face](https://huggingface.co/MercuriusDream/reasoning_extraction#apple-silicon-mlx) or use the files here. The [MLX decoder](run_mlx.py) implements [Block AttnRes](../docs/mechanisms/README.md) directly. It reads the original FP32 `model.safetensors` and tokenizer without conversion, PyTorch or remote model code. The optional [mlx-lm adapter](mlx_lm_adapter.md) uses `generate_step` for one sequence at a time. Neither stock `mlx_lm.load` nor a GGUF loader is supported.

## MLX weights

[Download BF16 or 3/4/6/8-bit weights](https://huggingface.co/MercuriusDream/reasoning-extraction-mlx) for any of the five checkpoints. With the dependencies below and the Hugging Face CLI:

```sh
hf download MercuriusDream/reasoning-extraction-mlx --local-dir weights-mlx main-4bit.safetensors tokenizer.json
python tools/run_mlx.py weights-mlx --weights main-4bit.safetensors
python tools/check_quantized_mlx.py weights-mlx/main-4bit.safetensors
```

The [converter](quantize_mlx.py) packs all 49 matrices using MLX affine groups of 64, keeping scales, biases, gains and queries in FP32. Use `--bits 3`, `4`, `6` or `8` for packed matrices. Use `--bits 16` for dense BF16 instead: every parameter is cast to BF16 and the runner uses BF16 projections with FP32 residuals, routing and attention scores. The packed check is for affine weights only. The check compares packed execution to explicit dequantization, not to the original FP32 model. Quantization can change the generated text.

## Original FP32 weights

From the repository root on an Apple Silicon Mac with Python 3.12:

```sh
python3.12 -m venv .venv-mlx
source .venv-mlx/bin/activate
python -m pip install -r tools/requirements-mlx.txt huggingface_hub
hf download MercuriusDream/reasoning_extraction --revision main --local-dir weights-main model.safetensors tokenizer.json
python tools/run_mlx.py weights-main --question 'When does the library close?' --passage 'The library opens at noon. It closes at six.'
```

Use a separate directory per revision. Add `--cpu` for MLX CPU execution. By default the runner prefixes the question with `Quote the exact sentence that answers this: `, matching the Hub CPU runner. `--raw` disables that prefix. Input is limited to 192 tokens including markers. Generation recomputes the prefix each step, masks IDs 0–3 and stops on ID 4 or after 64 tokens (exit code 2). The model can repeat a sentence or copy the wrong one.

## Numerical checks

The optional [comparison script](check_mlx.py) imports `native_model.py` from the supplied directory. Inspect that file before running it. In the same environment:

```sh
hf download MercuriusDream/reasoning_extraction --revision main --local-dir weights-main native_model.py
python -m pip install torch safetensors
python tools/check_mlx.py weights-main
```

On an M5 Pro with the `main` tensor values, the maximum absolute last-position logit difference from PyTorch over four fixed prefixes (1, 17, 192 and 256 tokens) was **0.0000115 or less on MLX CPU** and **0.0232 or less on MLX GPU**. Both backends selected the reference next token on all four prefixes and matched the decoded text and stop status on two greedy prompts. These checks test implementation agreement, not answer quality or bitwise equivalence. Other prompts can diverge, especially at close logit margins.
