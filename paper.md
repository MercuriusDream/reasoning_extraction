# When copying is not answering

Paired tests of evidence selection in a 97.6-million-parameter language model

mercuriusdream · 13 December 2026 · Independent working paper

[Illustrated paper](https://extraction.mercuriusdream.com/paper/) · [PDF](https://extraction.mercuriusdream.com/paper.pdf)

## Abstract

For each fictional passage, I asked reasoning_extraction two questions that called for different sentences. My development-selected checkpoint (main) copied valid spans for both questions on 524 of 768 pairs, but returned both requested sentences on only 162 (21.09%). Its gain over the baseline (base) was 21.09 percentage points (95% scenario-bootstrap interval 14.06–28.39). A word-overlap rule solved 412 pairs. The highest-scoring checkpoint (unpinned-rep1) solved 264, yet failed on every three-sentence pair and exceeded a development limit on language drift. I separate copying from assignment, measure how rankings change with the test mix and compare six storage formats on a second, public set of 24 passages.

## Question and contribution

Finding a quotation in the original reply verifies its wording. How much does that tell me about whether the model used the question to choose what to quote? I can produce a valid quotation on all 1,536 requests in this test by returning the first sentence every time. I even get the exact sentence requested 680 times without reading a single question.

I test whether changing the question alone can redirect the model from one sentence to another. I present the same reply twice in the same instruction format, each time asking a question that calls for a different sentence. I generate each answer independently by greedy decoding. I count the pair as correct only if the model reproduces each requested sentence in full and stops.

Any deterministic rule that ranks sentences using only the reply and the fixed instructions must return the same text twice. It can answer at most one question correctly. A single successful pair therefore rules out such a rule as a complete account of the model’s behavior. The converse does not hold. A model could use the question to locate the right passage and stop a few words short.

I focus on two checkpoints of `reasoning_extraction`, identified by their release branches. I chose `main` on development data before opening the test. It returned two different answers on 328 pairs and got both right on 162. I also examine `unpinned-rep1`, the highest scorer among six candidates on this test. This retrospective comparison cannot change the selection: the unpinned checkpoint exceeded the development limit on language drift. Across 192 fictional replies presented in four instruction formats, the unpinned checkpoint gave different answers on 474 of 768 pairs. It answered both questions exactly on 264 pairs. Those successes account for just under half of the 539 pairs on which it produced two valid verbatim spans.

The model could identify which information the question asks for, or it could simply favor sentences that share words with the request. I can pass 412 pairs by choosing the sentence with the most distinct words in common with the full request, breaking ties in favor of the earliest sentence. Paired success establishes question sensitivity on these fixed prompts. It leaves open how the model selects a sentence and how often it would succeed on real interviews.

## Related work

A model can copy a sentence perfectly and still answer the wrong question. I draw on work in extractive question answering to specify what the model must return, and on behavioral tests to specify when its choice should change.

In [SQuAD: 100,000+ Questions for Machine Comprehension of Text](https://aclanthology.org/D16-1264/), Rajpurkar et al. (2016) define each answer as a span from the corresponding passage. I retain the requirement that the answer come from the passage, but I ask for a complete sentence. A shorter span can convey the requested fact while omitting the words that connect it to the question. I therefore score recovery of the fact separately from reproduction of the sentence.

Jia and Liang (2017) hold the question and correct answer fixed while adding a distracting sentence in [Adversarial Examples for Evaluating Reading Comprehension Systems](https://aclanthology.org/D17-1215/). My primary test reverses that logic. I hold the passage fixed and change the question so that a different sentence becomes correct. Their test asks whether a model can resist distraction. Mine asks whether it can redirect its choice. A model that repeats the same sentence must miss at least one question.

Gardner et al. (2020) propose making small, meaningful edits to existing test items in [Evaluating Models’ Local Decision Boundaries via Contrast Sets](https://aclanthology.org/2020.findings-emnlp.117/). I construct a contrast set by writing the two questions together instead. I count a pair as correct only if the model reproduces the requested sentence exactly and stops for each question.

In [Beyond Accuracy: Behavioral Testing of NLP Models with CheckList](https://aclanthology.org/2020.acl-main.442/), Ribeiro et al. (2020) distinguish tests of invariance from tests that specify how a prediction should change. I use both. Reversing sentence order should preserve the quotation for a given question, even when the target moves. Changing the question should redirect the quotation without moving any sentence. I also exchange the facts between the two target sentences. For a fixed question, the model should then quote the same sentence frame with the newly assigned fact.

Two distinctions limit what I infer from success. Gao et al. (2023) evaluate answer correctness and citation quality separately in [Enabling Large Language Models to Generate Text with Citations](https://aclanthology.org/2023.emnlp-main.398/). Here the quotation itself is the answer. I can verify its origin by matching text, but that check alone says nothing about its relevance.

In [ERASER: A Benchmark to Evaluate Rationalized NLP Models](https://aclanthology.org/2020.acl-main.408/), DeYoung et al. (2020) distinguish agreement with human evidence annotations from the influence of that evidence on a prediction. I test whether the model selects the designated evidence for each question. Even a rule that counts shared words can switch sentences correctly, so a successful pair does not identify how the model chose the evidence.

## From interviews to evaluation

Claude users chose whether to take part in Anthropic’s *Your thoughts on AI* and whether to share their interviews publicly. Anthropic reports 490,074 interviews. I used [the first public release](https://institute.anthropic.com/your-thoughts-on-ai/download/), which covers 187,098 interviews in 82 languages, or 38.2% of the study total. Either choice could affect which subjects appear in the public record. I count interviews because I cannot determine how many distinct people took part.

### Counting the English interviews

I drew from the 93,372 interviews labeled English. I excluded interviews with content warnings and screened adjacent questions and replies for length, contact details and sensitive terms. I assigned whole interviews to training, validation or testing, then filled separate quotas within each split.

I numbered the checkpoints of `reasoning_extraction` Foundation-001 through Foundation-005. The runs for 001 and 002 shared 7,712 interviews. The run for 003 added 21,888, and the run for 004 reused practice material from 003. For 005 I excluded those 29,600 interviews plus 1,028 from earlier pilot and teacher work, for a total of 30,628.

For 005 I allocated 42,784 new interviews: 41,344 for training, 416 for validation and 1,024 for testing. I reserved task interviews first, favoring replies that qualified a claim. Writing, feedback and reward experiments accounted for 8,576 training interviews. The remaining 32,768 supplied 471,076 question–answer pairs for language modeling. An interview with several eligible exchanges could therefore contribute repeatedly to training.

Counting shared interviews once gives 72,384 across all five runs. This total includes held-out interviews and material for separate experiments. It would overstate the training sample for any one checkpoint.

### Holding the reply fixed

In the blind summary review for 005, 24 of 96 questions also appeared in language training, each with a different reply. To isolate whether a model changes its selection when the question changes, I needed the reverse comparison.

I wrote 48 fictional scenarios. Two ways of assigning facts and two sentence orders gave me 192 distinct replies. For each reply I asked two questions separately, each requiring a different sentence. A model that copies the same sentence twice must fail at least once, even if it reproduces every word perfectly.

I repeated each comparison in four prompt formats, yielding 768 paired tests. Each scenario thus contributes 16 times, regardless of how often a comparable situation arises in conversation. I can measure the error under these conditions. Estimating its prevalence in volunteer interviews would require knowing how often those interviews present comparable choices and how the model handles them in the original wording.

## Training and checkpoint selection

I used the same 97.6-million-parameter causal decoder at every stage of training for checkpoint Foundation-005. Its 12 layers each have 12 attention heads and a hidden width of 768. One table represents the 16,384 tokens on input and scores them on output. The prompt and response share a 256-token window.

I resumed next-token prediction on English interviews from the language stage of Foundation-003, bypassing its later specializations and all of Foundation-004. I then taught the decoder to copy and select excerpts before introducing summaries and quotation followed by summary. In both supervised stages I weighted response loss at 82% and language loss at 18%.

I selected the lowest summary validation loss at update 456 of 1,524, before the second pass introduced reworded instructions. From that checkpoint I applied direct preference optimization to 331 summary pairs on which two teacher models agreed. The objective rewarded increases in the preferred summary’s log odds over its rival relative to the frozen checkpoint. I released the resulting checkpoint on the `base` branch.

### Training the choice between sentences

I trained two branches from `base` for one pass over the same 288,000 fictional pairs. Each passage supported two questions targeting different sentences. I doubled the loss weight on the first three response tokens. Shared openings can reward identical predictions for both questions. At the first token where the sentences differed, I added a penalty unless the correct token outscored its rival by at least two units.

In both branches I froze the shared token table, pulled hidden weight matrices toward their starting values and penalized changes in predictions on synthetic language and summary tasks. I kept instructions constant for `plain-control` and varied them for `tight-kl`. The runs used different random seeds.

### Choosing the primary checkpoint

I reserved 1,024 development pairs and tested each under plain and varied instructions. A trial counted only if both answers matched exactly. I ranked checkpoints by mean paired accuracy across formats, subject to ceilings on KL divergence from `base` in next-token predictions: 0.15 for language and 0.30 for plain summary requests. This selected update 12,000 for `plain-control` and 10,000 for `tight-kl`.

I continued from `tight-kl` at one-sixth the peak learning rate with stronger prediction penalties. Before blind testing, I chose update 1,500 as `main`. It solved 560 of 2,048 development trials. At update 2,000 the model solved six more plain trials and one fewer varied trial. Language divergence rose from 0.1465 to 0.1596, crossing the ceiling.

The highest blind score, 264 of 768 pairs, came from `unpinned-rep1`. Its development language divergence of 0.1927 had already ruled it out. Its training path from `base` also differed, so I cannot isolate the effect of unfreezing the token table.

## What counts as success

I ask two questions about the same reply. Each calls for a different sentence. On two-sentence replies, a rule that always copies the first sentence answers exactly half the questions correctly. It never answers both correctly. My primary measure is the fraction of pairs for which the model returns both requested sentences exactly, each in response to its own question.

I use 48 scenarios in three groups of 16. The first two groups have two-sentence replies. In the first, each sentence has a distinct cue. In the second, the cues are similar or the facts differ only slightly. The third group adds a distractor sentence and requires paraphrase or inference. This comparison cannot isolate the effect of reply length.

Within each scenario, I cross two assignments of facts to sentence frames with two sentence orders. I keep the questions fixed. When I exchange the facts between frames, each question still targets the same frame, so the correct answer must change. When I reverse the sentence order, including any distractor, the correct answer must stay the same. I present each of the 192 distinct replies in four instruction formats and ask both questions independently in each format. That gives 768 pairs and 1,536 prompts.

### Credit for a single response

I score each of the 1,536 responses at three levels. All require greedy generation to stop within 64 decisions. I trim only outer whitespace. For literal credit, the output must copy a contiguous span of 6–18 whole words from the reply, preserving spelling, spacing, case and punctuation. Even the wrong sentence qualifies. For fact credit, the span must also lie wholly within the requested sentence and contain the assigned fact verbatim. It may omit the cue. Exact credit requires the complete requested sentence.

### Joint success

For each criterion, I divide the number of pairs in which both responses pass by 768. For `main`, 524 pairs passed the literal test and 162 passed the exact test. For `unpinned-rep1`, 539 pairs passed the literal test and 264 passed the exact test. Accepting shorter spans containing the assigned fact recovered no additional pairs: all 878 responses that earned fact credit were already exact.

I then ask whether the unpinned checkpoint passes the exact test twice. Holding scenario, format and assignment fixed, I count 96 successes across both orders in 384 tests. Holding scenario, format and order fixed, I count 98 successes across both assignments in 384 tests. Each success requires four exact responses. Finally, I hold only scenario and format fixed. In 30 of 192 scenario–format combinations, all eight responses across the four displays were exact.

## What the controls can solve

I compared `unpinned-rep1` with three deterministic rules. I split each reply into sentences at periods, kept the punctuation and marked each rule’s selection as a stopped response. All three rules therefore pass the strict copying test on all 1,536 prompts by construction. The model passes on 1,233. This gives the rules an advantage: they only have to select a sentence, while the model also has to reproduce it and stop.

### The ceiling for a fixed position

Always taking the first sentence yields 680 exact answers (44.3%). Taking the last yields the same count. Neither rule solves a pair in any group or format. The two questions about each reply require different sentences, so a rule that repeats its choice can get at most one answer right per pair. Even if it always avoids the distractor, its ceiling is 50% on individual questions and zero on pairs.

I can tighten that bound for a rule that chooses a position using only the sentence count. Either position earns 512 correct answers across the two-sentence replies. In three-sentence replies the targets occupy the first, middle and last positions 168, 176 and 168 times respectively. Choosing the middle raises the best possible total to 688 (44.8%). The model gets 878 answers right (57.2%) and solves 264 of 768 pairs (34.4%).

### What shared words reveal

I lowercased the complete request, including the instruction, and each sentence, then extracted runs of ASCII letters. I counted distinct words shared with the request and chose the earliest sentence with the highest count. This rule gets 1,096 answers right (71.4%) and solves 412 pairs (53.6%). A change in shared words alone can therefore produce the switch in answers that the paired test requires.

The two methods rank the two-sentence groups differently. Of 256 pairs per group, word overlap solves 238 in the near group (similar cues or minimally different facts) and 174 in the direct group (distinct cues). The model solves 125 near and 139 direct pairs. The near group thus accounts for 113 of the 148 pairs in the net gap. Neither method solves a pair in the extra group. There I cannot separate the effect of adding a third sentence from that of requiring paraphrase or inference.

Word overlap leads in every format. Of 192 pairs per format, it solves 106 in plain and 106 in before, compared with 68 each for the model. It solves 100 each in after and record, where the model solves 62 and 66, respectively. Across the three reworded formats, that gives 306 of 576 pairs for word overlap and 196 for the model.

## How single answers hide paired errors

The unpinned checkpoint answered 878 of 1,536 questions correctly. For 350 of those correct answers, it missed the other question about the same passage. Those answers account for the entire gap between 57.16% accuracy on individual questions and 34.38% accuracy on pairs.

I recovered the distribution of errors from two counts. Let E count exact answers and B count pairs with both answers exact. Each solved pair contributes two to E. The remaining E − 2B correct answers each belong to a different pair with exactly one success. That leaves 768 − E + B pairs with neither answer correct. A pair with one success earns half credit under individual scoring and zero under paired scoring.

In order of **two, one and zero** correct answers, I found 0, 33 and 735 pairs for `base` and 37, 95 and 636 for `plain-control`. The counts were 174, 406 and 188 for `tight-kl` and 162, 393 and 213 for its continuation, `main`. Only `unpinned-rep1` (264, 350 and 154) had most of its correct answers in fully solved pairs: 528 of 878.

### How often did the model repeat a target sentence?

The unpinned checkpoint gave identical replies on 294 pairs. I asked how often it repeated a sentence that answered one of the two questions. Each such repetition yields one correct answer and one selection of the opposite question’s target.

For two-sentence passages I could recover the count exactly. Every literal copy was a complete target sentence. Of 381 pairs with two literal copies, 264 were fully correct. Each of the remaining 117 pairs required at least one opposite selection. I counted exactly 117 opposite selections across all 512 pairs in this group. So in each of those 117 pairs, the model gave the same target sentence twice.

For three-sentence passages, I could bound the count. The model gave identical replies on 174 pairs. All replies stopped, so identical replies on the same passage either both qualified as literal copies or neither did. I counted 348 copies, including 158 pairs with two copies apiece. That leaves 256 − 348 + 158 = 66 pairs with no copies. At least 108 pairs therefore repeated a literal copy. The model copied the distractor exactly 131 times, enough for at most 65 repetitions. That leaves at least 43 repeated targets. The 107 opposite selections set the upper bound.

Across both groups, repeating a target accounted for 160 to 224 of the 350 pairs with one correct answer. On the other 126 to 190 pairs, the model changed its reply and still missed one question.

## When the ranking reverses

On three-sentence replies, `unpinned-rep1` copied a valid span for both questions more often than `tight-kl` did: 158 pairs against 140. When I required the exact sentence each question asked for, the ranking reversed. The `tight-kl` checkpoint got 13 pairs right. The unpinned checkpoint got none. Its 110 exact answers across 512 prompts fell on 110 different pairs.

I scored 256 pairs per stratum, requiring the model to stop after each answer. Direct replies contained two sentences with distinct cues. Near replies also contained two sentences, with similar cues or facts that differed only slightly. In the extra stratum I added a third sentence and asked questions that called for recognizing a paraphrase or drawing an inference. I cannot separate the effects of those changes.

The unpinned checkpoint led on both direct and near, with 139 and 125 correct pairs. The two pinned checkpoints trained on varied instructions came within one pair of each other on direct (109 for `tight-kl`, 110 for `main`) and extra (13 and 12). Near accounted for their entire 12-pair gap overall: 52 against 40. The plain control scored 28, 8 and 1 on direct, near and extra respectively. The baseline, `base`, scored zero throughout.

### How much weight would change the winner?

I varied the share w assigned to extra from the panel’s one third to 100%, splitting the remaining weight equally between direct and near. For counts D, N and E, the weighted success rate is [(1 − w)(D + N)/2 + wE] / 256.

Across the two shorter strata `unpinned-rep1` averaged 132 successes against 80.5 for `tight-kl`. On extra it trailed by 13. The two scores meet when 51.5(1 − w) = 13w, or w = 103/129 (79.84%). Above that share `tight-kl` leads all five checkpoints. At 80%, the scores are 10.35% against 10.31%. If `tight-kl` had missed one more extra pair, the unpinned checkpoint would still lead.

The unpinned checkpoint falls behind `main` as w passes 82.61%, then behind the plain control as w passes 99.13%. At 100% it ties `base` for last, and even the winner gets only 13 of 256 pairs right (5.08%). I held the mix of 16 scenarios within each stratum fixed. This calculation cannot tell me how often such requests occur or how stable the ranking would be on new scenarios.

## What if I shuffled the answers?

On three-sentence replies, `main` solved 12 of 256 pairs and `unpinned-rep1` solved none. Yet for each checkpoint, keeping answers with their original questions rather than assigning them at random was worth just 1.5 additional correct answers in expectation across 512 prompts. I computed this diagnostic after seeing the results.

I held the passage, instruction format and two generated answers fixed. With equal probability I either kept the answers in place or exchanged them. This preserves every choice of what to copy, including how often the model copied a distractor. Let E count exact answers and O count answers that reproduced the other question’s target. Keeping the answers in place scores E. Exchanging them scores O. Random assignment therefore scores (E + O) / 2 on average. The observed advantage in number of answers is

**A = E − (E + O) / 2 = (E − O) / 2.**

For `main`, I counted 123 exact answers and 120 opposite answers. The 12 fully correct pairs contributed 24 exact answers and no opposite answers. Across the remaining pairs, the imbalance ran the other way: 99 exact against 120 opposite. For `unpinned-rep1`, the counts were 110 against 107. Both gained 0.29 percentage points over random assignment, compared with 13.18 and 30.57 points, respectively, on two-sentence replies with similar cues or facts.

### Where the accuracy gap arose

In each of these groups, `main` copied a valid span on 347 of 512 prompts. Yet exact answers fell from 241 to 123. I can account for the 118-answer gap in two parts. The three-sentence group had 104 distractor copies, leaving 243 rather than 347 copies of either target. This reduced the random-assignment expectation by 52 answers. The remaining 66 came from a smaller advantage over that expectation, down from 67.5 to 1.5.

This is an accounting identity across different sets of replies. The three-sentence questions also required paraphrase or inference. A small net advantage can reflect offsetting successes and errors; it does not establish that the model ignored the question.

## Holding meaning and changing presentation

I asked how often a correct pair of answers survived a change in presentation. Each display came with two questions that required different sentences. I counted a pass only when the model copied the requested sentence exactly and stopped for each question. Changing the question tested whether the model switched targets. I kept both questions fixed across interventions to test whether it could sustain that performance.

### Which successes survived rewording?

I presented the same 192 displays in four formats. The unpinned checkpoint passed 68 with the plain cue, 68 with instructions before the question, 62 with instructions after it and 66 with a structured request. The instructions differed in wording as well as placement, so I cannot attribute the six-display spread to placement alone.

When I matched displays across formats, 51 of the 68 plain successes (75%) survived all three rewrites. The largest net decline was six, yet 17 displays failed under at least one rewrite. The plain-only control passed 37 of 192 displays with the plain cue and none of the 576 reworded pairs.

### Reversing order and exchanging facts

I reversed the sentence order while holding the facts fixed. Separately, I held order fixed and exchanged the facts between the two target sentences. This second intervention changed the correct sentence for each question. I scored each version against its own target.

The unpinned checkpoint passed both orders in 96 of 384 comparisons. It passed exactly one order in 72 and failed both in 216. Exchanging the facts gave a similar split: 98 of 384 passed both assignments, 68 passed one and 218 failed both. These counts show how often the outcome changed without identifying a preferred order or assignment.

I measured robustness as the fraction of the 264 successful pairs whose counterpart also passed. Each comparison with two passes contributed twice to the numerator. Reversing order preserved 192 successes (72.7%); exchanging facts preserved 196 (74.2%). Simple agreement in pass status would also credit double failures. The `base` checkpoint illustrates the problem: it agreed with itself in every comparison because it never passed.

I then required eight exact answers per scenario and format: two questions in both orders under both assignments. Across 48 scenarios and four formats, `unpinned-rep1` passed 30 of 192 sets, `tight-kl` 16, its cooled successor `main` 12, `plain-control` four and `base` zero. Each complete set contributed four successful pairs. Only 120 of the unpinned checkpoint’s 264 successes (45.5%) survived every combination of order and assignment at a fixed instruction.

## Recognition and generation diverge

After midtraining, the model matched 127 of 128 supplied summaries to the right answers. Supervised fine-tuning took that score to 128. Over the same step, successful quotations fell from 81 to 68 under the original instruction and from 75 to zero when I reworded it. Recognition had room to improve by just one match while copying could still change substantially.

For recognition, I held the question and a teacher’s summary fixed. I ranked the true answer and the three alternatives closest to it in token length by the mean log probability per token the model assigned to the summary. I split credit for ties at the top.

For copying, I gave the model only the instruction, question and answer. I counted any exact excerpt of 6–18 consecutive words followed by a stop, even if the excerpt was irrelevant. I used the same 128 held-out answers for both instructions. After preference training, `base` still matched all 128 supplied summaries. It copied successfully 66 times under the original instruction and never under the rewording.

The original instruction alone would put `unpinned-rep1` and `main` level at 26 successes each. For `unpinned-rep1`, 25 of those 26 answers also yielded a valid excerpt after rewording, and four more passed only under rewording. For `main`, the corresponding counts were 20 and two. The seven-case gap under rewording splits into five more passes under both instructions and two more under rewording alone.

### Grounding a new summary

I tested whether generated summaries tracked changes in object, negation, restriction or speaker across 64 fictional pairs. Both summaries in a pair had to pass lexical checks, which can reject valid paraphrases. With ordinary labels, `unpinned-rep1` passed four pairs and `base` five. With changed labels, they passed 27 and seven. At least 23 of those 27 pairs for `unpinned-rep1` therefore failed with ordinary labels. None of the 27 tested a change of speaker.

On 96 separate interviews, I asked the two AI teachers who supplied training supervision to judge summaries in both presentation orders. Only 19 `base` summaries earned all four approvals for preserving the main point, scope and qualifications without unsupported claims. I cannot tell which recognition successes would have passed this review.

### Recognition and paired quotation across releases

I compared recognition out of 128 with exact, stopped quotations for both questions on each of 768 blind pairs. Three releases were nondominated: no other release improved one score without lowering the other. They were `plain-control` (128, 37), `tight-kl` (126, 174) and `unpinned-rep1` (118, 264). `plain-control` matched `base` on recognition and gained 37 pairs. `tight-kl` exceeded `main` by one match and 12 pairs. These five checkpoints leave open whether another model could improve both scores.

## What the uncertainty interval covers

The unpinned checkpoint solved 102 more question pairs than the checkpoint I selected on development data. Yet it solved at least one pair in two fewer scenarios. The distinction matters for how I measure uncertainty: each scenario offers 16 opportunities to succeed.

Before blind testing, I specified the primary contrast as the development-selected checkpoint’s paired exact accuracy minus the baseline’s. A pair passes when both answers reproduce their requested sentences exactly and stop. Four instruction formats, two fact assignments and two sentence orders give every scenario equal weight. I can therefore compute the pooled difference by averaging the 48 within-scenario differences.

### What varies across resamples

Treating all 768 pairs as independent would count repeated tests of the same material as fresh evidence. For each of 10,000 bootstrap samples, I drew 16 scenarios with replacement from each of the three groups. I kept all 16 pairs and both checkpoints’ results together whenever I drew a scenario. I sorted the resulting mean differences and used ranks 250 and 9,750 as the limits of the 95% percentile interval.

For the development-selected checkpoint, I estimated a gain of 21.09 percentage points over baseline (95% interval 14.06 to 28.39). For the unpinned checkpoint, the gain was 34.38 points (25.78 to 42.97). These intervals describe sensitivity to which handwritten scenarios recur, holding the group mix, instructions and trained weights fixed. They leave uncertainty across training runs and transfer to real interviews unmeasured.

### How widely the gain spread

Against baseline, the selected checkpoint gained on 26 scenarios, lost on none and tied on 22. The unpinned checkpoint had 24 gains, no losses and 24 ties. The baseline solved zero pairs, so a decline was impossible on this panel. Among scenarios with any gain, the unpinned checkpoint averaged 11 successful pairs (264/24) and the selected checkpoint averaged 6.23 (162/26).

My prespecified two-sided exact sign test drops ties and gives one vote to each remaining scenario, whether the gain was one pair or 16. For the selected checkpoint, all 26 signs were positive. Assuming independent signs and equal odds of gain and loss, the probability of 26 gains or 26 losses is p = 2/2²⁶ ≈ 2.98 × 10⁻⁸. Given the baseline floor, that probability depends entirely on how many scenarios yielded any success.

I treat the head-to-head comparison as post hoc. The unpinned checkpoint exceeded the development limit on language drift, and I made no adjustment for multiple comparisons. A bootstrap interval for its 13.28-point lead would require resampling the two checkpoints together. Their separate intervals against baseline omit the information about which scenarios they solved in common.

## How much repeats across runs

I tested two runs with token embeddings fixed at their `base` values. On 1,024 development pairs presented in two formats, `main` solved 560 of 2,048 trials and the second run solved 552. Only `main` qualified for selection. The second checkpoint exceeded both limits on changes in predictions relative to `base`: language KL reached 0.328 against a ceiling of 0.15, and plain summary KL reached 0.732 against 0.30.

I budgeted 2,500 updates for each second stage. For `main`, I continued from the first stage’s selected checkpoint at update 10,000. Before blind testing, I chose the most accurate eligible checkpoint on development data, at update 1,500. For the repeat, I used an independent synthetic training split, continued from the final first-stage checkpoint, raised the peak learning rate and weakened the penalties for moving away from `base`. I tested the final checkpoint at update 2,500. I cannot separate the effects of those changes on eligibility.

### Where the gains repeated

On the same 768 blind pairs, the pinned runs solved 162 and 146. The runs with trainable embeddings solved 264 and 245. I used the same final-stage settings for both unpinned runs and tested each at 6,000 updates. Both exceeded the language KL limit. I released the first as `unpinned-rep1`. I kept the weights from both second runs unpublished.

The ranking held in both two-sentence groups: even the lower unpinned score exceeded the higher pinned score, 134 to 110 with distinct cues and 109 to 62 with similar cues or facts. Of the 256 pairs combining a third sentence with paraphrase or inference, the unpinned runs solved 0 and 2, while the pinned runs solved 12 and 0. The two-sentence advantage repeated across training runs on one panel. Different starting checkpoints and training budgets prevent me from attributing it to embedding updates alone.

### How closely the control matches

I trained `plain-control` and `tight-kl` for one pass over the same 288,000 fictional pairs, budgeting 12,000 updates each. Varying the training instruction coincided with a gain of 4.2 percentage points on plain requests (37 to 45 of 192) and 22.4 points on reworded requests (0 to 129 of 576). The larger gain on changed wording supports a role for instruction variety in transfer. I used different seeds and selected updates 12,000 and 10,000 respectively. With only one plain control, I cannot estimate how consistently that contrast would repeat.

## Representing the weights

I use FP32 as the reference and count the bits needed to reconstruct a matrix, including any shared scales. These rates apply to complete blocks. They exclude file headers, alignment padding and parameters stored in other formats. The precision of the stored weights does not specify the precision of arithmetic during inference.

FP32 assigns each weight one sign bit, eight exponent bits and 23 fraction bits. FP16 uses one, five and ten, respectively. Rounding to FP16 halves storage from 32 to 16 bits per weight and reduces both precision and exponent range. Neither format needs a shared scale.

### Block quantization

I derive the following rates from the [GGML block definitions](https://github.com/ggml-org/ggml/blob/4b326040f9303c302abf1ab9703261be2286b167/src/ggml-common.h#L194-L368). The nominal bit widths exclude scales, which are themselves rounded.

**Q4_0** packs 32 codes into 16 bytes and adds a two-byte FP16 scale. That gives 18 × 8 / 32 = 4.5 bits per weight. The [reference encoder](https://github.com/ggml-org/ggml/blob/4b326040f9303c302abf1ab9703261be2286b167/src/ggml-quants.c#L110-L142) divides the signed weight of greatest magnitude by −8. Decoding subtracts eight from each code and multiplies by the stored scale. The levels run from −8 through 7 before scaling, so the two endpoints differ in magnitude.

**Q6_K** packs 256 six-bit codes into 192 bytes. Each group of 16 weights has a signed one-byte scale. All 16 groups share a two-byte FP16 multiplier. The [decoder](https://github.com/ggml-org/ggml/blob/4b326040f9303c302abf1ab9703261be2286b167/src/ggml-quants.c#L1879-L1979) subtracts 32 from each code and multiplies the result (−32 through 31) by both factors. The cost is (192 + 16 + 2) × 8 / 256 = 6.5625 bits per weight.

**Q8_0** stores 32 signed bytes and one FP16 scale, or 34 × 8 / 32 = 8.5 bits per weight. The [reference encoder](https://github.com/ggml-org/ggml/blob/4b326040f9303c302abf1ab9703261be2286b167/src/ggml-quants.c#L273-L296) divides the largest absolute weight by 127 and rounds the normalized weights to integers. It uses −127 through 127, leaving −128 unused.

### Scaled floating point

I stored [FP8 E4M3FN](https://onnx.ai/onnx/technical/float8.html#e4m3fn-and-e5m2) matrices in SafeTensors, separately from GGUF. One sign bit, four exponent bits and three fraction bits give unevenly spaced values, with no infinities and a [maximum finite magnitude of 448](https://arxiv.org/abs/2209.05433). For each nonzero tensor, I divided its maximum absolute weight by 448 to obtain its scale. An all-zero tensor can use a unit scale. I divided weights by the scale before rounding and multiplied by it on decoding. With one FP32 scale per tensor of N weights, the cost is 8 + 32 / N bits per weight.

## A separate test of compressed weights

I exported each of the five public checkpoints six ways. For the FP32 GGUF I verified the tokenizer and all 97,573,632 parameters against the original SafeTensors file. For the five smaller variants I converted the 49 matrices, including the shared embedding, directly from FP32. I kept the remaining 73 vectors in FP32. Every file loads into the same FP32 decoder. The size comparison concerns transport and disk space. It offers no reduction in the memory occupied by the restored weights.

### A new public test

I used a second set of 24 fictional passages, drafted and checked with AI assistance after the original study. Eight juxtapose different topics, eight contain closely matched cues and eight use paraphrase. Each has two sentences and two questions. I tested both sentence orders, with the same quotation instruction each time. That yields 48 displayed pairs or 96 prompts per file. I publish these examples with the runner. They contain no interview material and do not reproduce the sealed evaluation.

For each question, I scored both candidate sentences. I supplied each candidate’s correct prefix one token at a time in a single causal forward pass. I excluded the four non-output marker IDs and included the stop decision. I counted an exact token sequence if the highest-scoring allowed token matched at every position, including the stop. By induction, that is the greedy path under identical arithmetic. This criterion can reject alternative tokenizations of the same string. It is stricter than the original trimmed-text test.

I also asked which of the two supplied continuations had lower mean negative log probability per token, including the stop. Ties count as failures. This ranking task gives the model both answer choices. It can succeed even when free generation would fail. For `main` in FP32, ranking solved 15 of 48 pairs, while exact reproduction solved 11. For `base`, ranking identified 48 individual answers but solved zero pairs.

### How I measured drift

For each checkpoint I compared the most likely next token with its own FP32 reference at the 1,342 requested-answer positions. I used the target prefix even after an error. This isolates the next decision from compounding mistakes. Differences at multiple positions in one answer are dependent. The same 24 passages recur across all 30 files.

I measured relative weight error as the Euclidean norm of the difference divided by the norm of all original weights. For timing I used PyTorch 2.12.0 on an Apple M5 Pro CPU with four threads and a batch of one. I timed the forward pass to the last logits of one fixed 52-token prompt, excluding loading and tokenization. I ran three warm-ups and kept all eleven subsequent times. The accuracy batches used eight candidate sequences. I ran formats in a fixed order on a shared machine, so I treat latency as a check on the execution path, not a speed ranking.

## When smaller files change an answer

For `main`, I saw no changed top choices at the 1,342 target positions after FP16 or Q8_0 conversion. The two reconstructions were numerically different: their relative weight errors were 0.0174% and 0.4555%. Of the five Q8_0 files, only `main` preserved every measured choice. Across all five, eight decisions changed. None changed whether a requested sequence passed. A token can change from one wrong choice to another, or change after a prefix the model would never generate.

The smaller Q6_K file changed fewer choices than FP8 on four checkpoints and tied it on the fifth. Across those checkpoints I counted 20 changed choices for Q6_K and 31 for FP8. The nominal number of bits misses two differences: Q6_K shares scales locally instead of across a whole matrix, and its integer levels are evenly spaced within each group. I did not vary these properties independently.

### The same score can hide different failures

On `tight-kl`, FP32 and Q4_0 each reproduced 47 of 96 target sequences. Two successes disappeared and two appeared. The number of solved pairs increased from nine to ten. For `main`, Q4_0 gained seven answers and lost one; its pair count rose from 11 to 13. On the unpinned checkpoint, Q4_0 solved one more displayed pair yet succeeded in both orders on one fewer passage.

I would not select a new precision on that basis. The panel is small, open and reused. A change at the first differing token can move a complete sentence across the pass threshold even when mean loss worsens. On `main`, for example, mean target loss increased from 0.2450 to 0.2568 nats per token at Q4_0. I average per-sequence means, giving each question equal weight.

### Storage and compute

For `main`, Q4_0 reduced the GGUF from 391.46 to 56.24 decimal megabytes, an 85.6% reduction. It still restored a full set of FP32 weights before the first forward pass. Pooling the 55 timing observations per format across the five checkpoints, the medians ranged from 22.73 to 24.96 milliseconds. This experiment does not test low-bit matrix multiplication, continuous generation speed or peak memory use.

## Portability of the decoder

I packaged the `main` checkpoint of `reasoning_extraction` in [a single GGUF file](https://huggingface.co/MercuriusDream/reasoning-extraction-gguf) without quantizing it. The file preserves all 122 tensors in single precision and stores the tokenizer under `reasoning-extraction.tokenizer_json`. The `general.architecture` field identifies the decoder as `reasoning-extraction`. The file contains no implementation of that decoder. My [Python runner](https://huggingface.co/MercuriusDream/reasoning-extraction-gguf/blob/main/run.py) reads either GGUF or SafeTensors and uses the same PyTorch decoder for both.

The distinction matters at the residual connections. In my [reference implementation](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/461e507af09b125753ac0db0867bc19de65f8cae/native_model.py), I group twelve layers into four blocks of three. At each mixing site, I use a learned query to score the token embedding, the sums of sublayer outputs from each completed block and, when available, the partial sum of the current block. I apply RMS normalization to each source before scoring it at each token position. A softmax across these sources weights the original, unnormalized vectors. I use eleven such mixtures before attention, twelve before the feed-forward networks and one at readout. Even at readout, the relative contributions of the embedding and four completed blocks can differ from token to token.

[LM Studio](https://lmstudio.ai/docs/app#run-llamacpp-gguf-or-mlx-models) uses llama.cpp for GGUF inference. I checked upstream llama.cpp revision [6790357d4f99](https://github.com/ggml-org/llama.cpp/blob/6790357d4f99d81e3ead72b4e7f64e33467d6066/src/llama-arch.cpp#L9) and found no registration for the original `foundation005` identifier. Renaming the metadata does not add a decoder. The [loader rejects unknown architectures](https://github.com/ggml-org/llama.cpp/blob/6790357d4f99d81e3ead72b4e7f64e33467d6066/src/llama-model.cpp#L436-L443). Even if I adapted the metadata and tensors to load as Llama, its [graph would use residual additions](https://github.com/ggml-org/llama.cpp/blob/6790357d4f99d81e3ead72b4e7f64e33467d6066/src/models/llama.cpp#L166-L204), not these learned mixtures. That revision implements [residual attention for Kimi K3](https://github.com/ggml-org/llama.cpp/blob/6790357d4f99d81e3ead72b4e7f64e33467d6066/src/models/kimi-k3.cpp#L191-L233), but support for one operation does not establish compatibility with the whole decoder. A [llama.cpp port](https://github.com/ggml-org/llama.cpp/blob/6790357d4f99d81e3ead72b4e7f64e33467d6066/docs/development/HOWTO-add-model.md) would need to register the architecture, map the tensors and tokenizer, and implement the corresponding computation graph.

I tried the original FP32 GGUF with llama.cpp build 11669 (`620d2225c`), which rejected the unknown architecture. I also imported temporary links for the FP32 and Q4_0 files into LM Studio 0.4.26+4 on Apple silicon with the llama.cpp 2.86.1 runtime selected. Neither was listed as a loadable model. The CLI reported that it could not find a matching model. That second result concerns discovery, not the cause of the failure.

I tested a different path: a local [Model Context Protocol tool](https://lmstudio.ai/docs/app/mcp) that calls the Python decoder over standard input and output. I exercised the tool with the Python MCP client, not the LM Studio chat interface. A host model may change the question or paraphrase the returned text. For measurement I run the decoder directly.

On Apple silicon, LM Studio also offers an MLX runtime. Separately, the [MLX-LM Python loader](https://github.com/ml-explore/mlx-lm/blob/ba37bdb78c9990b248a22a3b9994eb30722ace08/mlx_lm/utils.py#L429-L445) can import a custom module named in `model_file` if I set `trust_remote_code=True`. I could implement the decoder in MLX through that interface. This would neither make the PyTorch implementation directly executable in MLX nor establish that LM Studio could load the port.

## How to report a replication

I distinguish an audit of the published counts from a rerun on the restricted test cases. From the [aggregate evaluation](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/a779fd254c76885e374852915760b19157df1f23/evaluation.json), I can sum successes across formats, check the totals against the difficulty groups and recompute differences in rates. I cannot reconstruct the prompts from their digest, check individual scoring decisions or reproduce the bootstrap interval from marginal counts alone.

### Rerunning the comparison

Before opening the test panel, I would record the model revisions, weight and tokenizer hashes, evaluator version, precision and hardware. I would compare the [development-selected checkpoint](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/a779fd254c76885e374852915760b19157df1f23/README.md) (`main`) with `base` and label `unpinned-rep1` exploratory. With authorized access, I would verify the protocol and prompt hashes. For each reply and instruction format, I would ask two questions targeting different sentences, decoding each independently and greedily. A pair passes only if both answers stop within 64 decisions each and match their targets exactly after trimming outer whitespace.

I would report the published benchmarks alongside the rerun: 717 exact answers in 1,536 prompts for `main`, but only 162 successful pairs in 768, against 0 in 768 for `base`. I would report the paired accuracy difference in percentage points with a 95% percentile interval from 10,000 paired bootstrap draws (seed 912005, nearest-rank limits). I would resample 16 scenarios with replacement within each difficulty group, keeping results for both checkpoints and all repetitions together. I would report accuracy by format and count successes across both sentence orders at fixed assignment, then across both fact assignments at fixed order (384 tests each).

### A follow-up on lexical overlap

For new fictional replies, I would write two equivalent versions of each question. One would share more distinct words with the target sentence, the other with a distractor. I would have independent readers verify the intended answers before testing. I would compare the change in paired accuracy for `main` with that for the word-overlap rule.

## Limits and implications

I applied a simple acceptance rule to the unpinned checkpoint: keep a pair if both responses stop after copying 6–18 consecutive words verbatim from the passage. Of the 539 pairs I would keep, 275 (51.0%) contained at least one quotation from the wrong sentence. I counted a pair once even if both quotations missed their targets.

I defined the right sentence in advance. That choice could penalize a shorter, sufficient answer. Allowing shorter excerpts within the same word limits that retained the assigned fact verbatim and stayed inside the requested sentence recovered no additional pairs. Whether readers need the whole sentence remains open. I would give independent readers the question and excerpt, hide the model and scoring key, and ask them to write the answer or mark the evidence insufficient. I would then show the full passage and record which answers they revise or qualify.

### What would explain the failures?

On three-sentence passages, the model returned the requested sentence for 110 of 512 questions. Yet none of the 158 pairs that passed the copying check contained both requested sentences. These passages also required paraphrase or inference, so I cannot attribute the failures to the extra sentence alone.

I would independently vary the presence of an irrelevant sentence and the wording of each question, keeping its meaning fixed. I would rotate the extra sentence through all positions. A drop when I append it after both original sentences would show that moving the target cannot fully explain the errors. If replacing shared words with synonyms hurts selection even in the original two-sentence passages, that would support reliance on verbal overlap.

### Checking a citation

I tested 48 handwritten fictional scenarios with fixed prompts and greedy decoding. Repeating them across formats gives me no estimate of error rates in interviews. For each citation, I would locate the exact words, read the surrounding passage for qualifications, and state which part of the claim the quotation supports. If the passage supports a narrower claim, I would narrow the claim before citing it.

I would use invented passages for the proposed tests and keep identifying details out of prompts. I gave the `base` checkpoint the full question and the first eight tokens of the answer, then counted consecutive matches with the withheld text. That check leaves disclosure by the unpinned checkpoint unmeasured.

## Data and code availability

I used AI assistance to draft and check the analysis, code and public probes. This is an independent working paper, not an Anthropic publication. The [evaluation record](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/main/evaluation.json) and [protocol](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/main/protocol.json) support the comparisons. I publish [aggregate counts](https://extraction.mercuriusdream.com/comparisons.json), [precision measurements](https://extraction.mercuriusdream.com/precision.json), [code and open probes](https://huggingface.co/MercuriusDream/reasoning-extraction-gguf) and the [bibliography](https://extraction.mercuriusdream.com/references.bib). The sealed prompts and individual responses are withheld. The open probes and measurements support a separate, reproducible precision check.
