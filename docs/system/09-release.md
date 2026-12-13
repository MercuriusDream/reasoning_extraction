# What I released

I released five branches of Foundation-005 on Hugging Face at `MercuriusDream/reasoning_extraction`. For the 21 original weight files selected across Foundation-001 through 005, this site provides only SHA-256 fingerprints. Each lets you verify a file you already have.

## Choose a branch

Start with `main` for quotation experiments. I selected it on development data before the blind test. Use `base` as the baseline after preference training and before synthetic quotation training.

Compare `plain-control` with `tight-kl` to study fixed versus varied instructions. I trained `main` from `tight-kl`.

`unpinned-rep1` solved more blind test pairs than `main` but predicted interview reply tokens less well. Its training sequence also differed, so the comparison cannot isolate the effect of letting token representations change.

## Run on CPU

Each branch has about 390 MB of weights. Use `native_model.py` for standalone PyTorch. For Transformers, review the custom Python before enabling `trust_remote_code`. Pin the model and tokenizer to the same reviewed commit.

For quotations, split the 256-token limit between 192 input tokens including role markers and 64 generation steps including the stop token. At each step, recompute the full sequence and choose the highest-scoring token excluding IDs 0–3. Stop on ID 4. Without it, mark the output unfinished at the limit.

## Verify and reuse

Check downloads against the branch’s `SHA256SUMS`. Packaging added metadata, changing file fingerprints while preserving weight values.

The site scripts and aggregate measurements suffice to regenerate charts. Repeating training and interview tests requires additional records. I omitted the interviews and original run archive.

I released the Hub weights, model code and documentation under CC BY 4.0. When sharing adaptations, credit Anthropic’s dataset and this release, link the license and describe changes. The site code uses AGPL v3.

*Records: stages.json · series; model-card.md · Model details, How to use the model, Synthetic quotation training, Evaluation, Files and reproducibility, License and citation; Foundation-005-Robust-README.md · Usage, Checkpoints; site README.md · Figures and data, Publish.*
