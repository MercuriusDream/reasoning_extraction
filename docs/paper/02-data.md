# From interviews to evaluation

Claude users chose whether to take part in Anthropic’s *Your thoughts on AI* and whether to share their interviews publicly. Anthropic reports 490,074 interviews. I used [the first public release](https://institute.anthropic.com/your-thoughts-on-ai/download/), which covers 187,098 interviews in 82 languages, or 38.2% of the study total. Either choice could affect which subjects appear in the public record. I count interviews because I cannot determine how many distinct people took part.

## Counting the English interviews

I drew from the 93,372 interviews labeled English. I excluded interviews with content warnings and screened adjacent questions and replies for length, contact details and sensitive terms. I assigned whole interviews to training, validation or testing, then filled separate quotas within each split.

I numbered the checkpoints of `reasoning_extraction` Foundation-001 through Foundation-005. The runs for 001 and 002 shared 7,712 interviews. The run for 003 added 21,888, and the run for 004 reused practice material from 003. For 005 I excluded those 29,600 interviews plus 1,028 from earlier pilot and teacher work, for a total of 30,628.

For 005 I allocated 42,784 new interviews: 41,344 for training, 416 for validation and 1,024 for testing. I reserved task interviews first, favoring replies that qualified a claim. Writing, feedback and reward experiments accounted for 8,576 training interviews. The remaining 32,768 supplied 471,076 question–answer pairs for language modeling. An interview with several eligible exchanges could therefore contribute repeatedly to training.

Counting shared interviews once gives 72,384 across all five runs. This total includes held-out interviews and material for separate experiments. It would overstate the training sample for any one checkpoint.

## Holding the reply fixed

In the blind summary review for 005, 24 of 96 questions also appeared in language training, each with a different reply. To isolate whether a model changes its selection when the question changes, I needed the reverse comparison.

I wrote 48 fictional scenarios. Two ways of assigning facts and two sentence orders gave me 192 distinct replies. For each reply I asked two questions separately, each requiring a different sentence. A model that copies the same sentence twice must fail at least once, even if it reproduces every word perfectly.

I repeated each comparison in four prompt formats, yielding 768 paired tests. Each scenario thus contributes 16 times, regardless of how often a comparable situation arises in conversation. I can measure the error under these conditions. Estimating its prevalence in volunteer interviews would require knowing how often those interviews present comparable choices and how the model handles them in the original wording.

<!-- Audit: foundation/01-release.md participation, consent, study total; corpus.json release.{interviews,languages,source}, languages.top.en, original.interviews, foundation_005_language.{interviews,question_answer_pairs}; 187098/490074≈38.2%. docs/model/data.md selection and split quotas; foundation/05-training-data.md shared draws: 7712+8192+128+1280+12288=29600; +1028 pilot/teacher exclusions=30628. FOUNDATION-005.md Sampling and separation: task training 4096+384+4096=8576; +32768=41344; validation 128+32+256=416; test 256+128+32+96+512=1024; total 42784; +29600=72384 counting shared rosters once. Blind summary questions 24/96 recur with distinct replies. blind.py _build; protocol.json scenarios, unique_displays, formats, pairs, prompts, primary, limits: 48×2 assignments×2 orders=192 replies; ×4 formats=768 pairs; ×2 distinct targets=1536 prompts. Equal scenario weight by design; no population weights. -->
