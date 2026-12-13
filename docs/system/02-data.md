# Who the data represents

Claude users chose whether to participate and whether to share their interviews publicly. Of 187,098 interviews in Anthropic’s Your thoughts on AI public release v1 (CC BY 4.0), I sampled only from the 93,372 tagged English. These counts cannot establish how many people hold a view.

## Who qualified

I excluded interviews with content warnings and screened adjacent questions and answers for contact details and sensitive terms. Screening cannot guarantee anonymity.

For 001 and 002, I excluded 1,028 prior pilot and teacher interviews. I required one pair within length limits with a question mark in the question and `ai` anywhere in either turn, ignoring case. For 005, I dropped this requirement for language training and reserved task interviews first, favoring answers that qualified a claim.

## What the counts include

I kept each interview in one split. Distinct interviews may share a participant. The 7,712 interviews shared by 001 and 002 span training, validation and testing. I reused original language validation and test samples for development in 002 and 003 and for comparison in 005.

For 003, I added 8,192 interviews for language training and 128 for fresh language tests. For 004, I reused the 003 practice splits with rule-generated labels.

For 005, I allocated 42,784 new interviews: 41,344 for training, 416 for validation and 1,024 for testing. Language training drew 471,076 pairs from 32,768 interviews. Ignoring case and spacing, 190 of 3,800 new language test answers matched training or earlier material.

## Who supplied the labels

For 005, I sent screened excerpts to two AI teachers on Ollama Cloud. Of 4,096 training assignments, 4,071 summaries passed format checks and 4,045 excerpts matched the source answer. Summaries can still misstate claims. Exact excerpts can omit qualifications.

I excluded feedback interviews from supervised training. Of 384 training comparisons, 331 yielded preferences. Each records which summary both teachers favored. I discarded ties and disagreements.

*Records: Anthropic, About this study; corpus.json; docs/model/data.md; RULES.md, Training and verification; FOUNDATION-005.md, Design and data.*
