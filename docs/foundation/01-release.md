# How I counted the interviews

I counted nearly four times as many public interviews in English as in Spanish, the next most common language. Together, the 81 other languages outnumbered English by 354 conversations.

## What went into the count

Anthropic reports 490,074 interviews in its study, *Your thoughts on AI*. I worked from version 1 of the public release, which Anthropic published under the Creative Commons Attribution 4.0 license. That gave me 187,098 interviews to count, or 38.2% of the study total.

The public interviews came from Claude users who chose to participate and agreed to share their conversations. I don’t know how closely the mix of languages in this group matches the full study.

One line in the release holds a whole conversation. I counted each conversation once, whether the participant gave short replies or spent several turns developing an idea. Counting replies instead would give more weight to interviews with more back and forth. Counting words would give more weight to long replies.

My checks ran one line at a time. I required a language label, contributions from both speakers and turn numbers in increasing order. Each turn needed a speaker label and some text. Checking for duplicate interview keys can catch a repeated record, but it can’t tell me how many distinct people took part.

## What the language and country labels tell me

I counted the language field once per interview. English accounted for 93,372 of 187,098 interviews, or 49.9%. The other 93,726 included 23,744 in Spanish, 12,765 in Portuguese, 11,787 in Japanese and 11,561 in French. Beyond the ten most frequent language codes, the remaining 72 together accounted for 9,490 interviews.

I could do that arithmetic without reading a word of the conversations. If someone switched languages halfway through an answer, I’d still count the interview once under the language on the record. The tally can’t tell me how often people switched.

The country field had 154 distinct nonempty codes. Seven interviews had a blank where the country would go. I kept those seven in the language counts and left them in a separate missing group for country. That leaves 187,091 interviews with a recorded country.

I counted 12,883 interviews with Japan as the country and 11,787 with Japanese as the language. So at least 1,096 interviews with Japan’s country code carried another language label. To get the exact number, I’d need to count the two fields together.

The English tally shows why I left those seven blanks alone. Only 32,003 interviews in the entire release carried the US country code. Even if I put all 32,003 and all seven blanks in the English column, at least 61,362 English interviews would still have another country code.

## Who said what

A turn is one speaker’s contribution to the conversation. The release calls Anthropic Interviewer the `assistant` and the participant the `user`. I read those labels on every turn rather than assuming the speakers took odd and even turns. When I wanted to know what someone said about AI, only participant turns counted as evidence. The interviewer helped me work out what the person was answering.

A follow-up can add a reply without adding a new answer. I grouped the participant’s replies to a main question and its follow-ups until the next main question or the close of the interview. The guide covers nine question areas, and my grouping allows for skipped questions. Multiplying 187,098 by nine would assume every conversation covered every area.

Anthropic’s topic tags don’t say which turns support a tag. I kept the turn positions with each answer so I could trace individual claims, which I call frames, back to the participant’s words. One answer can contain several frames. However many claims I find, the conversation still counts once in the language tally.

## Where longer interviews got more weight

For my first model experiments I chose English interviews. That one decision left out 93,726 conversations, just over half the public release. I excluded interviews with content warnings and those already used in pilot work or to prepare training examples. I also screened exchanges for length, contact information and sensitive terms.

My first draw came to 7,712 distinct interviews, about 8.3% of the English total. That included interviews for summaries, feedback and testing. I allocated 7,200 to training the model to predict the next piece of text, called a token.

For that exercise I paired each interviewer turn with the participant reply immediately following it. A follow-up could now supply another pair. In a later experiment, Foundation-005, I drew 32,768 more English interviews for language training. They supplied 471,076 pairs.

The Foundation-005 language test drew on 3,800 pairs from 256 fresh interviews. Of the 311,296 tokens I scored, 156,131 came from the interviewer, 143,773 from participants and 11,392 from markers separating the parts of the exchange. A single score over all that text would give the interviewer more weight than the people answering.

Even counting participant replies alone, I got two quite different measures of repetition. After I ignored capitalization and standardized spacing, 190 of the 3,800 replies matched replies in training or earlier material. That’s 5%. All 190 were eight words or shorter. Leaving them out of the score removed just 610 of the 143,773 participant tokens, or 0.42%.

*Records: README.md · Purpose, Input data, Extraction units, Scope and limitations; source.py · validate, check, segment; corpus.json · release, languages, countries; data.md · Source and selection, Original interview counts; FOUNDATION-005.md · Sampling and separation, Language modeling and answer matching.*
