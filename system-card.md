# Your Thoughts in AI: System card

mercuriusdream · 13 December 2026

[Online](https://extraction.mercuriusdream.com/system-card/) · [PDF](https://extraction.mercuriusdream.com/system-card.pdf) · [Foundation](https://extraction.mercuriusdream.com/deep-dive/#foundation) · [Stage data](https://extraction.mercuriusdream.com/stages.json) · [005 model card](https://extraction.mercuriusdream.com/model-card/) · [Weights](https://huggingface.co/MercuriusDream/reasoning_extraction)

## What this system does

I’m mercuriusdream. I built Your Thoughts in AI for researchers who want to find participant statements in Anthropic’s public interviews or test whether a small language model selects evidence relevant to a question.

### Find a source passage

The local index covers only participant responses. A text query returns ranked passages with the original wording, language and location in the interview. Several hits can come from one interview. Treat the index and results as sensitive source material.

A separate extractor groups participant answers by question and records claims, actors, actions and conditions with references to the source turns. I excluded its unreviewed labels from student training.

### Run the student offline

The student is an English language model with 97.6 million parameters. It cannot search the index. Given an interview question alone, it generates a possible participant reply. Add a passage and it attempts a summary. With an explicit instruction, you can request an exact sentence or a quotation followed by a summary.

For a controlled test, submit the same short fictional passage twice, each time with a different question and no conversation history. Check that each quotation appears verbatim and answers its question. Avoid automated citation, decisions about individuals and attribution of generated replies to participants.

### Compare checkpoints

Foundation-001 through 005 name five research runs. All five downloadable checkpoints, or saved sets of model weights, derive from 005. I excluded interview transcripts from the release.

I trained the student to predict text from English interviews. In 005, two AI models supplied writing examples and judged competing responses. Compare the resulting `base` checkpoint with four revisions I trained further using only fictional passages, each paired with two questions targeting different sentences.

*Records: README.md, Run it and Purpose; docs/search.md; docs/model/intro.md, Your first conversation and What fits in a turn; website docs/model-card.md, Intended uses, How to use the model, Training data and procedure, Bias, risks and limitations.*

## Who the data represents

Claude users chose whether to participate and whether to share their interviews publicly. Of 187,098 interviews in Anthropic’s Your thoughts on AI public release v1 (CC BY 4.0), I sampled only from the 93,372 tagged English. These counts cannot establish how many people hold a view.

### Who qualified

I excluded interviews with content warnings and screened adjacent questions and answers for contact details and sensitive terms. Screening cannot guarantee anonymity.

For 001 and 002, I excluded 1,028 prior pilot and teacher interviews. I required one pair within length limits with a question mark in the question and `ai` anywhere in either turn, ignoring case. For 005, I dropped this requirement for language training and reserved task interviews first, favoring answers that qualified a claim.

### What the counts include

I kept each interview in one split. Distinct interviews may share a participant. The 7,712 interviews shared by 001 and 002 span training, validation and testing. I reused original language validation and test samples for development in 002 and 003 and for comparison in 005.

Run 003 added 8,192 language training interviews and 128 fresh language test interviews. Run 004 reused the 003 practice splits with rule-generated labels.

For 005, I allocated 42,784 new interviews: 41,344 for training, 416 for validation and 1,024 for testing. Language training drew 471,076 pairs from 32,768 interviews. Ignoring case and spacing, 190 of 3,800 new language test answers matched training or earlier material.

### Who supplied the labels

For 005, I sent screened excerpts to two AI teachers on Ollama Cloud. Of 4,096 training assignments, 4,071 summaries passed format checks and 4,045 excerpts matched the source answer. Summaries can still misstate claims. Exact excerpts can omit qualifications.

I excluded feedback interviews from supervised training. Of 384 training comparisons, 331 yielded preferences. Each records which summary both teachers favored. I discarded ties and disagreements.

*Records: Anthropic, About this study; corpus.json; docs/model/data.md; RULES.md, Training and verification; FOUNDATION-005.md, Design and data.*

## 001 · CPU pilot

I trained Foundation-001 from random weights to predict the next token in English interviews and write short third-person summaries of participants’ answers. The model had 97.6 million parameters and a 256-token context. Its summaries were unreliable.

### Training boundaries

From the public v1 release, I selected English interviews with a qualifying AI exchange, excluding 1,028 used earlier. I kept interviews separate across stages and across training, validation and test sets. I trained the tokenizer, which splits text into prediction units, solely on the 7,200 interviews used for pretraining.

Two cloud models each summarized 96 additional training exchanges. I fine-tuned on the 192 summaries for 48 steps, scoring only the response and its end marker. For a separate set of exchanges, the same models wrote and judged competing summaries. I trained for 16 more steps on 49 pairs where both judges preferred the same summary.

### CPU budget and prediction by role

On an EPYC CPU, 160 pretraining steps took 536.7 seconds and scored 327,680 target tokens, equivalent to 3.68% of the 8,904,984-token training pool. Fine-tuning took 164.2 seconds and preference training took 57.8 seconds.

After pretraining, loss averaged 4.4851 on a fixed 4,096-token test sample. Lower loss means better next-token prediction.

Across all 154,880 tokens in complete test windows, participants’ answers were hardest to predict. Average loss was 6.1232 on 71,985 participant tokens, 3.1031 on 77,375 interviewer tokens and 0.9338 on 5,520 separators.

### Failure and reuse

Preference training increased the model’s relative odds of the judges’ preferred summary on only 6 of 14 test pairs. One summary check produced the same repetitive, unsupported answer before and after preference training.

I reused the interview splits, tokenizer, summaries, preferences and evaluation windows for 002, starting from random weights. The shared tests limit comparisons to development.

*Records: STUDENT.md, Foundation-001 · EPYC, What changed in the network, Data and Cloud boundary for 001 and 002, Foundation-002 · R9700; docs/model/measurements.json, series 001.pretrain, 001.sft, 001.dpo.*

## 002 · GPU restart

I trained 002 from random weights on an R9700 GPU, reusing 001’s interviews, tokenizer, teacher summaries, preference pairs and evaluation windows. Changes in batch size and schedule prevent isolating the GPU’s effect.

### Model and prediction targets

The 97.6-million-parameter decoder has 12 layers and a 256-token context. Its 16,384-entry tokenizer uses byte pair encoding, starting with individual bytes and repeatedly merging frequent adjacent pairs. I trained the tokenizer only on the 7,200 interviews used for pretraining.

I packed questions and answers with end markers. Over 640 updates, 16 sequences of 256 tokens per update yielded 2,621,440 next-token targets.

### Loss by speaker

Lower loss means the model assigned higher probability to the observed tokens. Across all complete test windows, average loss per participant token fell from 6.1232 in 001 to 4.9773 in 002 (71,985 tokens). Interviewer text remained easier to predict: loss fell from 3.1031 to 2.1500 (77,375 tokens). The 002 pretraining test loss of 3.4282 covers only a fixed 4,096-token slice.

### Checkpoint selection

Supervised fine-tuning (SFT) scored only the two AI teachers’ summaries and their end markers. Validation loss fell from 5.6837 to 4.8403 over 48 updates.

For direct preference optimization (DPO), I used 49 training pairs where both teachers preferred the same summary. I selected step 11 of 16 using 13 validation pairs. A win meant a higher preferred-to-rejected summary probability ratio than the frozen SFT model assigned. DPO won 4 of 14 test pairs. Rescoring in 32-bit floating point (FP32) reversed six results but left the total at four wins.

On a synthetic check, SFT omitted two constraints and DPO repeated an unsupported claim. I started 003 from 002 SFT step 48 and trained on 8,388,608 more next-token targets.

*Records: STUDENT.md, Foundation-002 · R9700, Foundation-001 · EPYC, What changed in the network, Data and Cloud boundary for 001 and 002, Foundation-003 — data, commands, checks and limitations; docs/model/measurements.json, series: 002.pretrain, 002.sft, 002.dpo.*

## 003 · Ranking and generation

I would use the 003 ranker for two-speaker quotation matching. The summary models invented details.

### Training branches

I resumed the validation-selected 002 supervised model for 8,388,608 next-token predictions on interview questions and answers. This language checkpoint initialized 005.

I then trained on new summaries, repeated supervised fine-tuning (SFT) on earlier summaries and applied direct preference optimization (DPO) using 95 pairs of preferred and rejected responses. From the DPO checkpoint, I trained two branches with automatically verified rewards: direct choice and ranking. Ranking initialized 004.

### Recognition and generation

For each of 64 interviews, I scored the same summary’s average token log probability given the question and each of four similar-length answers in turn. The actual answer ranked first in 35 cases initially and 58 after SFT.

Two AI reviewers per interview from one model family compared anonymous SFT and DPO summaries. They agreed neither summary was usable in 62 cases. By consensus, 1 of 64 SFT summaries and 2 of 64 DPO summaries were usable.

### Choice and verdict

Direct choice compared A and B probabilities. Ranking scored the quotation after each excerpt or each action given a rule and facts, dividing log probability by the square root of candidate token count. Each model chose before seeing a proposal, then judged it correct or incorrect.

Joint accuracy required a correct choice and verdict on the assigned proposal. Across 4,096 test prompts, direct choice scored 50%. With the ranking method unchanged, reward training raised joint accuracy from 33.8% to 73.6%. First-choice accuracy rose from 86.2% to 96.1% for speakers and 49.8% to 51.0% for rules (2,048 prompts each).

I paired prompts by swapping speakers or reversing one fact. The ranker answered correctly under both proposals on both variants for 983 of 1,024 speaker pairs and 107 of 1,024 rule pairs. Direct choice passed none.

*Records: CONTINUATION.md, opening and What changed; docs/model/results.md, Recognition versus generation and What ranking actually changed; docs/model/edition005/research.md, Ancestry.*

## 004 · Rule specialist

On 2,048 rule cards, `004/bind` scored 100% greedy accuracy with fixed action symbols. Restoring only the original verbs cut accuracy to 50.7%.

### What the parser supplies

The parser accepts four exact question forms. It matches two facts to their claims, discards irrelevant text, converts thresholds to AND or OR and orders the branches. Throughout the card, it replaces option A’s verb with X and option B’s with Z.

The model checks each claim against its fact, combines the results, selects an option and judges a proposal visible only at this fifth step.

Training covered all four action inputs: two symbol orders times two rule outcomes. I draw no conclusions about matching unfamiliar verbs or interpreting arbitrary interview conditions.

### Matched controls

After a shared supervised drill, I trained `bind` and the original-verb control `logic` on the same 4,096 cards in identical order, with eight attempts per card.

Greedy decoding takes the more probable choice at each step. I scored 4,096 proposals, two per card. Each required a correct option and verdict. `logic` scored 50.3% with verbs and 49.5% with symbols.

I reused 1,024 test pairs from 003. One changed fact reverses the correct action within each pair. To pass, all five decisions must be correct for both proposals on both cards. `bind` passed all 1,024 pairs with symbols and 97 with verbs.

### Validation and inheritance

I selected checkpoints by the lowest probability of sampling any wrong decision, averaged over both proposals on 256 validation cards. Random exploration gives each wrong choice at least 2% probability. `bind` reached the five-step minimum of `1 − 0.98⁵`, about 9.608%.

I continued 004 from `003/rank`. Quotation attribution fell from 96.1% to 83.3% under the same decoder. I started 005 from the earlier 003 language checkpoint, bypassing 004.

*Records: RULES.md, Results and Training and verification; docs/model/results.md, The action-name experiment and What transferred, what was lost; docs/model/edition005/research.md, Ancestry.*

## 005 · Evidence and quotation

Check each quotation for relevance. On the blind test, `main` copied 6–18 words verbatim in 1,168 of 1,536 answers. Of these, 347 answered the passage’s other question.

### Interview training and review

From the 003 language checkpoint, I continued language training, taught evidence copying and selection, then supervised summaries, excerpts and combined responses. Direct preference optimization on 331 preferred–rejected response pairs produced `base`.

The two models supplying training examples and preferences also judged summaries from 96 unseen English interviews. Approval from both judges in both presentation orders was required. `base` passed 19 cases versus one for supervised 003. No humans rated the summaries. This comparison cannot isolate the effect of preference training.

### Separate online experiments

I trained two branches from `base` independently by rewarding their outputs. Restricted to displayed words, `locate` correctly returned three words before or after a cue on 467 of 2,048 requests versus 41 for `base`. On 512 requests specifying an interior excerpt’s start and length, `quote` solved 97 versus 11 for `base`. Rewording reduced those counts to 50 and zero.

### Synthetic quotation and selection

From `base`, I trained `plain-control` and `tight-kl` on the same 288,000 fictional question pairs, varying instructions for `tight-kl`. I continued `tight-kl` training to produce `main`.

Before blind testing, I selected `main` for the highest development accuracy within limits on how far language and summary predictions could shift from `base`. `unpinned-rep1` exceeded the language limit.

The blind test used 192 fictional passages in four instruction formats. Both questions required their exact target sentences. Of 768 pairs, `base` solved zero, `plain-control` 37, `tight-kl` 174, `main` 162 and `unpinned-rep1` 264. On 576 reworded pairs, `tight-kl` solved 129 versus zero for `plain-control`.

Word overlap solved 412/768 pairs: select the sentence sharing the most distinct lowercase ASCII words with the full request, breaking ties by sentence order.

*Records: FOUNDATION-005.md, What changed and Matched tests of both policies; training.json, development and blind; docs/model-card.md, Training data and procedure and Evaluation.*

## Failures and privacy

A verbatim excerpt can answer the wrong question. A summary can invent details or omit a qualification. Check each citation against the full passage for exact wording and support for the claim.

### Where extraction fails

In the blind test, I paired each fictional passage with two questions requiring different sentences. On 1,168 of 1,536 requests, `main` copied 6–18 consecutive words exactly. Of those excerpts, 347 answered the other question and 104 answered neither. All 451 errors passed the copying check.

### What the memorization check covered

I sampled 762 training pairs and 762 held-out pairs for `base`, the parent model. Each question and the first 40 answer tokens (units of text) had to fit in one 256-token window. I verified that each training window contributed to 005 language training and excluded repeated 40-token openings across both groups.

I supplied the full question and first eight answer tokens. For the next 32 positions, I compared the most likely allowed token with the actual token given the correct text so far. I counted consecutive matches until the first error. Three training answers and seven held-out answers matched at least four tokens. The longest runs were six and five tokens, respectively.

This check leaves `main`, earlier training data, other opening lengths and randomized generation untested. No formal privacy guarantee limits any individual’s influence on the model.

### Handling sensitive material

Screening can miss sensitive details. I sent screened excerpts and candidate responses to external model providers during training. I excluded transcripts and individual predictions from the release. Treat the weights as potentially sensitive.

Use invented examples. Keep identifying details out of prompts and publications. Never try to identify or contact participants, attribute generated words to them or use outputs to make decisions about people.

*Records: research.md (edition 005), A bounded continuation test and What remains exposed; 11-privacy.html, How I checked for copying; model-card.md, Controls and failure modes and Bias, risks and limitations.*

## What I released

I released five branches of Foundation-005 on Hugging Face at `MercuriusDream/reasoning_extraction`. For the 21 original weight files selected across Foundation-001 through 005, this site provides only SHA-256 fingerprints. Each lets you verify a file you already have.

### Choose a branch

Start with `main` for quotation experiments. I selected it on development data before the blind test. Use `base` as the baseline after preference training and before synthetic quotation training.

Compare `plain-control` with `tight-kl` to study fixed versus varied instructions. I trained `main` from `tight-kl`.

`unpinned-rep1` solved more blind test pairs than `main` but predicted interview reply tokens less well. Its training sequence also differed, so the comparison cannot isolate the effect of letting token representations change.

### Run on CPU

Each branch has about 390 MB of weights. Use `native_model.py` for standalone PyTorch. For Transformers, review the custom Python before enabling `trust_remote_code`. Pin the model and tokenizer to the same reviewed commit.

For quotations, split the 256-token limit between 192 input tokens including role markers and 64 generation steps including the stop token. At each step, recompute the full sequence and choose the highest-scoring token excluding IDs 0–3. Stop on ID 4. Without it, mark the output unfinished at the limit.

### Verify and reuse

Check downloads against the branch’s `SHA256SUMS`. Packaging added metadata, changing file fingerprints while preserving weight values.

The site scripts and aggregate measurements suffice to regenerate charts. Repeating training and interview tests requires additional records. I omitted the interviews and original run archive.

I released the Hub weights, model code and documentation under CC BY 4.0. When sharing adaptations, credit Anthropic’s dataset and this release, link the license and describe changes. The site code uses AGPL v3.

*Records: stages.json · series; model-card.md · Model details, How to use the model, Synthetic quotation training, Evaluation, Files and reproducibility, License and citation; Foundation-005-Robust-README.md · Usage, Checkpoints; site README.md · Figures and data, Publish.*

[References and sources](https://extraction.mercuriusdream.com/system-card/#references) · [Original public interview release](https://institute.anthropic.com/your-thoughts-on-ai/download/)
