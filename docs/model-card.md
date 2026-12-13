---
language: [en]
license: cc-by-4.0
pipeline_tag: text-generation
library_name: transformers
inference: false
tags: [custom_code, block-attnres, muonclip]
---

# reasoning_extraction

`reasoning_extraction` is a 97.6M-parameter English causal decoder. I built it to test **whether changing only the question makes the model quote a different, relevant sentence from the same passage**. It generates text directly, without intermediate reasoning traces.

**Revision [`main`](https://huggingface.co/MercuriusDream/reasoning_extraction/tree/main).** Embeddings stayed fixed across both quotation stages; selected at step 1,500 on dev before opening the blind test. `main` quoted the right sentence for both questions in **162/768 pairs (21.09%)**, up from 0/768 for `base`, and returned identical text for both questions in **440/768 pairs (57.29%)**.

[Your Thoughts in AI](https://extraction.mercuriusdream.com/) · [Paper](https://extraction.mercuriusdream.com/paper/) ([PDF](https://huggingface.co/MercuriusDream/reasoning_extraction/resolve/main/paper.pdf)) · [Deep dive](https://extraction.mercuriusdream.com/deep-dive/) ([PDF](https://huggingface.co/MercuriusDream/reasoning_extraction/resolve/main/deep-dive.pdf)) · [Foundation](https://extraction.mercuriusdream.com/deep-dive/#foundation) ([PDF](https://huggingface.co/MercuriusDream/reasoning_extraction/resolve/main/foundation.pdf)) · [System card](https://extraction.mercuriusdream.com/system-card/) ([PDF](https://huggingface.co/MercuriusDream/reasoning_extraction/resolve/main/system-card.pdf)) · [Model card](https://extraction.mercuriusdream.com/model-card/) ([PDF](https://huggingface.co/MercuriusDream/reasoning_extraction/resolve/main/model-card.pdf))

[Research report (PDF)](https://huggingface.co/MercuriusDream/reasoning_extraction/resolve/main/report.pdf) · [Methods and results (PDF)](https://huggingface.co/MercuriusDream/reasoning_extraction/resolve/main/supplement.pdf) · [BibTeX](https://huggingface.co/MercuriusDream/reasoning_extraction/resolve/main/references.bib)

## Model details

| Property | Specification |
| --- | --- |
| Developer | [mercuriusdream](https://huggingface.co/MercuriusDream), independent research |
| Model | [reasoning_extraction](https://huggingface.co/MercuriusDream/reasoning_extraction) |
| Checkpoint | Foundation-005 |
| Run for `main` | `v7-varied-rep1-cool-tight` |
| Architecture | `ReasoningExtractionForCausalLM`, 12 layers, width 768, 12 attention heads |
| Feed-forward and positions | SwiGLU width 2,048, RMSNorm (epsilon 1e-6), RoPE (theta 10,000) |
| Vocabulary | 16,384 byte-level BPE tokens, tied input and output embeddings |
| Context | 256 tokens including generation; `use_cache=False` |
| Weights | 97,573,632 parameters in 122 FP32 tensors, about 390 MB |
| License | [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/) |

The decoder uses [Block Attention Residuals](https://arxiv.org/abs/2603.15031) (Block AttnRes) in four blocks of three layers. At each token, 24 learned queries across the network mix information from the embeddings, completed blocks and the current partial block. All five Hub branches share the [configuration](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/main/config.json), [tokenizer](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/main/tokenizer.json) and [standalone PyTorch implementation](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/main/native_model.py).

My notes on [technical mechanisms](https://github.com/MercuriusDream/reasoning_extraction/tree/main/docs/mechanisms) explain how the decoder routes information between layers and how I initialized and trained it.

## Intended uses

The revisions here are Hub branches, one per variant of `reasoning_extraction`. For short, single-turn English inputs, vary the question, instruction or sentence order and check how the answer changes. Compare revisions to measure how quotation training affects language modeling and summarization.

Always verify **both** that a quoted span appears verbatim in the source and that it supports the claim in context; a literal sentence can still refer to the wrong person, time, or condition. Do not use this model for automated citation, decisions about individuals, or attributing generated text to real participants.

## How to use the model

On Apple Silicon, download [BF16 and 3/4/6/8-bit MLX weights](https://huggingface.co/MercuriusDream/reasoning-extraction-mlx) for any of the five branches. Use the custom decoder directly or through its `mlx-lm` adapter.

Download [requirements-hf.txt](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/main/requirements-hf.txt) and [requirements.txt](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/main/requirements.txt) together. Run `python -m pip install -r requirements-hf.txt` to install the pinned dependencies. The Transformers interface runs [custom Python code](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/main/modeling_reasoning_extraction.py). Review it before enabling `trust_remote_code`, then replace `rev` with the reviewed commit SHA to pin both the model and tokenizer.

This CPU example uses a fictional passage. The greedy decoder recomputes the prefix at each step. Reserving 64 tokens for generation leaves **192 tokens for the entire prompt**, including role markers.

```python
from pathlib import Path

import torch
from huggingface_hub import hf_hub_download
from tokenizers import Tokenizer
from transformers import AutoModelForCausalLM

repo = "MercuriusDream/reasoning_extraction"
rev = "main"
tok_path = (
    Path(repo) / "tokenizer.json"
    if Path(repo).is_dir()
    else hf_hub_download(repo, "tokenizer.json", revision=rev)
)
tok = Tokenizer.from_file(str(tok_path))
model = AutoModelForCausalLM.from_pretrained(
    repo, revision=rev, trust_remote_code=True
).eval()

question = (
    "Quote the exact sentence that answers this: "
    "What did the participant say about Friday?"
)
answer = (
    "We added automated tests after a bad release. "
    "Reviews still take most of Friday."
)
ids = [1, *tok.encode(question).ids, 2, *tok.encode(answer).ids, 3]
if len(ids) + 64 > 256:
    raise ValueError("Prompt plus generation exceeds 256 tokens")

x = torch.tensor([ids])
generated = []
with torch.inference_mode():
    for _ in range(64):
        logits = model(x, use_cache=False, logits_to_keep=1).logits
        next_id = int(logits[0, -1, 4:].float().argmax()) + 4
        if next_id == 4:
            break
        generated.append(next_id)
        x = torch.cat([x, torch.tensor([[next_id]])], dim=1)

print(tok.decode(generated, skip_special_tokens=True).strip())
```

Verified output on `main`: `Reviews still take most of Friday.` Other revisions can produce different text. For a question-swap test, keep the passage fixed and ask what the team added after a bad release.

**Prompt format.** The tokenizer reserves `0=<|pad|>`, `1=<|q|>`, `2=<|a|>`, `3=<|summary|>` and `4=<|end|>`. The example masks IDs 0–3 and stops on 4. A completion that reaches the budget without a stop marker counts as unfinished.

- **Quotation:** use the instruction in the example or prefix the question with `Evidence:` and a space.
- **Summary:** supply the bare question and passage. For a quote followed by a summary, prefix the question with `Quote then summarize:` and a space.
- **Reply:** supply only `[1, *tok.encode(question).ids, 2]`. Take the argmax over `logits[0, -1, 3:]`, add 3 and stop on either 3 or 4.

## Training data and procedure

### Interview training through `base`

I used English interviews from Anthropic’s [Your thoughts on AI, public release v1](https://institute.anthropic.com/your-thoughts-on-ai/download/). Of 187,098 interviews across 82 language codes, 93,372 carry the English tag. I split by interview and drew separate pools for language training, writing and preference judgments.

Foundation-001 through Foundation-005 label checkpoints of `reasoning_extraction`. I started from random weights for 002, then resumed its supervised checkpoint for 003 with 8,192 more language-training interviews. For 005 I used the **003 language checkpoint**, bypassing later 003 variants and 004. The 001 pilot was separate. Language training across 002, 003 and 005 covered **50,855,936 next-token targets** before replay.

For 005, I allocated 41,344 more English interviews for training: 32,768 for language modeling, 4,096 for writing, 384 for feedback and 4,096 shared by two separate online experiments. Neither online experiment contributed updates to `base`. The language pool supplied 471,076 question–answer pairs and 155,648 windows of 256 prediction targets.

| Foundation-005 stage | Selected step / full run | Training signal through selection |
| --- | ---: | --- |
| Language modeling | 9,728 / 9,728 | 39,845,888 next-token targets |
| Evidence training | 4,602 / 4,602 | 921,596 response targets for copying and selection |
| Supervised fine-tuning | 456 / 1,524 | 7,296 summary, evidence and combined examples |
| Direct preference optimization | 83 / 83 | 331 preferred and rejected completion pairs |

Evidence training and supervised fine-tuning mixed response loss (82%) with language replay (18%). Two models, `deepseek-v4.1-flash` and `inkling-2-small`, supplied new writing supervision and preference judgments for 005. I kept preferences when the judges agreed after reversing candidate order. [Direct preference optimization](https://proceedings.neurips.cc/paper_files/paper/2023/hash/a85b405ed65c6477a4fe8302b5e06ce7-Abstract-Conference.html) used the selected supervised checkpoint as its frozen reference and produced `base`.

[English subset](https://extraction.mercuriusdream.com/#subset) · [Training history](https://extraction.mercuriusdream.com/#pretraining) · [Loss curves](https://extraction.mercuriusdream.com/#losses) · [Reply test](https://extraction.mercuriusdream.com/#reply-test)

### Synthetic quotation training

After `base`, I used **only fictional examples**. Each pair presents the same passage with two questions and two different target sentences. The examples contrast similar objects, past and present actions, or activities the speaker allows and forbids. I excluded held-out passages from the training pool.

Two runs each saw the same 288,000 pairs once. I used only `Evidence:` for `plain-control` and varied instructions for `tight-kl`. From the `tight-kl` checkpoint at step 10,000, I ran a second stage at a lower learning rate to produce `main`.

| Revision | Released / scheduled steps | Peak learning rate | Warmup steps | KL weights |
| --- | ---: | ---: | ---: | ---: |
| `plain-control` | 12,000 / 12,000 | 1.5e-4 | 384 | 3.0 / 2.5 |
| `tight-kl` | 10,000 / 12,000 | 1.5e-4 | 384 | 3.0 / 2.5 |
| `main` | 1,500 / 2,500 | 2.5e-5 | 128 | 5.0 / 4.5 |
| `unpinned-rep1` (final stage) | 6,000 / 6,000 | 6e-5 | 192 | 6.5 / 6.0 |

For the three runs with fixed embeddings, I used the following recipe:

- **Teaching the choice.** Each update used 24 pairs. Response cross-entropy weighted the first three tokens by 2, 1.5 and 1.2. At the first token where the two targets differ, a contrastive loss favored the correct token over its alternative (margin 2, weight 0.25).
- **Preserving earlier behavior.** Each update also used 32 synthetic examples to measure Kullback–Leibler divergence (KL) from the frozen `base` predictions. The table gives the language and summary loss weights, respectively. The summary term covered both plain and reworded requests.
- **Optimization.** I used [MuonClip](https://arxiv.org/abs/2507.20534) with linear warmup, cosine decay to 10% of peak and a gradient norm limit of 1. After each update I restored the tied embeddings to `base` and pulled the other weight matrices toward `base` with coefficients of 2.0 in stage one and 2.5 in stage two.

`unpinned-rep1` followed a separate sequence from `base` through `v3-varied-rep1-lr15` and `v4-varied-rep1-kl4-tight`. Its embeddings could change, and MuonClip used weight decay of 0.1. Differences in the curriculum and training history also affect this comparison.

## Evaluation

### Checkpoint selection

On a separate development set, I tested the same 1,024 question pairs with plain and varied instructions. I ranked eligible checkpoints by the mean of the two paired accuracies. Eligibility required **language KL at most 0.15** and **plain-summary KL at most 0.30**. Lower values indicate closer agreement with the next-token predictions of `base`.

| Revision | Correct pairs / 2,048 | Language KL | Summary KL | Eligible |
| --- | ---: | ---: | ---: | --- |
| `plain-control` | 321 | 0.0370 | 0.0363 | Yes |
| `tight-kl` | 530 | 0.1234 | 0.1562 | Yes |
| `main` | 560 | 0.1465 | 0.2253 | Yes |
| `unpinned-rep1` | 645 | 0.1927 | 0.2436 | No |

I selected `main` at step 1,500. Step 2,000 solved 565 pairs, but its language KL reached 0.1596. I fixed the choice before running the sealed test once. This explains why `main` remains the primary revision even though two other released checkpoints scored higher on that test. [Selection curves](https://extraction.mercuriusdream.com/#quotation) · [Selection record](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/main/selection.json)

### Blind quotation test

I wrote 48 fictional scenarios. Swapping the two facts and reversing sentence order produced 192 passages. Each passage appeared with four instruction formats: the plain `Evidence:` prefix, an instruction before the question, one after it and a structured request. The latter three make up the **reworded** subset.

**Paired exact** requires both questions about a passage to yield their respective complete sentences, including punctuation. I decoded each question independently and greedily, allowed 64 decisions including the stop token and trimmed only outer whitespace. A shorter quotation can contain the fact and still fail. The last column counts pairs where the model returned identical text for both questions.

| Revision | Paired exact | Plain | Reworded | Identical |
| --- | ---: | ---: | ---: | ---: |
| [`base`](https://huggingface.co/MercuriusDream/reasoning_extraction/tree/base) | 0/768 (0.00%) | 0/192 | 0/576 | 332/768 |
| [`plain-control`](https://huggingface.co/MercuriusDream/reasoning_extraction/tree/plain-control) | 37/768 (4.82%) | 37/192 | 0/576 | 346/768 |
| [`tight-kl`](https://huggingface.co/MercuriusDream/reasoning_extraction/tree/tight-kl) | 174/768 (22.66%) | 45/192 | 129/576 | 419/768 |
| [`main`](https://huggingface.co/MercuriusDream/reasoning_extraction/tree/main) | 162/768 (21.09%) | 42/192 | 120/576 | 440/768 |
| [`unpinned-rep1`](https://huggingface.co/MercuriusDream/reasoning_extraction/tree/unpinned-rep1) | 264/768 (34.38%) | 68/192 | 196/576 | 294/768 |

The gain from `base` to `main` was **21.09 percentage points** (95% bootstrap interval: +14.06 to +28.39). I resampled whole scenarios within each difficulty group 10,000 times, keeping repeated variants together. The interval describes variation across fictional scenarios. I evaluated interview replies separately below.

### Controls and failure modes

**Instruction wording.** Comparing `tight-kl` against `plain-control` gives 129 vs. 0 correct reworded pairs (45 vs. 37 on plain prompts), pointing to a benefit from varied wording. Both runs shared budget, optimizer settings, and examples, though seeds and selected steps differed.

**Simple rules.** Always copying the first sentence answered 680/1,536 individual questions correctly and solved zero pairs. Always copying the last sentence gave the same counts. A word-overlap rule solved **412/768 pairs (53.65%)**, outperforming every checkpoint. It chose the sentence sharing the most distinct lowercase ASCII words with the full request, taking the first in a tie. I reproduced these controls from the protocol matching the published evaluation hash.

**Copying versus answering.** A literal span is a completed excerpt of 6–18 whole words with exact spelling, spacing, case and punctuation. The first two columns below score individual prompts. The last three count correct pairs on passages with distinct cues, similar cues, or a third sentence plus a paraphrase or inference. Each group contains 16 scenarios.

| Revision | Literal / 1,536 | Exact / 1,536 | Direct / 256 | Near / 256 | Extra / 256 |
| --- | ---: | ---: | ---: | ---: | ---: |
| `base` | 95 | 33 | 0 | 0 | 0 |
| `plain-control` | 276 | 169 | 28 | 8 | 1 |
| `tight-kl` | 1,148 | 754 | 109 | 52 | 13 |
| `main` | 1,168 | 717 | 110 | 40 | 12 |
| `unpinned-rep1` | 1,233 | 878 | 139 | 125 | 0 |

Of the 1,168 literal outputs from `main`, **347 quoted the sentence answering the other question** and **104 quoted the distractor**. Only 29 of 192 passages received both correct quotations in all four formats.

The `extra` group changes both passage length and reasoning, so its score reflects both together.

On a separate two-line retrieval test, all seven checkpoints, including two unreleased variants, scored **0/128 pairs**. Each question requested one labeled eight-word line verbatim. [Blind test and limitations](https://extraction.mercuriusdream.com/#blind-test) · [Full evaluation](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/main/evaluation.json)

### Retention on held-out interviews

I measured reply cross-entropy on 143,773 participant tokens from 256 held-out interviews. Lower loss is better. It fell from 4.415 to 3.996 nats per token during 005 language training, then rose during task training. These reply-only measurements use a separate sample from the validation losses used for checkpoint selection.

The remaining columns count successes on 128 cases each:

- **Matching:** I held the question and a teacher summary fixed and varied the reply. Did the model give the summary its highest mean log probability per token with the correct reply out of four choices?
- **Evidence:** How often did the model produce a literal excerpt, regardless of relevance? The two counts are for plain and reworded requests, respectively.
- **Summary starts:** How many reworded summary requests produced text beginning with “They” or “Their”? This measures style.

| Revision | Reply loss (change from `base`) | Matching | Evidence | Summary starts |
| --- | ---: | ---: | ---: | ---: |
| `base` | 4.1896 | 128 | 66 / 0 | 128 |
| `plain-control` | 4.2496 (+0.0600) | 128 | 30 / 0 | 128 |
| `tight-kl` | 4.2704 (+0.0808) | 126 | 23 / 21 | 56 |
| `main` | 4.2617 (+0.0721) | 125 | 26 / 22 | 51 |
| `unpinned-rep1` | 4.5461 (+0.3565) | 118 | 26 / 29 | 26 |

From `base` to `main`, the mean length of plain evidence outputs rose from 12.2 to 19.7 words. The fraction within the 6–18 word limit fell from 93.8% to 42.2%. On reworded prompts, `main` gave the same text for summary and evidence requests in 74/128 cases, compared with 28/128 for `base`.

## Bias, risks and limitations

The interviews cover people’s experiences with AI. English-only sampling, short-reply filtering, and synthetic supervision shape what the model reproduces. These scores do not generalize to public opinion, demographic comparisons, or other languages. Even on short passages with explicit evidence, the model can fabricate wording or drop key qualifications.

**Privacy.** I kept the raw transcripts out of the release. To check for memorized passages in `base`, I supplied a question and the first eight reply tokens. Greedy decoding matched all eight subsequent tokens in 0/762 training pairs and 0/762 fresh pairs. The check covered one prefix length, one decoding rule and only the parent checkpoint. Memorization is still possible. Use fictional inputs and keep identifying information out of prompts and published examples.

## Compute and environmental impact

The following timings cover the **two complete synthetic runs leading to `main`**. Each used one NVIDIA H200, FP32 parameters and BF16 autocast. Training-loop time includes periodic development evaluation and updates after the selected checkpoint. I timed reference-summary generation separately.

| Run | Training loop | Reference precompute | Peak PyTorch allocation |
| --- | ---: | ---: | ---: |
| Stage 1 (`tight-kl`) | 1,411.46 s | 68.55 s | 15,728 MiB |
| Stage 2 (`main`) | 353.63 s | 45.54 s | 15,363 MiB |

Combined, these runs took **29.4 minutes** in the training loop plus **1.9 minutes** of precomputation. This excludes parent training, other runs, setup, step-zero eval, export, and offline testing; energy or cost estimates require separate power and billing records. The [language-stage FLOP estimates](https://extraction.mercuriusdream.com/deep-dive/#compute) cover earlier runs. [Compute methodology](https://extraction.mercuriusdream.com/#compute) · [Compute record](https://extraction.mercuriusdream.com/compute.json)

## Files and reproducibility

Each branch has its own [weights](https://huggingface.co/MercuriusDream/reasoning_extraction/resolve/main/model.safetensors), [integrity manifest](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/main/SHA256SUMS) and [attribution and modification history](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/main/NOTICE.md). Packaging adds only `format="pt"` to the safetensors metadata. The tensor bytes are unchanged. Use the following SHA-256 digests to distinguish the Hub files from the original training artifacts recorded in the evaluation.

- `main` release: `60ee746396572ef9f962ef571546e677c6473a6ebf060f1f038efb28b66d0a6c`
- `main` training artifact: `5df9baf66e8261b43f2dcb2d2281261f5bc7c7c8718677cb00a309306494784d`
- `base` release: `f849535a2d3828a81b649a2e554ab939f13dcd2d2b57acc3a700c27703cc7333`
- `base` training artifact: `34f4ffb43efbf817c712a8f8a82198a74d7e03c7eeb7fd883f049c5bc1aaf41c`

[Interview counts](https://extraction.mercuriusdream.com/corpus.json) · [Validation measurements](https://extraction.mercuriusdream.com/losses.json) · [Training and evaluation aggregates](https://extraction.mercuriusdream.com/training.json) · [Evaluation notes](https://extraction.mercuriusdream.com/#evaluation)

## License and citation

I release the weights, model code and documentation in this Hugging Face repository under [CC BY 4.0](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/main/LICENSE.txt). The parent weights derive from Anthropic’s *Your thoughts on AI*, public release v1, under the same license. When sharing a derivative, credit the source and this release, link the license and describe your changes. I carried out the model research independently of Anthropic.

- Handa, K., et al. (2026). [What Half a Million People Want from AI](https://institute.anthropic.com/your-thoughts-on-ai/analysis/what-half-a-million-people-want-from-ai.pdf). Anthropic. [Public dataset, v1](https://institute.anthropic.com/your-thoughts-on-ai/download/).
- mercuriusdream. (2026). [Your Thoughts in AI](https://extraction.mercuriusdream.com/report.pdf). Independent technical report, 13 December. [Methods and results](https://extraction.mercuriusdream.com/supplement.pdf) · [References and citation metadata](https://extraction.mercuriusdream.com/references.bib).
