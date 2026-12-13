# 003 · A smaller decision

I could score 50% on my new test without reading a word of evidence. All I had to do was pick A every time, then say yes if someone proposed A and no if they proposed B.

## What I could check

Late in Foundation-003, I gave the student a smaller job than writing an interview summary. I wanted a decision I could check exactly, down to what should happen if I changed one fact.

I built 49,150 practice prompts from 12,288 interviews, arranging the prompts in pairs. In the quotation exercise, I asked which of two speakers a quotation belonged to, then swapped the speaker assignments. In the rule exercise, I gave the student a hypothetical rule and a card of facts, then flipped one true-or-false fact. The options stayed in place, but the correct choice switched sides. That’s why always picking A gets exactly one question right in every pair.

The rules were fictional. I could specify exactly which action followed from the facts without making any assumptions about what a participant would have done. For both exercises, a checking program reconstructed the question from a separate record, worked out the unique answer and rejected cases where the stored answer disagreed. The student saw only the exercise.

## A choice and a verdict

I restricted the first response to A or B. Only after the student committed did I show it a proposed answer and ask for a verdict, Y or N. An earlier version showed the proposal up front. After 85 updates I’d exhausted the supply of training batches that gave the student useful feedback. I set that version aside without a test score.

A correct choice and a correct verdict together earned one point. Anything else earned zero. Once the student knows which option is right, judging a proposal takes just a comparison. I could check consistency that way, though the student could raise its score simply by learning how to express agreement.

This was reinforcement learning with verifiable rewards: the student tried answers, and the checking program supplied the training signal. For each prompt I sampled eight attempts from the current student. I compared each attempt’s reward with the average of the other seven. I repeated that calculation for the first choice alone and gave it half weight in training. A good choice could still count when the verdict went wrong.

## Two ways to choose

Both specialists started from the same parent, the student I’d trained on preferences between pairs of summaries. The direct specialist used the model’s scores for A and B as the next letter after the question and evidence.

I trained it for 1,280 updates and kept the version from step 1,024. On a separate validation set, that version had the lowest probability of getting either decision wrong, averaged over both proposals. Its joint test score was 50%.

For the other specialist I used the language model to rank two possible continuations. For quotations, I put the same quotation after each excerpt in turn and asked how likely the model found it there. For rules, I kept the rule and card fixed and scored each offered action as a continuation.

The model predicts one piece of text, or token, at a time. For each candidate I added up the logarithms of the probabilities it assigned to those tokens. Longer candidates have more terms in that sum, each of them zero or negative. To temper the length penalty I divided the sum by the square root of the token count. Those two scores took the place of the scores for A and B. The option label came after the text being scored.

The specialists trained on separate prompts (20,480 direct, 14,336 ranking) and different schedules. I couldn’t attribute a difference in their scores to ranking alone. To measure what the ranking specialist learned, I used the same ranking procedure on its parent.

## Where the points came from

I used the same 4,096 test prompts for both specialists, with wording held out of training. I took the most likely response at each step and scored each prompt with its assigned proposal. With ranking, joint accuracy rose from 33.8% before training to 73.6% afterward. First-choice accuracy rose from 68.0% to 73.6%.

On the 2,048 quotation prompts, the parent already picked the right speaker 86.2% of the time. Requiring a correct verdict as well cut that figure to 43.2%. After training, both figures were 96.1%. Most of the room for improvement had been in the verdict.

On the 2,048 rule prompts the joint score more than doubled, from 24.5% to 51.0%. Yet the student picked the right action just 51.0% of the time, barely up from 49.8%. When it chose correctly, the verdict now almost always followed. The choice itself was still close to chance.

## Change one fact

For a stricter test, I tried both possible proposals on both members of each pair. I counted a group as correct only if the student got all four encounters right. My always-A strategy fails every group. So did the direct specialist.

The ranking specialist passed 983 of 1,024 quotation groups. It passed just 107 of 1,024 rule groups. When I swapped the speakers, the student usually followed the quotation. When I changed the fact that determined the action, it failed the full test nearly nine times in ten.

I carried the ranking specialist’s weights into Foundation-004 with a narrower question. How much difference would it make to keep the facts and rules fixed and change only how I named the actions?

*Records: CONTINUATION.md · What changed, What the verifiable rewards taught; rewards.md · Two ways to commit, How the verifier assigns credit; results.md · What ranking actually changed, The action-name experiment.*
