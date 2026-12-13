# What if I shuffled the answers?

On three-sentence replies, `main` solved 12 of 256 pairs and `unpinned-rep1` solved none. Yet for each checkpoint, keeping answers with their original questions rather than assigning them at random was worth just 1.5 additional correct answers in expectation across 512 prompts. I computed this diagnostic after seeing the results.

I held the passage, instruction format and two generated answers fixed. With equal probability I either kept the answers in place or exchanged them. This preserves every choice of what to copy, including how often the model copied a distractor. Let E count exact answers and O count answers that reproduced the other question’s target. Keeping the answers in place scores E. Exchanging them scores O. Random assignment therefore scores (E + O) / 2 on average. The observed advantage in number of answers is

**A = E − (E + O) / 2 = (E − O) / 2.**

For `main`, I counted 123 exact answers and 120 opposite answers. The 12 fully correct pairs contributed 24 exact answers and no opposite answers. Across the remaining pairs, the imbalance ran the other way: 99 exact against 120 opposite. For `unpinned-rep1`, the counts were 110 against 107. Both gained 0.29 percentage points over random assignment, compared with 13.18 and 30.57 points, respectively, on two-sentence replies with similar cues or facts.

## Where the accuracy gap arose

In each of these groups, `main` copied a valid span on 347 of 512 prompts. Yet exact answers fell from 241 to 123. I can account for the 118-answer gap in two parts. The three-sentence group had 104 distractor copies, leaving 243 rather than 347 copies of either target. This reduced the random-assignment expectation by 52 answers. The remaining 66 came from a smaller advantage over that expectation, down from 67.5 to 1.5.

This is an accounting identity across different sets of replies. The three-sentence questions also required paraphrase or inference. A small net advantage can reflect offsetting successes and errors; it does not establish that the model ignored the question.
