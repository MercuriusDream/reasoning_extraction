# Training and checkpoint selection

I used the same 97.6-million-parameter causal decoder at every stage of training for checkpoint Foundation-005. Its 12 layers each have 12 attention heads and a hidden width of 768. One table represents the 16,384 tokens on input and scores them on output. The prompt and response share a 256-token window.

I resumed next-token prediction on English interviews from the language stage of Foundation-003, bypassing its later specializations and all of Foundation-004. I then taught the decoder to copy and select excerpts before introducing summaries and quotation followed by summary. In both supervised stages I weighted response loss at 82% and language loss at 18%.

I selected the lowest summary validation loss at update 456 of 1,524, before the second pass introduced reworded instructions. From that checkpoint I applied direct preference optimization to 331 summary pairs on which two teacher models agreed. The objective rewarded increases in the preferred summary’s log odds over its rival relative to the frozen checkpoint. I released the resulting checkpoint on the `base` branch.

## Training the choice between sentences

I trained two branches from `base` for one pass over the same 288,000 fictional pairs. Each passage supported two questions targeting different sentences. I doubled the loss weight on the first three response tokens. Shared openings can reward identical predictions for both questions. At the first token where the sentences differed, I added a penalty unless the correct token outscored its rival by at least two units.

In both branches I froze the shared token table, pulled hidden weight matrices toward their starting values and penalized changes in predictions on synthetic language and summary tasks. I kept instructions constant for `plain-control` and varied them for `tight-kl`. The runs used different random seeds.

## Choosing the primary checkpoint

I reserved 1,024 development pairs and tested each under plain and varied instructions. A trial counted only if both answers matched exactly. I ranked checkpoints by mean paired accuracy across formats, subject to ceilings on KL divergence from `base` in next-token predictions: 0.15 for language and 0.30 for plain summary requests. This selected update 12,000 for `plain-control` and 10,000 for `tight-kl`.

I continued from `tight-kl` at one-sixth the peak learning rate with stronger prediction penalties. Before blind testing, I chose update 1,500 as `main`. It solved 560 of 2,048 development trials. At update 2,000 the model solved six more plain trials and one fewer varied trial. Language divergence rose from 0.1465 to 0.1596, crossing the ceiling.

The highest blind score, 264 of 768 pairs, came from `unpinned-rep1`. Its development language divergence of 0.1927 had already ruled it out. Its training path from `base` also differed, so I cannot isolate the effect of unfreezing the token table.

<!-- Audit: docs/model/architecture.md parameter sum 12,582,912 + 28,311,552 + 56,623,104 + 19,200 + 36,864 = 97,573,632. FOUNDATION-005.md Design and data, Language and supervised training, Feedback and online learning: ancestry, replay, wording, teacher agreement, frozen reference. docs/foundation/15-replication.md: shared pairs, first three tokens, synthetic anchors, repeated formats. stage_release.py BRANCHES.{branch,run_id,lineage,step}, Training and selection: main = v7-varied-rep1-cool-tight; unpinned-rep1 = v5-varied-rep1-kl65. training.json foundation_005.stages.sft.{best_step,steps}; development.{plain_pairs,varied_pairs,max_language_kl,max_summary_kl,runs.*.selected,runs.*.points[]} maximize correct subject to both KL ceilings; 2 × 1,024 trials; plain = correct − varied, 560 − 274 = 286 vs 565 − 273 = 292 at steps 1500/2000; language_kl rounded. evaluation.json candidates.*.meta.{best_step,config.{lr,kl_lang,kl_sum,anchor_decay,pin_emb,front_boost,div_margin,seed},best_metrics.{anchor_lang_kl,eligible}}, LR ratio 0.00015/0.000025 = 6; maximum blind.overall.{paired,pairs} among candidates and reference only. -->
