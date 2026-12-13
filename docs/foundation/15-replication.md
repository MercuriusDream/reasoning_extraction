# From base to the five releases

My model answered both questions correctly in 560 of 2,048 trials on the development set. Five hundred updates later it solved 565, and I kept the earlier version.

## A question the model could ignore

I released the Foundation-005 preference checkpoint of `reasoning_extraction` as `base`. Given a summary and four interview replies, it matched the summary to the right reply in all 128 cases. Could it pick the right sentence to quote when I changed the question?

I asked two questions about each of 64 fictional passages. Each question called for a different detail. On the CPU, `base` returned the exact sentence 22 times in 128 attempts. All 22 hits came from the first sentence. On the GPU I got 21 hits, again all from the first sentence. Neither run answered both questions correctly on a single passage.

Copying the first eight words passed the literal quotation check all 128 times. It answered half the questions correctly and solved zero pairs. I made the choice between sentences part of training itself.

## Two ways to teach the same choice

I trained two branches from `base` on the same 288,000 fictional pairs, one pass each. Each pair used one passage, two questions and two different target sentences. I added no interview text. In `plain-control` I kept the instruction fixed. In `tight-kl` I varied how I asked for the quotation.

The model predicts one piece of text, or token, at a time. At the first token where the two target sentences diverged, I added a penalty if the model didn’t favor the right continuation by a wide enough margin. I also gave mistakes on the first three tokens more weight, even when the sentences began alike.

In both branches I pinned the embeddings, the shared table that represents tokens on the way in and scores them on the way out. After each update I restored that table to its `base` values and nudged the other weight matrices back toward their starting points. I also penalized changes in the model’s predictions on synthetic language and summary examples.

## Where I drew the line

For selection I tested 1,024 development pairs twice, once with plain instructions and once with varied wording. Each question had to yield its own complete sentence, punctuation included. I ranked saved versions, or checkpoints, by their average paired accuracy across the two formats.

To qualify, a checkpoint also had to stay close to `base`. I measured the shift in next-token probabilities using KL divergence. I set two ceilings: 0.15 for language and 0.30 for plain summary requests.

At steps 9,000 and 11,000, `tight-kl` solved 550 of the 2,048 trials. Both times it exceeded the language ceiling. Step 10,000 solved 530 and passed both checks. I started `main` there, cut the peak learning rate to one sixth and increased the penalties for changing language and summary predictions.

At step 1,500, `main` solved 286 plain pairs and 274 varied ones. Its language divergence was 0.1465. At step 2,000 that figure reached 0.1596. That’s why I gave up five correct pairs. I chose step 1,500 before running the blind test once.

## What happened when I reworded the instruction

The blind test used 48 new fictional scenarios, each rearranged into four passages. I asked both questions in four formats per passage: one plain, two with the instruction on opposite sides of the question, and one structured request. That gave me 192 plain pairs and 576 reworded ones.

On plain requests, `plain-control` and `tight-kl` solved 37 and 45 pairs respectively. On reworded requests the counts were zero and 129. That gap suggests that varying the instruction helped. The runs shared examples, training budget and update settings, though I used different random seeds and selected different steps.

`base` solved 0/768 pairs. `main` solved 162, twelve fewer than its parent `tight-kl`. The success rates for `main` looked similar across plain and reworded requests: 42/192 and 120/576. Yet `main` answered both questions correctly in all four formats on only 29 of the 192 passages.

A rule that picked the sentence sharing the most distinct words with the request, taking the first in a tie, beat every model at 412/768. All 412 successes came from the two-sentence groups. In the group that added a third sentence and required paraphrase or inference, the rule scored 0/256 and `main` managed 12/256.

## What repeated and what slipped

For the fifth branch, `unpinned-rep1`, I let the embeddings change. This branch took a different training route from `base`, so I can’t isolate the effect of freeing that table. Its language divergence of 0.1927 missed the cutoff. It solved 264/768 blind pairs, the best of the seven checkpoints, yet missed every three-sentence pair.

I evaluated two more candidates without releasing them. Neither qualified on development data. I repeated the pinned training on a separate set of fictional pairs. This time I started stage two from the final checkpoint of stage one and changed the learning rate and penalties. This model solved 146/768 blind pairs, including 102/576 reworded pairs. The second unpinned run solved 245/768, including 186/576 reworded.

Both unpinned models did worse at predicting interview replies. Across 143,773 reply tokens from 256 held-out interviews, I measured how surprising each next token was to the model. I used natural logarithms, so the unit of surprise is a nat. Relative to `base`, average surprise rose by 0.0721 nats per token for `main` and 0.0649 for the second pinned run. The unpinned increases were 0.3565 and 0.3807. Both unpinned models also slipped to 118/128 on the summary matching test that `base` had passed every time.

*Records: REPRODUCE-005.md · Start in a new destination; replication.json · controls, replay; training.json · development, blind; model-card.md · Synthetic quotation training, Evaluation; stage_release.py · Training; Foundation-005-Robust-README.md · Sealed blind panel, 005 retention, Checkpoints.*
