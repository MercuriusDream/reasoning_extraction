# Who went into which split

I set aside 96 interviews for a blind review in Foundation-005. Twenty-four of the questions turned up in that run’s language training set, too, paired with different answers.

## Where I drew the line

I kept each conversation together so the model couldn’t train on one reply and take a test on the next.

Anthropic’s public release of Your thoughts on AI contains 187,098 interviews in 82 languages. I drew from English interviews without content warnings, paired each interviewer turn with the reply immediately following it and screened for contact information and sensitive terms. My filters narrowed an already self-selected group.

I used a hash, a calculation that always puts the same interview in the same numbered bucket. Of 100 buckets, I assigned 80 to training, 10 to validation and 10 to testing. Training shaped the model, validation helped me choose which version to keep and testing measured how it did. I filled separate quotas within each split, so the final proportions look quite different.

## Two draws covered the first four runs

For Foundation-001 I excluded 1,028 interviews already used for pilot and teacher work. Each interview needed at least one qualifying exchange: a question of 40 to 240 characters with a question mark, a reply of 90 to 340 characters and the letters `ai` anywhere in the combined text, even inside a longer word, ignoring case.

The first draw totaled 7,712 interviews. I list counts in training, validation and test order throughout.

- Language modeling, where the model practices predicting the next piece of text: 7,200 / 128 / 128.
- Summary writing: 96 / 16 / 16. Two AI teachers wrote a summary apiece, giving me 192 training summaries from 96 interviews.
- Feedback: 80 / 24 / 24. The teachers judged their competing summaries and agreed on a winner in 49 / 13 / 14 cases.

Foundation-002 used the same draw. In 002 and 003 I reused the original language validation and test samples for development comparisons. Each covered 4,096 tokens, the units of text the model predicts. For 003 I added 8,192 language training interviews and 128 fresh test interviews. I scored 68,209 tokens of participant replies on that new test.

In 003 I also drew 1,280 interviews for new teacher summaries. I split the writing examples 1,024 / 64 / 64 and the feedback cases 96 / 16 / 16. Two judges compared each teacher’s summary with my model’s. One disagreement left 95 / 16 / 16 preferences. I also reused the original summary examples.

The 003 practice exercises drew on 10,240 / 1,024 / 1,024 interviews. Those 12,288 interviews yielded 49,150 prompts. Foundation-004 reused that pool and its splits. Altogether 003 added 21,888 interviews. Along with the first draw and the earlier 1,028 exclusions, that accounts for all 30,628 interviews I set aside before 005.

## Five pools in Foundation-005

I reserved the task interviews first. They needed a question of 32 to 184 characters with a question mark and an English reply of 18 to 60 words and 119 to 286 characters. I favored replies with qualifications. For language modeling I dropped the original qualifying exchange requirement but kept basic length and content screens.

- Language: 32,768 / 0 / 256. I reused the original validation and test samples alongside the fresh test. The new training interviews supplied 471,076 question–answer pairs.
- Writing: 4,096 / 128 / 128. Each teacher assignment called for a summary and a supporting excerpt.
- Feedback: 384 / 32 / 32. I kept these interviews out of supervised writing practice.
- Blind review: 0 / 0 / 96. Two judges saw each comparison in both orders, giving 384 ratings. The 005 preference model earned all four approvals on 19 interviews and fell short on 77.
- Reward experiments: 4,096 / 256 / 512. Two models practiced different copying tasks on this same roster. I count it once.

The writing and feedback pools together account for all 4,800 teacher assignments. Of 4,096 writing assignments for training, 4,071 summaries passed screening and 4,045 excerpts matched the source. Those groups overlap on 4,034 interviews.

Of the 448 feedback comparisons, the two AI teachers acting as judges agreed on a winner in 331 / 26 / 27 cases. The remaining 64 yielded a tie or disagreement. Only the 331 training decisions went into preference training.

## What I can add up

The five pools give me 41,344 training, 416 validation and 1,024 test interviews, or 42,784 new interviews in 005. Across the three draws I count 72,384 distinct interviews: 68,272 allocated to training, 1,688 to validation and 2,424 to testing. I can’t tell how many distinct people they represent.

No single model trained on all those pools. I started 005 from the 003 language model, before the later 003 and 004 exercises.

I reused one pair per 005 language training interview for copying and selection exercises. I also mixed in replay: predicting tokens again from passages already used in language training. The full 005 schedule replayed 1,568,256 token targets. I chose an earlier version during summary training, so the preference model inherited 1,294,848 of those targets.

All 9,760 task answers in 005 were distinct even when I ignored case and differences in spacing. I excluded those answers from the language pool. The questions could repeat.

The 3,800 fresh language test pairs had no exact matches in current or earlier training data. After the same cleanup, 13 pairs matched. Looking at replies alone raised that count to 190. All were eight words or shorter. I scored participant text again without them. With or without those replies, the 005 preference model beat the 003 language model by the same margin to three decimal places: 0.225 nats per token. A nat measures how surprising the text was to the model. Lower scores mean better predictions.

*Records: data.md · Original interview counts; STUDENT.md · Foundation-001 · EPYC; curriculum.py · SIZES; CONTINUATION.md · What the verifiable rewards taught; RULES.md · Training and verification; FOUNDATION-005.md · Sampling and separation; research.md · Training history.*
