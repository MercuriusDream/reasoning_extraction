# Recognition and generation diverge

After midtraining, the model matched 127 of 128 supplied summaries to the right answers. Supervised fine-tuning took that score to 128. Over the same step, successful quotations fell from 81 to 68 under the original instruction and from 75 to zero when I reworded it. Recognition had room to improve by just one match while copying could still change substantially.

For recognition, I held the question and a teacher’s summary fixed. I ranked the true answer and the three alternatives closest to it in token length by the mean log probability per token the model assigned to the summary. I split credit for ties at the top.

For copying, I gave the model only the instruction, question and answer. I counted any exact excerpt of 6–18 consecutive words followed by a stop, even if the excerpt was irrelevant. I used the same 128 held-out answers for both instructions. After preference training, `base` still matched all 128 supplied summaries. It copied successfully 66 times under the original instruction and never under the rewording.

The original instruction alone would put `unpinned-rep1` and `main` level at 26 successes each. For `unpinned-rep1`, 25 of those 26 answers also yielded a valid excerpt after rewording, and four more passed only under rewording. For `main`, the corresponding counts were 20 and two. The seven-case gap under rewording splits into five more passes under both instructions and two more under rewording alone.

## Grounding a new summary

I tested whether generated summaries tracked changes in object, negation, restriction or speaker across 64 fictional pairs. Both summaries in a pair had to pass lexical checks, which can reject valid paraphrases. With ordinary labels, `unpinned-rep1` passed four pairs and `base` five. With changed labels, they passed 27 and seven. At least 23 of those 27 pairs for `unpinned-rep1` therefore failed with ordinary labels. None of the 27 tested a change of speaker.

On 96 separate interviews, I asked the two AI teachers who supplied training supervision to judge summaries in both presentation orders. Only 19 `base` summaries earned all four approvals for preserving the main point, scope and qualifications without unsupported claims. I cannot tell which recognition successes would have passed this review.

## Recognition and paired quotation across releases

I compared recognition out of 128 with exact, stopped quotations for both questions on each of 768 blind pairs. Three releases were nondominated: no other release improved one score without lowering the other. They were `plain-control` (128, 37), `tight-kl` (126, 174) and `unpinned-rep1` (118, 264). `plain-control` matched `base` on recognition and gained 37 pairs. `tight-kl` exceeded `main` by one match and 12 pairs. These five checkpoints leave open whether another model could improve both scores.

<!-- Audit: docs/model/measurements005.json comparisons.{mid,sft,dpo}.grounding.{top1,top1_examples} (product), free.{evidence,evidence_transfer}.{strict_successes,count}; blind.{cases,candidate.usable}. FOUNDATION-005.md opening, interview split and Evaluation design: teacher roles, scoring, shared writer inputs across instructions, distinct review; no assumed linkage from equal denominators. training.json matching, literal, blind.released.*.{matches,both_correct}. stage_release.py branch/run_id maps main to v7-varied-rep1-cool-tight, unpinned-rep1 to v5-varied-rep1-kl65, base to reference. evaluation.json reference and four released candidates: retention.comparison as above; joint_rates.{both_strict,reworded_only} × writer_cases: 29−22=(25−20)+(4−2), within-model overlap only. retention.contrast.{plain,relabeled}.{overall,speaker}.{both,pairs}: same pairs, at most four common, 27−4=23 minimum relabeled-only. blind.overall.{paired,pairs}, protocol.json primary, blind.py _paired. Maximize both counts, strict gain on at least one: 37−0, 126−125, 174−162. -->
