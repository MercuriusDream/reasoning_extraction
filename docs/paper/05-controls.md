# What the controls can solve

I compared the unpinned model with three deterministic rules. I split each reply into sentences at periods, kept the punctuation and marked each rule’s selection as a stopped response. All three rules therefore pass the strict copying test on all 1,536 prompts by construction. The model passes on 1,233. This gives the rules an advantage: they only have to select a sentence, while the model also has to reproduce it and stop.

## The ceiling for a fixed position

Always taking the first sentence yields 680 exact answers (44.3%). Taking the last yields the same count. Neither rule solves a pair in any group or format. The two questions about each reply require different sentences, so a rule that repeats its choice can get at most one answer right per pair. Even if it always avoids the distractor, its ceiling is 50% on individual questions and zero on pairs.

I can tighten that bound for a rule that chooses a position using only the sentence count. Either position earns 512 correct answers across the two-sentence replies. In three-sentence replies the targets occupy the first, middle and last positions 168, 176 and 168 times respectively. Choosing the middle raises the best possible total to 688 (44.8%). The model gets 878 answers right (57.2%) and solves 264 of 768 pairs (34.4%).

## What shared words reveal

I lowercased the complete request, including the instruction, and each sentence, then extracted runs of ASCII letters. I counted distinct words shared with the request and chose the earliest sentence with the highest count. This rule gets 1,096 answers right (71.4%) and solves 412 pairs (53.6%). A change in shared words alone can therefore produce the switch in answers that the paired test requires.

The two methods rank the two-sentence groups differently. Of 256 pairs per group, word overlap solves 238 in the near group (similar cues or minimally different facts) and 174 in the direct group (distinct cues). The model solves 125 near and 139 direct pairs. The near group thus accounts for 113 of the 148 pairs in the net gap. Neither method solves a pair in the extra group. There I cannot separate the effect of adding a third sentence from that of requiring paraphrase or inference.

Word overlap leads in every format. Of 192 pairs per format, it solves 106 in plain and 106 in before, compared with 68 each for the model. It solves 100 each in after and record, where the model solves 62 and 66, respectively. Across the three reworded formats, that gives 306 of 576 pairs for word overlap and 196 for the model.

<!-- Audit: robust005/stage_release.py unpinned step-6000 rep1 run_id selects evaluation.json candidates[run_id].blind.{overall.{strict,exact,paired,pairs},by_position.*.prompts,by_group.*.paired,by_format.*.paired,reworded.paired}. protocol.json controls.{first,last,word_overlap}.{strict,exact,overall,by_group,by_format,reworded}, controls_key, prompts, pairs, pairs_per_group, pairs_per_format, reworded_pairs, formats, near, direct, extra. robust005/blind.py _build, prompts, _words, controls, score, _paired: distinct paired targets, stopped whole sentences, first maximum. Recomputed controls() equals protocol.controls; verified distinct targets within every pair. Same choice implies ≤1/2; fixed slot per length gives 512+max(168,176,168)=688; endpoints 512+168. Percentages use prompt or pair totals; net paired gaps 238−125=113 and 412−264=148, not matched wins. -->
