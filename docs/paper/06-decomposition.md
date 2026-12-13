# How single answers hide paired errors

The unpinned model answered 878 of 1,536 questions correctly. For 350 of those correct answers, it missed the other question about the same passage. Those answers account for the entire gap between 57.16% accuracy on individual questions and 34.38% accuracy on pairs.

I recovered the distribution of errors from two counts. Let E count exact answers and B count pairs with both answers exact. Each solved pair contributes two to E. The remaining E − 2B correct answers each belong to a different pair with exactly one success. That leaves 768 − E + B pairs with neither answer correct. A pair with one success earns half credit under individual scoring and zero under paired scoring.

In order of **two, one and zero** correct answers, I found 0, 33 and 735 pairs for the base model and 37, 95 and 636 for the plain control. The counts were 174, 406 and 188 for the varied-wording pinned model and 162, 393 and 213 for its continuation. The unpinned model had 264, 350 and 154. Only for this last model did most correct answers belong to fully solved pairs: 528 of 878.

## How often did the model repeat a target sentence?

The unpinned model gave identical replies on 294 pairs. I asked how often it repeated a sentence that answered one of the two questions. Each such repetition yields one correct answer and one selection of the opposite question’s target.

For two-sentence passages I could recover the count exactly. Every literal copy was a complete target sentence. Of 381 pairs with two literal copies, 264 were fully correct. Each of the remaining 117 pairs required at least one opposite selection. I counted exactly 117 opposite selections across all 512 pairs in this group. So in each of those 117 pairs, the model gave the same target sentence twice.

For three-sentence passages, I could bound the count. The model gave identical replies on 174 pairs. All replies stopped, so identical replies on the same passage either both qualified as literal copies or neither did. I counted 348 copies, including 158 pairs with two copies apiece. That leaves 256 − 348 + 158 = 66 pairs with no copies. At least 108 pairs therefore repeated a literal copy. The model copied the distractor exactly 131 times, enough for at most 65 repetitions. That leaves at least 43 repeated targets. The 107 opposite selections set the upper bound.

Across both groups, repeating a target accounted for 160 to 224 of the 350 pairs with one correct answer. On the other 126 to 190 pairs, the model changed its reply and still missed one question.

<!-- Audit: stage_release.py BRANCHES; training.json blind.released.{both_correct,identical} by branch. evaluation.json reference then candidates mapped to plain-control, tight-kl, main, unpinned-rep1 (focal v5); blind.overall.{pairs,prompts,exact,paired,identical}. (E,B)=(33,0),(169,37),(754,174),(717,162),(878,264); triples=(B,E−2B,768−E+B); rates E/1536,B/768; majority 2B>E/2. protocol.json primary,strict,decoding,direct,near,extra; blind.py _build,score,_results,_paired: shared passage, distinct reciprocal targets, trimmed equality. Focal blind.overall.outcomes.{unfinished,partial_fact,other_literal}=0. blind.by_group.{direct,near,extra}: sum first two pairs=512, paired_literal−paired=(194+187)−(139+125)=117=outcomes.opposite_sentence (55+62); extra lower=identical−(pairs−strict+paired_literal)−floor(outcomes.extra_sentence/2)=174−(256−348+158)−65=43, upper=outcomes.opposite_sentence=107. Add 117; subtract endpoints from 350. No independence assumption. -->
