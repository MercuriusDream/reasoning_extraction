# Limits and implications

I applied a simple acceptance rule to the unpinned checkpoint: keep a pair if both responses stop after copying 6–18 consecutive words verbatim from the passage. Of the 539 pairs I would keep, 275 (51.0%) contained at least one quotation from the wrong sentence. I counted a pair once even if both quotations missed their targets.

I defined the right sentence in advance. That choice could penalize a shorter, sufficient answer. Allowing shorter excerpts within the same word limits that retained the assigned fact verbatim and stayed inside the requested sentence recovered no additional pairs. Whether readers need the whole sentence remains open. I would give independent readers the question and excerpt, hide the model and scoring key, and ask them to write the answer or mark the evidence insufficient. I would then show the full passage and record which answers they revise or qualify.

## What would explain the failures?

On three-sentence passages, the model returned the requested sentence for 110 of 512 questions. Yet none of the 158 pairs that passed the copying check contained both requested sentences. These passages also required paraphrase or inference, so I cannot attribute the failures to the extra sentence alone.

I would independently vary the presence of an irrelevant sentence and the wording of each question, keeping its meaning fixed. I would rotate the extra sentence through all positions. A drop when I append it after both original sentences would show that moving the target cannot fully explain the errors. If replacing shared words with synonyms hurts selection even in the original two-sentence passages, that would support reliance on verbal overlap.

## Checking a citation

I tested 48 handwritten fictional scenarios with fixed prompts and greedy decoding. Repeating them across formats gives me no estimate of error rates in interviews. For each citation, I would locate the exact words, read the surrounding passage for qualifications, and state which part of the claim the quotation supports. If the passage supports a narrower claim, I would narrow the claim before citing it.

I would use invented passages for the proposed tests and keep identifying details out of prompts. I gave the `base` checkpoint the full question and the first eight tokens of the answer, then counted consecutive matches with the withheld text. That check leaves disclosure by the unpinned checkpoint unmeasured.

<!-- Audit: stage_release.py maps study focus v5-varied-rep1-kl65 to unpinned-rep1; release main is v7-varied-rep1-cool-tight. evaluation.json candidates[v5-varied-rep1-kl65].blind: overall.paired_literal 539 − overall.paired 264 = 275; 275/539 = 51.0% rounded; overall.paired_fact 264; overall.outcomes.partial_fact and other_literal both 0, so literal misses are opposite_sentence or extra_sentence (blind.py score, STRICT, FACT, _paired). by_group.extra: exact 110, prompts 512, paired_literal 158, paired 0. protocol.json strict, fact, primary, scenarios, reworded, decoding, extra, limits. training.json prefix_check.checkpoint, given_reply_tokens, note; system/08-risk.md for question context. Acceptance rule hypothetical; reader and intervention tests proposed only, assuming equivalent paraphrases. -->
