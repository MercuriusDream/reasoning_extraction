# When the ranking reverses

On three-sentence replies, the unpinned model copied a valid span for both questions more often than the first pinned stage did: 158 pairs against 140. When I required the exact sentence each question asked for, the ranking reversed. The first pinned stage got 13 pairs right. The unpinned model got none. Its 110 exact answers across 512 prompts fell on 110 different pairs.

I scored 256 pairs per stratum, requiring the model to stop after each answer. Direct replies contained two sentences with distinct cues. Near replies also contained two sentences, with similar cues or facts that differed only slightly. In the extra stratum I added a third sentence and asked questions that called for recognizing a paraphrase or drawing an inference. I cannot separate the effects of those changes.

The unpinned model led on both direct and near, with 139 and 125 correct pairs. The two pinned models trained on varied instructions came within one pair of each other on direct (109 at the first stage, 110 at the second) and extra (13 and 12). Near accounted for their entire 12-pair gap overall: 52 against 40. The plain control scored 28, 8 and 1 on direct, near and extra respectively. The base model scored zero throughout.

## How much weight would change the winner?

I varied the share w assigned to extra from the panel’s one third to 100%, splitting the remaining weight equally between direct and near. For counts D, N and E, the weighted success rate is [(1 − w)(D + N)/2 + wE] / 256.

Across the two shorter strata the unpinned model averaged 132 successes against 80.5 for the first pinned stage. On extra it trailed by 13. The two scores meet when 51.5(1 − w) = 13w, or w = 103/129 (79.84%). Above that share the first pinned stage leads all five models. At 80%, the scores are 10.35% against 10.31%. If the first pinned stage had missed one more extra pair, the unpinned model would still lead.

The unpinned model falls behind the second pinned stage as w passes 82.61%, then behind the plain control as w passes 99.13%. At 100% the unpinned model ties the base model for last, and even the winner gets only 13 of 256 pairs right (5.08%). I held the mix of 16 scenarios within each stratum fixed. This calculation cannot tell me how often such requests occur or how stable the ranking would be on new scenarios.

<!-- Audit: stage_release.py branch/run_id entries and training.json blind.group_successes cross-check the five releases. I call the paper’s focal model unpinned; the staging script labels it unpinned-rep1 and reserves main for pinned stage two. evaluation.json {reference,candidates.*}.blind.by_group.{direct,near,extra}.{paired,pairs,paired_literal,exact,prompts}; extra paired_literal 158 vs 140; 100 × 13/256 = 5.078125. blind.py _build, score, STRICT, _paired; protocol.json groups, direct, near, extra, primary, strict, limits. With zero paired successes each exact hit occupies a distinct pair. Fixed within-stratum mix; crossings vs unpinned = (264 − D − N)/(264 − D − N + 2E): 103/129, 19/23, 114/115, 1. At w=.8 scores 26.5/256 vs 26.4/256; subtracting .8/256 flips the lead. -->
