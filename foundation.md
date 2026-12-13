# Your Thoughts in AI: Foundation

mercuriusdream · 13 December 2026

I started by looking for a better way to search interviews. I ended up training a language model, reasoning_extraction. Foundation-001 through Foundation-005 are its numbered checkpoints. Here’s how I trained them and which weights I carried forward.

[Read online](https://extraction.mercuriusdream.com/deep-dive/#foundation) · [PDF](https://extraction.mercuriusdream.com/foundation.pdf) · [Stage histories](https://extraction.mercuriusdream.com/stages.json) · [Dataset](https://huggingface.co/datasets/MercuriusDream/foundation-measurements) · [Weights](https://huggingface.co/MercuriusDream/reasoning_extraction)

## Contents

- [01 · How I counted the interviews](https://extraction.mercuriusdream.com/deep-dive/#foundation-01)
- [02 · A search result is not an answer](https://extraction.mercuriusdream.com/deep-dive/#foundation-02)
- [03 · A pilot for the extractor](https://extraction.mercuriusdream.com/deep-dive/#foundation-03)
- [04 · Two ways to find a reply](https://extraction.mercuriusdream.com/deep-dive/#foundation-04)
- [05 · Who went into which split](https://extraction.mercuriusdream.com/deep-dive/#foundation-05)
- [06 · Inside a 97.6 million parameter model](https://extraction.mercuriusdream.com/deep-dive/#foundation-06)
- [07 · What changed on each update](https://extraction.mercuriusdream.com/deep-dive/#foundation-07)
- [08 · 001 · The CPU pilot](https://extraction.mercuriusdream.com/deep-dive/#foundation-08)
- [09 · 002 · Starting again on the GPU](https://extraction.mercuriusdream.com/deep-dive/#foundation-09)
- [10 · 003 · Recognition without good writing](https://extraction.mercuriusdream.com/deep-dive/#foundation-10)
- [11 · 003 · A smaller decision](https://extraction.mercuriusdream.com/deep-dive/#foundation-11)
- [12 · 004 · The verbs mattered](https://extraction.mercuriusdream.com/deep-dive/#foundation-12)
- [13 · 005 · Returning to language training](https://extraction.mercuriusdream.com/deep-dive/#foundation-13)
- [14 · 005 · What happened after preferences](https://extraction.mercuriusdream.com/deep-dive/#foundation-14)
- [15 · From base to the five releases](https://extraction.mercuriusdream.com/deep-dive/#foundation-15)

## 01 · How I counted the interviews

I counted nearly four times as many public interviews in English as in Spanish, the next most common language. Together, the 81 other languages outnumbered English by 354 conversations.

### What went into the count

Anthropic reports 490,074 interviews in its study, *Your thoughts on AI*. I worked from version 1 of the public release, which Anthropic published under the Creative Commons Attribution 4.0 license. That gave me 187,098 interviews to count, or 38.2% of the study total.

The public interviews came from Claude users who chose to participate and agreed to share their conversations. I don’t know how closely the mix of languages in this group matches the full study.

One line in the release holds a whole conversation. I counted each conversation once, whether the participant gave short replies or spent several turns developing an idea. Counting replies instead would give more weight to interviews with more back and forth. Counting words would give more weight to long replies.

My checks ran one line at a time. I required a language label, contributions from both speakers and turn numbers in increasing order. Each turn needed a speaker label and some text. Checking for duplicate interview keys can catch a repeated record, but it can’t tell me how many distinct people took part.

### What the language and country labels tell me

I counted the language field once per interview. English accounted for 93,372 of 187,098 interviews, or 49.9%. The other 93,726 included 23,744 in Spanish, 12,765 in Portuguese, 11,787 in Japanese and 11,561 in French. Beyond the ten most frequent language codes, the remaining 72 together accounted for 9,490 interviews.

I could do that arithmetic without reading a word of the conversations. If someone switched languages halfway through an answer, I’d still count the interview once under the language on the record. The tally can’t tell me how often people switched.

The country field had 154 distinct nonempty codes. Seven interviews had a blank where the country would go. I kept those seven in the language counts and left them in a separate missing group for country. That leaves 187,091 interviews with a recorded country.

I counted 12,883 interviews with Japan as the country and 11,787 with Japanese as the language. So at least 1,096 interviews with Japan’s country code carried another language label. To get the exact number, I’d need to count the two fields together.

The English tally shows why I left those seven blanks alone. Only 32,003 interviews in the entire release carried the US country code. Even if I put all 32,003 and all seven blanks in the English column, at least 61,362 English interviews would still have another country code.

### Who said what

A turn is one speaker’s contribution to the conversation. The release calls Anthropic Interviewer the `assistant` and the participant the `user`. I read those labels on every turn rather than assuming the speakers took odd and even turns. When I wanted to know what someone said about AI, only participant turns counted as evidence. The interviewer helped me work out what the person was answering.

A follow-up can add a reply without adding a new answer. I grouped the participant’s replies to a main question and its follow-ups until the next main question or the close of the interview. The guide covers nine question areas, and my grouping allows for skipped questions. Multiplying 187,098 by nine would assume every conversation covered every area.

Anthropic’s topic tags don’t say which turns support a tag. I kept the turn positions with each answer so I could trace individual claims, which I call frames, back to the participant’s words. One answer can contain several frames. However many claims I find, the conversation still counts once in the language tally.

### Where longer interviews got more weight

For my first model experiments I chose English interviews. That one decision left out 93,726 conversations, just over half the public release. I excluded interviews with content warnings and those already used in pilot work or to prepare training examples. I also screened exchanges for length, contact information and sensitive terms.

My first draw came to 7,712 distinct interviews, about 8.3% of the English total. That included interviews for summaries, feedback and testing. I allocated 7,200 to training the model to predict the next piece of text, called a token.

For that exercise I paired each interviewer turn with the participant reply immediately following it. A follow-up could now supply another pair. For run 005, I drew 32,768 more English interviews for language training. They supplied 471,076 pairs.

I tested the Foundation-005 language checkpoint on 3,800 pairs from 256 fresh interviews. Of the 311,296 tokens I scored, 156,131 came from the interviewer, 143,773 from participants and 11,392 from markers separating the parts of the exchange. A single score over all that text would give the interviewer more weight than the people answering.

Even counting participant replies alone, I got two quite different measures of repetition. After I ignored capitalization and standardized spacing, 190 of the 3,800 replies matched replies in training or earlier material. That’s 5%. All 190 were eight words or shorter. Leaving them out of the score removed just 610 of the 143,773 participant tokens, or 0.42%.

*Records: README.md · Purpose, Input data, Extraction units, Scope and limitations; source.py · validate, check, segment; corpus.json · release, languages, countries; data.md · Source and selection, Original interview counts; FOUNDATION-005.md · Sampling and separation, Language modeling and answer matching.*

## 02 · A search result is not an answer

A search for what people want AI to do can turn up the losing side of a comparison. If I count both sides as endorsements, I’ve turned one preference into two requests.

### Where an answer ends

My passage search splits long replies in Anthropic’s public interviews every 480 tokens, the small pieces of text a model reads. It combines two rankings: one based on similarity in meaning and one based on matching words. The word search joins terms with `OR`. Adding a word that expresses refusal gives it another term to match. It doesn’t require the refusal and the action to appear together, let alone establish how they’re related.

To interpret a request, I first need to know which parts of the conversation belong together. A qualification can come several turns later, in response to a follow-up. Anthropic’s released tags name question areas but carry no turn numbers, so I can’t use them to locate that reply.

I use nine main question areas, including separate questions about what people want AI to change and what they want preserved. I give the boundary model the interviewer’s turns. It proposes pairs: a question number and the turn number where that question starts. Both numbers must increase. The code allows skipped questions and checks the recorded speaker rather than assuming the speakers alternate.

An answer collects every participant turn between two starts. The last answer runs to a closing interviewer turn, if marked, or the end of the conversation. Empty answers fail validation. The audit lists unassigned participant turns. I send the frame model only the grouped participant turns, leaving out interviewer wording and released tags.

### What a frame keeps together

I call each distinct claim, wish or concern in an answer a frame. A single answer can describe an experience, express fear about its consequences and ask for a change. I give each its own heading: `did`, `fear` and `want`. The other three are `keep` for preservation, `avoid` for non-use or unease and `expect` for prediction.

Inside a frame I use Python-like notation to bind an actor to a verb, its objects and details such as who benefits or what instrument the actor uses. Python’s parser turns the notation into a tree of expressions and statements. My code walks that tree, accepting only specified forms. It never runs the script.

The original proposal allowed several independent statements under one heading. During extraction the parser requires one top-level statement per cited block. That statement can still branch. An `if` can contain a `while`, so an action can depend on a prerequisite and apply only for as long as a state lasts. A `for` can specify a set of cases. Each action statement at the end of a branch gets its own row, carrying the enclosing conditions in order and sharing the block’s evidence.

### How I would count a request

The passage search doesn’t query these rows. If I wanted to count preferences in them, I’d start with `want` rows and look for the actor and verb in the same action. Then I’d read the expression saved alongside the action list. A comparison puts both actions on that list. The preferred one is on the left of `>` or the right of `<`. The list alone also loses the distinction between alternatives joined by `or` and events ordered by `.then()`.

Where I find `not` matters. On an action it flips the `negated` flag. In an `if` test it stays in the test. An action in the `else` branch carries the original test and an `else` marker. Filtering out negated actions still leaves requests that apply only when a condition fails.

I store hedges (expressions of uncertainty), self-qualifications and markers of possibility or obligation with the whole answer. The extractor checks that each marked phrase occurs in the cited participant turn. I still have to decide which request a hedge modifies. Its presence alone tells me little about how strongly someone feels.

### What passed verification

A frame cites one or more whole participant turns within its answer. I record each turn’s start and end positions in the joined original text, so I can recover the evidence without copying it into every row. The parser checks that each numeric constant in the expression appears in the cited turns. It can’t establish what the number measures.

The verifier reconstructs the answer from the source, checks the offsets, parses the saved script again and compares the resulting rows with the stored frames and evidence links. I can run all of that without a model.

In a development pilot, three configurations grouped the participant turns into the same 36 answers across four interviews. After retries, 32 to 35 of those 36 answers passed structural checks per run. All 461 frames emitted across the runs had valid turn links.

Did those turns support the claims? Two AI reviewers per interview judged each frame without knowing which configuration produced it. They penalized errors such as reversing the sense of a statement or dropping a condition. Their average support ratings were 70.8% for the run with 190 frames, 74.4% for 162 and 68.3% for 109.

Of 215 propositions on the AI reviewers’ reconciled checklist, 36 sat inside a branch or loop. None of the three runs used a single explicit branch or loop. Some loops simply enumerated cases that separate statements could convey. A query for `if` blocks would have returned nothing. I’d still have to read the answers alongside the frames to find out which conditions survived.

*Records: README.md · Extraction units, Grammar; source.py · segment; extract.py · process, materialize, spans; symbolic.py · parse_script, statements, expression; search.py · passages, search; verify.py · verify_answer; PILOT.md · Results, Comparison design.*

## 03 · A pilot for the extractor

In one run, 35 of 36 answers passed my automated checks, the best result in the pilot. Yet AI reviewers credited that same run with recovering just 26.7% of the claims on their checklist, the worst result of the three.

### Four interviews, three runs

The public interview file for Anthropic’s *Your thoughts on AI* is roughly sorted by language. Rather than take the first four interviews, I used reservoir sampling, which gives every interview an equal chance of selection in one pass through the file. I drew two whole interviews in English, one in French and one in Japanese. I also used these four to debug the extractor, so the results describe what I could get working on familiar material.

I gave the system two jobs. First it had to find where each main question began, using only the interviewer’s side of the conversation. I counted the participant’s reply and any replies to follow-ups as one answer. For each answer, I then gave the model just those participant turns and asked for a set of frames. Each frame had to describe one claim in compact notation and point back to the turns offered as evidence.

I ran Qwen4 35B A3B in two different software setups and Inkling 2 Mini 26B in a third. All three runs and all three sets of AI annotations grouped the participant turns exactly the same way for all 36 answers. I couldn’t check those groupings against the published topic tags because the tags don’t say which turns belong together.

### What the clock counted

I ran one model at a time on an R9700 graphics card. I timed each run from when the server was ready until the extractor saved its last result. That left model loading and the subsequent review outside the timings.

With the vLLM server, Qwen processed four interviews at once in 24.6 seconds. Running Qwen through llama.cpp with Vulkan, one interview at a time, took 115.3 seconds. Inkling ran four at once on vLLM and took 453.8 seconds. The setups also differed in how they stored the models and generated text, so I couldn’t isolate the effect of running interviews in parallel.

Why did Inkling take so long? I divided the number of generated tokens, the small units of text a model works with, by the elapsed time including retries. The faster Qwen averaged 516.7 tokens per second. Inkling managed 230.0, ahead of Vulkan Qwen’s 153.7. But Inkling logged 104,369 generated tokens against Vulkan Qwen’s 17,725. The models also split text into tokens differently.

Inkling’s server counted internal processing against the same allowance as the final answer. My initial limit of 768 tokens for finding question boundaries yielded no final answers at all. The timed Inkling run allowed 6,144 tokens for that step and 8,192 per answer for extraction.

### Where the rejected answers went

My software checked each answer record as a whole. Could it read the output? Did the frames follow the grammar I’d specified? Did each citation point to a participant turn in that answer? When the model supplied evidence for a category or a linguistic feature, did the quoted words appear exactly in the source?

When a record failed, I gave the model the validation error and asked it to try again. The faster Qwen run went from 25 of 36 answers passing on the first try to 34 after retries. Vulkan Qwen went from 20 to 32, and Inkling from 26 to 35. That left two, four and one rejected answer records respectively. I saved those failures separately. The integrity check could pass with rejections as long as every record was accounted for.

All 461 accepted frames pointed to turns in the right answer. A model could still pass that check while reversing the meaning of a statement or crediting it to the wrong person.

### Reading in both directions

For a human check, I’d need someone to annotate whole interviews independently, including the answers the extractor missed. I had no human labels for this pilot. AI models did both the annotation and the judging.

Two AI readers independently annotated each interview. Across all four interviews, one set of annotations contained 218 frames and the other 208. A third reader for each interview helped reconcile the two sets into a checklist of 215 claims before seeing the extractor’s output. Two more AI reviewers per interview then saw the source, the checklist and the three runs under rotating aliases. They could credit a paraphrase or recognize one claim spread over several frames.

I averaged the two judgments in each direction. Starting from the output, what share of each run’s frames did the cited turns support? The faster Qwen scored 70.8% on 190 frames, Vulkan Qwen 74.4% on 162 and Inkling 68.3% on 109.

Starting from the checklist, what share of the 215 claims survived? Both Qwen runs reached 36.3% coverage and Inkling reached 26.7%. Every claim in a rejected answer counted as missing. The reviewers could share blind spots, so I can only put a number on what the extractor missed relative to their checklist.

One gap was especially hard to interpret. In the checklist, 36 of the 215 claims fell inside explicit conditions or loops. Across all three runs, I got zero such structures. A loop applies one statement repeatedly. The annotators sometimes used one to group a list of examples. Writing out each example separately could preserve the meaning perfectly well. Dropping a condition that limits when a claim holds could change it entirely. My counter gave me the same zero either way.

*Records: PILOT.md · Results, Comparison design, Serving measurements; RUNBOOK.md · Reproduce a bounded experiment, Interpretation and review; README.md · Validation rules; metrics.json · counts.*

## 04 · Two ways to find a reply

A passage that comes in 61st twice can beat the best match in my keyword index. The arithmetic rewards finding the same stretch of a reply by two different routes.

### What counts as a match

My search engine runs locally on Apple Silicon, separate from my interview model, `reasoning_extraction`. I can type words I expect someone to have used or describe an idea in my own words. The engine looks for both matching terms and similar meanings.

The public release contains 187,098 interviews across 82 language codes. If I indexed each conversation as a whole, I could get a match on the strength of a question the interviewer asked. Even a close match might tell me very little about the reply.

I indexed each nonempty participant reply on its own. I split long replies every 480 tokens, the units of text the model reads. To preserve the original wording, I cut the text at the character where the next token began. I saved each passage in a SQLite database with its turn number and starting character position within the reply.

The cuts leave no overlap. A qualification at the end of a sentence can land in the next passage, out of sight of both searches when they score the first one. And a short reply that depends on the question for its meaning can be hard to find at all. Keeping the interviewer out of the index costs me some context.

### Looking for an idea

I used EmbeddingGemma to turn each passage into a vector, a list of 768 numbers. The model gets a different prefix for a search query than it gets for a passage. The aim is to put a query close to passages that answer it, even when the wording differs. I measure closeness by how nearly the vectors point in the same direction.

I counted the passages from the size of the completed vector file. Each stored number takes two bytes, so each vector takes 1,536 bytes. Dividing the file size by that figure gave me 3,023,595 passages. That’s about 4.64 GB of vectors alone, before the text or the structure I use to search them.

To get a shortlist, I use just the first 256 numbers of each vector. USearch stores a compact version of these numbers, one byte apiece, in a graph that links nearby passages. A search follows links through that graph to find up to 200 likely neighbours. It’s an approximate search: a closer passage can escape the shortlist.

For each candidate I go back to the file, read all 768 numbers and calculate the similarity again using 32-bit arithmetic. I keep up to 100 passages. This second pass can correct the order of the shortlist. It can’t bring back a passage the graph left out.

I tested the second pass with three artificial passage vectors. Their first 256 numbers were identical. At the 501st position, the query and one passage had positive values. The other two passages had negative values. The full comparison broke the three-way tie and put the matching passage first.

### Looking for words

The other route asks which passages contain any of the terms I typed. I pick out runs of letters and numbers, quote each separately and join them with `OR`. If there are no terms, I skip this search.

SQLite’s full-text search engine, FTS5, ranks matches using a formula called BM25. A rare word generally carries more weight than a common one. The formula also considers passage length and how often the word appears within the passage. I keep up to 100 matches.

That gives a distinctive word a route into the final results even if the vector search missed it entirely. It also means typing several words in order doesn’t require them to appear together. Even quotation marks I type around a phrase disappear when the software picks out the individual terms.

There’s another limit across those 82 language codes. I use SQLite’s default Unicode rules for finding word boundaries. I don’t supply language-specific rules to separate words in continuous text or reduce related forms to a common stem. A word I can pick out by eye inside a longer run of text may never get its own entry in the keyword index.

### Where the lists meet

Both searches need the same set of passages, even when I’m still building the index. I save a snapshot of the graph after the first 64 interviews, roughly every 1,024 interviews after that and at the end. I limit keyword results to passages in the latest snapshot. A new reply can already be in SQLite and still be invisible to both searches.

I combine the two lists by position, a method called reciprocal rank fusion. Each appearance earns a passage `1 / (60 + rank)`, counting from first place. This saves me having to decide what score for matching words should equal a given angle between two vectors.

First place on the keyword list alone earns `1 / 61`. Place 61st on both lists and the sum is `2 / 121`, just a little higher. At 62nd on both lists it’s an exact tie. The agreement has to be about the very same passage. If the two searches find adjacent pieces of one long reply, each piece keeps its own score.

I return up to 20 passages. Several can come from one interview, even from one turn. If a passage ends in the middle of a thought, I use its starting character position to find it in the original reply and read across the cut.

*Records: 01-search.html · How I indexed participants’ replies; search.md · Local interview search (Apple Silicon); search.py · Encoder, build, search, rrf; test_search.py · FakeEncoder, test_resume_and_rerank.*

## 05 · Who went into which split

I set aside 96 interviews for a blind review in run 005. Twenty-four of the questions turned up in that run’s language training set, too, paired with different answers.

### Where I drew the line

I kept each conversation together so the model couldn’t train on one reply and take a test on the next.

Anthropic’s public release of Your thoughts on AI contains 187,098 interviews in 82 languages. I drew from English interviews without content warnings, paired each interviewer turn with the reply immediately following it and screened for contact information and sensitive terms. My filters narrowed an already self-selected group.

I used a hash, a calculation that always puts the same interview in the same numbered bucket. Of 100 buckets, I assigned 80 to training, 10 to validation and 10 to testing. Training shaped the model, validation helped me choose which version to keep and testing measured how it did. I filled separate quotas within each split, so the final proportions look quite different.

### Two draws covered the first four runs

For run 001 I excluded 1,028 interviews already used for pilot and teacher work. Each interview needed at least one qualifying exchange: a question of 40 to 240 characters with a question mark, a reply of 90 to 340 characters and the letters `ai` anywhere in the combined text, even inside a longer word, ignoring case.

The first draw totaled 7,712 interviews. I list counts in training, validation and test order throughout.

- Language modeling, where the model practices predicting the next piece of text: 7,200 / 128 / 128.
- Summary writing: 96 / 16 / 16. Two AI teachers wrote a summary apiece, giving me 192 training summaries from 96 interviews.
- Feedback: 80 / 24 / 24. The teachers judged their competing summaries and agreed on a winner in 49 / 13 / 14 cases.

I reused that draw in run 002. In 002 and 003 I reused the original language validation and test samples for development comparisons. Each covered 4,096 tokens, the units of text the model predicts. For 003 I added 8,192 language training interviews and 128 fresh test interviews. I scored 68,209 tokens of participant replies on that new test.

In 003 I also drew 1,280 interviews for new teacher summaries. I split the writing examples 1,024 / 64 / 64 and the feedback cases 96 / 16 / 16. Two judges compared each teacher’s summary with my model’s. One disagreement left 95 / 16 / 16 preferences. I also reused the original summary examples.

The 003 practice exercises drew on 10,240 / 1,024 / 1,024 interviews. Those 12,288 interviews yielded 49,150 prompts. Run 004 reused that pool and its splits. Altogether 003 added 21,888 interviews. Along with the first draw and the earlier 1,028 exclusions, that accounts for all 30,628 interviews I set aside before 005.

### Five pools in run 005

I reserved the task interviews first. They needed a question of 32 to 184 characters with a question mark and an English reply of 18 to 60 words and 119 to 286 characters. I favored replies with qualifications. For language modeling I dropped the original qualifying exchange requirement but kept basic length and content screens.

- Language: 32,768 / 0 / 256. I reused the original validation and test samples alongside the fresh test. The new training interviews supplied 471,076 question–answer pairs.
- Writing: 4,096 / 128 / 128. Each teacher assignment called for a summary and a supporting excerpt.
- Feedback: 384 / 32 / 32. I kept these interviews out of supervised writing practice.
- Blind review: 0 / 0 / 96. Two judges saw each comparison in both orders, giving 384 ratings. The 005 preference checkpoint earned all four approvals on 19 interviews and fell short on 77.
- Reward experiments: 4,096 / 256 / 512. Two models practiced different copying tasks on this same roster. I count it once.

The writing and feedback pools together account for all 4,800 teacher assignments. Of 4,096 writing assignments for training, 4,071 summaries passed screening and 4,045 excerpts matched the source. Those groups overlap on 4,034 interviews.

Of the 448 feedback comparisons, the two AI teachers acting as judges agreed on a winner in 331 / 26 / 27 cases. The remaining 64 yielded a tie or disagreement. Only the 331 training decisions went into preference training.

### What I can add up

The five pools give me 41,344 training, 416 validation and 1,024 test interviews, or 42,784 new interviews in 005. Across the three draws I count 72,384 distinct interviews: 68,272 allocated to training, 1,688 to validation and 2,424 to testing. I can’t tell how many distinct people they represent.

No checkpoint drew on all those pools. I started 005 from the 003 language checkpoint, before the later 003 and 004 exercises.

I reused one pair per 005 language training interview for copying and selection exercises. I also mixed in replay: predicting tokens again from passages already used in language training. The full 005 schedule replayed 1,568,256 token targets. I chose an earlier version during summary training, so the preference model inherited 1,294,848 of those targets.

All 9,760 task answers in 005 were distinct even when I ignored case and differences in spacing. I excluded those answers from the language pool. The questions could repeat.

The 3,800 fresh language test pairs had no exact matches in current or earlier training data. After the same cleanup, 13 pairs matched. Looking at replies alone raised that count to 190. All were eight words or shorter. I scored participant text again without them. With or without those replies, the 005 preference checkpoint beat the 003 language checkpoint by the same margin to three decimal places: 0.225 nats per token. A nat measures how surprising the text was to the model. Lower scores mean better predictions.

*Records: data.md · Original interview counts; STUDENT.md · Foundation-001 · EPYC; curriculum.py · SIZES; CONTINUATION.md · What the verifiable rewards taught; RULES.md · Training and verification; FOUNDATION-005.md · Sampling and separation; research.md · Training history.*

## 06 · Inside a 97.6 million parameter model

I set just 18,432 of the 97,573,632 learned parameters in `reasoning_extraction` to zero. On the same validation text, the decoder’s loss for predicting the next token more than doubled.

### What fits in 256 positions

I’ll follow one token through the decoder. I trained the tokenizer on pretraining questions and answers, excluding validation and test data. It uses byte-pair encoding: start with individual bytes, then repeatedly merge frequent adjacent pairs into single tokens. A common word can occupy one position while a less familiar spelling takes several. The resulting vocabulary has 16,384 entries, including five special tokens for padding, questions, answers, summaries and the end of a sequence.

The Foundation-002 and Foundation-005 checkpoints share a 256-token context window. My prompt and requested output have to fit together. A 200-token prompt, including markers, leaves room for 56 more tokens.

For pretraining, I shuffled pairs within each split and packed them end to end. From 257 consecutive tokens, I gave the decoder the first 256 as inputs and the last 256 as prediction targets. Sliding forward by 256 puts the last target of one window at the first input position of the next. That one-token overlap gives me 256 predictions per window without scoring a target twice.

### How a token reads its neighbors

A token enters as an index into a table. Its row, called an embedding, holds 768 learned numbers. That gives me the first `16,384 × 768 = 12,582,912` parameters. Each of the 12 layers takes in a vector of that width at every position and returns one just as wide.

Self-attention lets my token draw information from earlier tokens and itself. One matrix turns 768 numbers into 2,304 by stacking three transformations, called projections. They produce a query, a key and a value.

Each of 12 attention heads gets 64 numbers from each projection. In one head, the query at my position scores each visible key by taking their dot product, the sum of corresponding products, and dividing by eight, the square root of 64.

Before that comparison, the decoder rotates pairs of coordinates in the queries and keys by angles that depend on position. The relative rotation lets the score reflect how far apart two tokens are. The values travel without that rotation.

The decoder hides future positions so it can’t see the answer to its own prediction. Within a packed window, a new question can still draw on the preceding pair. The `END` marker signals a boundary, but only the window edge cuts off that earlier history.

A function called softmax converts the visible scores into weights that sum to one. Each head takes a weighted average of the values. An output projection combines the heads. Counting all four projections across 12 layers gives `12 × 4 × 768² = 28,311,552` parameters.

### Where most of the weights go

The larger part of each layer works on one position at a time. It expands 768 numbers into two sets of 2,048. One set acts as a gate: a smooth function called SiLU reshapes each gate number before it multiplies its partner in the other set. A final matrix brings the result back to 768. This arrangement, called SwiGLU, accounts for `12 × 3 × 768 × 2,048 = 56,623,104` parameters, exactly twice the count for attention projections.

I use RMSNorm before attention, before SwiGLU and before the final prediction. It divides each vector by `√(mean of squared entries + 0.000001)`, then applies a learned scale to each coordinate. That adds `25 × 768 = 19,200` parameters. All the projections omit bias terms, so there are no extra offsets to count.

### How the decoder looks back through its layers

An ordinary residual connection keeps a running sum, adding each operation’s contribution to what came before. Here I keep the embedding separate and sum six contributions at a time: attention and SwiGLU from three successive layers. After 12 layers I have four completed sums and the original embedding.

This gives attention a second job: choosing which depths to draw from at a single position. This is block attention over residuals. Each mixer uses one learned query for all tokens. It scores normalized copies of the available sources, including any unfinished sum. The sources vary by token, so the softmax weights can vary too. The mixer applies them to the original vectors.

The first attention operation has only the embedding to read. That leaves 11 attention inputs, 12 SwiGLU inputs and one final readout where a choice is possible. Each of those 24 mixers gets a query and a normalization scale, adding `24 × 2 × 768 = 36,864` parameters.

At readout I score the resulting normalized vector against every row of the embedding table. Sharing the input and output weights this way, called weight tying, saves a second 12,582,912-parameter table. The five counts now add up to 97,573,632.

### What broke when I equalized the weights

At the 002 language checkpoint I zeroed only the depth queries: `24 × 768 = 18,432` parameters. Every source now scored zero, forcing each mixer to average its sources equally. On the same 4,096 validation targets, next-token loss rose from 3.0374 to 7.2822. Loss here is the negative natural logarithm of the probability assigned to the actual next token, averaged over targets. The less likely the right token, the steeper the penalty.

That experiment tells me how much this checkpoint relied on its learned mixtures. To find out how well a decoder with ordinary residual sums could do, I’d have to train one that way.

*Records: architecture.md · Trainable parameters, Scoring sources; data.md · Packing and holdouts; tokens.py · encode_base; model.py · Student; config.json · max_position_embeddings; modeling_reasoning_extraction.py · ReasoningExtractionForCausalLM; verify.py · verify; STUDENT.md · Foundation-002 · R9700.*

## 07 · What changed on each update

On the thirteenth preference update, a single pair of summaries had the whole batch to itself. How far could one comparison move 97.6 million weights?

### What went into one step

I trained `reasoning_extraction` twice from random weights: run 001 on a CPU and run 002 on a GPU. I shuffled the examples before each pass. For each batch I cleared the old gradients, ran the model once and reduced its prediction errors to one number, the loss. Backpropagation calculated how sensitive that number was to each weight. The optimizer used those sensitivities, the gradients, to update the weights.

I cut the question and answer stream into windows of 257 tokens, the pieces of text the model reads. The first 256 were inputs, the last 256 their next-token targets. I advanced the window by 256, so the last target of one window became the first input of the next.

That gave me `8 × 256 = 2,048` predictions per CPU update and `16 × 256 = 4,096` per GPU update. Going from 160 to 640 steps brought the GPU run to eight times the CPU total: 2,621,440 targets against 327,680.

### Where I put the denominator

For each target I took the negative natural logarithm of the probability the student assigned to the correct token. A probability close to one costs almost nothing. Halving that probability adds the same penalty every time, about 0.693. I summed the penalties and divided by the number of scored tokens in the batch.

For supervised fine-tuning, or SFT, I kept that arithmetic and changed which tokens counted. The student could read the question and answer as context. I masked their prediction errors out of the loss, along with the padding that made the rows equally long. I scored every token of the target summary, including the end marker.

Each batch held 12 summaries. A longer summary contributed more terms to the average, since I divided once across the batch. Three passes through 192 summaries took 48 updates and supplied 14,766 scored tokens in each run.

For direct preference optimization, or DPO, I kept the response mask but summed the log probabilities within each summary. Before training I saved the SFT model’s scores as a fixed reference. For each pair I measured how much the gap between scores (preferred minus rejected) had changed since SFT.

I multiplied that change by 0.1 and applied a sigmoid, which maps numbers to values between zero and one. The negative log of the result was the pair’s loss. At the start, the change was zero and each pair cost `−ln(0.5)`, about 0.693.

I averaged over pairs. The 49 training pairs filled 12 batches of four and left one pair for step 13. I reshuffled and took three more batches of four. That’s 61 pair presentations in 16 steps. The lone pair’s loss went straight into backpropagation, with no division by four.

### How far the weights moved

For SFT and DPO I loaded the previous stage’s weights with the lowest loss on held-out validation examples. I reset momentum, the optimizer’s running memory of gradients, to zero. For every batch I measured the whole gradient’s length: the square root of the sum of its squared components. If it exceeded one, I scaled everything down together to length one. Then, for each parameter, I added its clipped gradient to 95% of its previous momentum.

The optimizer, MuonClip, handled matrices and vectors differently. For a matrix it normalized momentum, then used five Newton–Schulz iterations to push the rows or columns toward right angles to one another. The learning rate `r` sets the step size. I multiplied the weights by `1 − 0.1r` (weight decay), then subtracted the transformed direction scaled by `0.2r` times the square root of the larger matrix dimension. The input and output shared one matrix, so it got one update.

For vectors I divided momentum by its length, with a minimum divisor of `1e-12`, and skipped weight decay. I checked the 24 vectors that mix information from earlier layers. Each has 768 components, so a unit direction gives a step of length `0.2r × sqrt(768)`. All 5,376 measured moves in 001 matched within `2e-9` in absolute length. The vectors themselves could grow or shrink.

An attention head compares a token’s query with keys at the current and earlier positions to decide where to look. If its peak score exceeded 100, I’d shrink the head’s query and key weights after the update. The rule never fired. Scores peaked at 18 in 001 and 75 in 002.

### What one pair could change

I raised the learning rate linearly to 0.0012 over 16 language updates in 001 and 64 in 002. SFT reached 0.00015 in four updates and DPO reached 0.00002 on its first. After each peak I followed a cosine curve down to one tenth of the peak by the final step.

Both runs used BF16, a 16-bit floating-point format, for selected operations. I kept weights, running sums between layers, momentum and token loss calculations in 32 bits. The five matrix iterations ran in 32 bits on the CPU and BF16 on the GPU. In run 003 I switched preference scoring to 32 bits.

By preference step 13 the learning rate was down to 18.6% of its peak. That put the predicted step length for each mixing vector at `0.0000206`. Momentum still carried information from all twelve earlier batches.

Across the same 13 validation pairs, average loss fell from 0.6885 to 0.6879 on that step in 001. In 002 it got worse, rising from 0.6897 to 0.6908.

*Records: STUDENT.md · Foundation-001 · EPYC, Foundation-002 · R9700; objectives.py · batch; train.py · shuffled and schedule; optimizer.md · State and update order; operations.md · Runtime and precision; measurements.json · 001.dpo, 002.dpo.*

## 08 · 001 · The CPU pilot

At the Foundation-001 language checkpoint, `reasoning_extraction` predicted the interviewer’s words more easily than the participant’s. Its summaries before and after feedback repeated the same unsupported claim.

### Nine minutes of pretraining

An interactive chat session was using the R9700 graphics processor. I left it running and used an EPYC CPU for run 001. I started with 97.6 million parameters, the model’s adjustable numbers. From a random start the model had to predict the next token: a word, part of a word or a marker separating turns.

I packed questions and answers into a continuous stream. Each training step took eight windows from that stream, with 256 predictions per window. In 536.7 seconds I got through 160 steps, or 327,680 predictions. The training pool held 8,904,984 tokens. The run amounted to less than 4% of one pass through the pool.

Every 16 steps I checked the same 4,096 token positions set aside for validation. I measured cross-entropy, the average penalty for how little probability the model gave the token that actually came next. The penalty uses natural logarithms, so the unit is a nat. Lower is better.

This penalty, or loss, fell from 9.8496 nats per token at the start to 6.4177 by step 16. By step 80 it was 4.6220. It kept falling, reaching 3.9822 at step 160. I used the lowest measured validation loss to choose which saved version, or checkpoint, to test. In all three stages of 001, the last checkpoint won.

### Who was speaking?

On a separate, fixed test slice of 4,096 tokens, the model scored 4.4851 nats per token. That score includes the interviewer’s recurring phrases and the predictable markers between turns. How well could the model predict the answers themselves?

I widened the test to all 605 complete windows and grouped the 154,880 predictions by what came next:

- 71,985 participant tokens: 6.1232 nats per token.
- 77,375 interviewer tokens: 3.1031 nats per token.
- 5,520 separator tokens: 0.9338 nats per token.

Weighting those scores by token count gives about 4.43 nats per token across all 605 windows. The interviewer alone accounted for almost half the predictions, pulling the average well below the answer-only loss.

I also checked what the model had learned about combining information from earlier layers. At first it gave each layer group the same weight for every token. By the end of pretraining the mix varied from token to token. When I switched off that learned variation, loss on the fixed validation slice jumped from 3.9822 to 6.6502. This model had come to rely on the mixing. Finding out whether it beat simple addition would take a separately trained model.

### From predicting turns to writing summaries

For supervised fine-tuning, or SFT, I took 96 training interviews the model hadn’t seen in pretraining. Two teacher models each wrote a summary of the same answer from each interview. I gave the student the question, the answer and one teacher’s summary at a time. Only the summary and its end marker counted toward the loss.

I made three passes through 192 training summaries, 12 at a time. Across 48 updates the model made 14,766 scored predictions. On 32 validation summaries, loss fell from 6.6710 to 6.2693 in the first pass and reached 6.0565 by the end of the third. On 32 separate test summaries it was 6.3444.

That improvement tells me the model got better at anticipating the teachers’ wording when it could see the correct summary up to that point. When I ask it to write, every token it picks becomes part of the input for its next decision.

### The same answer after feedback

For 128 separate prompts, the teachers wrote competing summaries and judged each pair anonymously. Each judge was choosing between its own work and the other teacher’s. I dropped 27 pairs involving a tie and 25 with opposing votes. That left 76 agreed preferences: 49 for training, 13 for validation and 14 for testing.

I froze a copy of the supervised model as a reference. Then I ran 16 updates of direct preference optimization, or DPO. For each pair I measured whether the model had shifted the odds toward the judges’ choice relative to that frozen copy. A positive shift counted as a win, even if the model still gave the other summary higher odds.

Validation loss per pair eased from 0.6931 to 0.6871, with 10 wins out of 13. Test loss was 0.6939, with just 6 wins out of 14. When I repeated the scoring at higher numerical precision, validation wins fell to 8. Two test pairs switched sides, leaving the total at six. I saw no convincing preference gain on the test pairs.

I also tried the same prompt before and after preference training, always picking the most probable next token. Both checkpoints produced exactly the same repetitive answer, including the same unsupported claim. On the original 32 validation summaries, token loss edged up from 6.0565 to 6.0589.

### What I carried into 002

When the graphics processor was free, I started 002 with fresh random weights. I reused the interview splits, rules for dividing text into tokens, teacher summaries, preference pairs and evaluation windows. I kept the 48 supervised and 16 preference updates. Pretraining grew to 640 steps of 16 windows each, eight times the CPU run’s exposure.

On the same 71,985 participant tokens, loss fell from 6.1232 to 4.9773. That gave me a direct comparison on a familiar test. Hardware, batch size and training schedule all changed together, so I couldn’t isolate what each contributed.

*Records: STUDENT.md · Foundation-001 · EPYC, Foundation-002 · R9700, Data and Cloud boundary for 001 and 002; results.md · The same original test windows, Budgets changed together; measurements.json · 001.pretrain, 001.sft, 001.dpo.*

## 09 · 002 · Starting again on the GPU

With eight times as much practice, my new model predicted the same interview passages more accurately. The odd result came when I scored its summary preferences twice: I counted four wins both times, yet six of the fourteen results had flipped.

### What I carried over from the CPU

For run 002 I trained the same 97.6-million-parameter model from scratch on a Radeon AI PRO R9700. I kept the interviews from 001 and the tokenizer that breaks text into pieces called tokens. I’d saved both teacher models’ summaries and judgments, so I didn’t need to call them again.

I went from 160 updates with eight windows of text apiece on the CPU to 640 with sixteen apiece on the GPU. At 256 next-token predictions per window, that took me from 327,680 predictions to 2,621,440. Even the longer run covered only part of the 8,904,984-token training pool.

I spent the first 64 updates raising the learning rate, which controls the size of each change to the weights. The model also made a more gradual transition from adding up earlier layers’ contributions to taking a weighted average: 32 updates instead of 16. I kept the later stages at 48 updates on summaries and 16 on preferences.

The GPU finished the language training loop in 113.4 seconds, including periodic scoring and saves. The CPU had taken 536.7 seconds for its shorter run. Changing the hardware, batch size and schedule together meant I couldn’t isolate the GPU’s contribution.

### The answers were still harder than the questions

At each position I looked at the probability the model gave the token that actually came next. The lower that probability, the greater the surprise. I measured loss as the average surprise in units called nats. I used 4,096 validation tokens to choose a checkpoint, a saved set of weights. I tested it on another 4,096 tokens. I’d used both slices in 001, so these scores track progress on familiar ground.

Validation loss fell from 9.8496 to 3.0374, reaching its lowest recorded value at the last update. On the fixed test slice, loss fell from 4.4851 for 001 to 3.4282 for 002.

That average gives the model credit for predicting familiar interviewer phrasing and the markers between turns. To see how it handled the answers, I took every complete test window and separated the speakers. Across 71,985 participant tokens, loss fell from 6.1232 to 4.9773. Across 77,375 interviewer tokens, it fell from 3.1031 to 2.1500. The answers showed the larger improvement and remained by far the harder side of the exchange.

I tried one change to the trained model. Wherever it could mix the original input with outputs from earlier blocks of layers, I forced it to give each source equal weight. Validation loss jumped from 3.0374 to 7.2822. The model had come to rely on its learned mixture.

### Two summaries for each answer

For supervised fine-tuning, or SFT, I gave the model a question and answer and trained it to predict a teacher’s summary. For each of 96 training interviews I had one summary from DeepSeek and one from Kimi. I made three passes through the 192 summaries, twelve per update. The model could read the question and answer, but only the summary and its end marker counted toward the loss.

Loss on the 32 validation summaries went down at every recorded check, from 5.6837 before fine-tuning to 4.8403 at update 48. On the same 32 test summaries from 16 other interviews, 002 scored 5.2321 against 6.3444 for 001.

In that test the model sees the teacher’s words so far as it predicts the next token. When I let it write a summary on its own, it left out two important qualifications.

### Four wins, twice

For direct preference optimization, or DPO, I trained the model to favor one summary over another. The two teachers judged their own competing summaries for a separate set of 128 interviews. I dropped 27 pairs involving a tie and 25 where the judges disagreed. That left 49 pairs for training, 13 for validation and 14 for testing.

Before the first preference update, I saved the SFT model’s scores as a fixed reference. For each pair, I added up the log probabilities of the tokens in each summary and took the difference, chosen minus rejected. I then subtracted the reference difference and multiplied by 0.1. That’s the preference margin. A positive margin means the model moved toward the judges’ choice. It could still give the other summary a higher probability.

Every margin began at zero. That gives a preference loss of 0.6931 per pair, and moving toward the judges’ choice lowers it. Validation loss reached its minimum of 0.6887 at update 11 of 16. I kept that checkpoint. Its test loss was 0.6974, with positive margins on just 4 of 14 pairs, down from 6 of 14 in 001.

I reloaded all three selected checkpoints and reproduced their test scores. Then I repeated the preference scoring with 32-bit arithmetic (FP32) in place of the mix of 16-bit and 32-bit calculations. I got four wins again. Six margins had changed sign. The identical totals hid how much the individual results depended on precision.

For 003 I went back to SFT update 48. I could see a consistent improvement in predicting supplied summaries. The extra preference training gave me no dependable gain on held-out pairs. On the same writing check where SFT left out two qualifications, the DPO model repeated an unsupported claim.

*Records: STUDENT.md · Foundation-002 · R9700, Foundation-001 · EPYC, Data and Cloud boundary for 001 and 002; results.md · The same original test windows; measurements.json · 002.pretrain, 002.sft, 002.dpo; intro.md · How to read a fork.*

## 10 · 003 · Recognition without good writing

Given a summary and four possible answers, my model matched the summary to the right answer in 58 of 64 interviews. When I gave it the right answers and asked it to write the summaries, only one of the 64 passed both AI reviewers’ checks.

### Where I picked up from 002

I started run 003 from the Foundation-002 supervised checkpoint, trained to imitate summaries before preference training. I kept all 97.6 million parameters and the vocabulary of 16,384 tokens, the pieces of text the model predicts. I reset the optimizer’s momentum, its memory of past updates, at each stage.

After excluding earlier interviews and exact duplicates of previously staged question-answer pairs, I had 8,192 training interviews. Over 2,048 updates the model made 8,388,608 next-token predictions without reusing a training window of 256 targets.

I measured cross-entropy, the model’s average surprise at the actual next token. Using natural logarithms gives a unit called a nat. Lower is better. On the same 4,096 test tokens, language loss fell from 3.4282 in 002 to 3.0160 in 003. That comparison skips over the intervening summary training.

To isolate those 2,048 updates, I tested the model immediately before and after them on 128 fresh interviews. I counted only the participants’ words. Repeated interviewer phrasing and predictable separators make the overall average look good even when the model struggles with the answers. Across 68,209 answer tokens, surprise fell from 5.1864 to 4.4510 nats per token.

### The cost of learning to summarize

I then trained the model on 1,024 new summaries from three AI writers. After that I repeated the supervised fine-tuning (SFT) from 002, using the original 192 summaries of 96 answers. In both rounds the model could read the question and answer. Only its predictions for the summary and the stop signal counted toward the training loss.

At each stage I kept the checkpoint, or saved state, with the lowest loss on a separate validation set. For language training, that was the final update. On new summaries, validation loss reached its measured low of 4.0452 at update 76 and climbed to 4.1632 by update 192. On the original summaries I kept update 24 of 48.

On the same 68,209 answer tokens, the model’s loss rose to 4.9851 after the new summaries and 4.9916 after SFT. Most of the language gain was gone. On a separate set of 64 new test summaries, loss went the other way, falling from 4.8001 at the end of language training to 3.9499 after SFT.

### What the answer contributed

The model could have learned the writers’ style. How much did the answer matter? I held the question and summary fixed and scored the summary four times: once with the real answer and once with each of the three distinct alternatives closest to it in token count.

For each answer I averaged the log probabilities the model gave the summary tokens, including the stop signal. The highest average won. The starting model picked the real answer 35 times out of 64. After language training it managed 34. Training on the new summaries brought that to 55, and SFT to 58.

Across all 192 comparisons the real answer’s average advantage grew from 0.0631 nats per token at the start to 0.2514 after SFT. The model had become more sensitive to the answer. It still got to read the writer’s text up to each prediction. Writing from scratch, it would have to continue from its own words, mistakes and all.

### Taking the writer’s words away

I tried one more way to teach the model. For 128 separate feedback cases, I paired a summary sampled from the SFT model with the original writer’s version. The other two AI writers judged the anonymous candidates in opposite orders. Both preferred the writer’s version in 127 cases and they disagreed once. In 81 of the 127 pairs the preferred summary was longer. Style could have influenced the votes alongside content.

I trained on 95 agreed pairs and held out 16 each for validation and testing. Direct preference optimization, or DPO, rewards a shift toward the preferred text relative to a frozen copy of the SFT model. On 15 of 16 test pairs, the scores shifted in the desired direction. Both texts were already on the page.

I returned to the 64 interviews from the matching test and let the SFT and DPO models write by choosing the most probable next token at every step. Sixteen pairs came out identical. Two individual summaries reached the 64-token limit.

Eight GPT-6.3 Astra sessions reviewed the pairs, two per group of 16. Reviewers saw the candidates in opposite orders, without model identities or the writer’s summary. All judgments came from one model family. None influenced training or checkpoint selection.

A usable summary had to preserve the participant’s main point, including any conditions or uncertainty. Reviewers could overlook minor omissions. They had to reject summaries that invented important details, a mistake the models still made.

On 62 prompts both reviewers rejected both summaries. On one they found both usable and equivalent. On the last, only the DPO summary passed both reviews. That left me with one usable SFT summary and two usable DPO summaries.

Only two interviews yielded any usable summary. Even if both were among the 58 correct matches, that leaves at least 56 where the SFT model picked the right answer and both reviewers rejected both attempts to summarize it.

*Records: CONTINUATION.md · What changed, Compare checkpoints on fixed inputs, What the AI preferences did and didn't establish; results.md · Selecting the continuation, Recognition versus generation; data.md · What a preference win means; measurements.json · 003.mid; grounding.py · grounding; review.py · RUBRIC, aggregate.*

## 11 · 003 · A smaller decision

I could score 50% on my new test without reading a word of evidence. All I had to do was pick A every time, then say yes if someone proposed A and no if they proposed B.

### What I could check

Late in run 003, I gave the student a smaller job than writing an interview summary. I wanted a decision I could check exactly, down to what should happen if I changed one fact.

I built 49,150 practice prompts from 12,288 interviews, arranging the prompts in pairs. In the quotation exercise, I asked which of two speakers a quotation belonged to, then swapped the speaker assignments. In the rule exercise, I gave the student a hypothetical rule and a card of facts, then flipped one true-or-false fact. The options stayed in place, but the correct choice switched sides. That’s why always picking A gets exactly one question right in every pair.

The rules were fictional. I could specify exactly which action followed from the facts without making any assumptions about what a participant would have done. For both exercises, a checking program reconstructed the question from a separate record, worked out the unique answer and rejected cases where the stored answer disagreed. The student saw only the exercise.

### A choice and a verdict

I restricted the first response to A or B. Only after the student committed did I show it a proposed answer and ask for a verdict, Y or N. An earlier version showed the proposal up front. After 85 updates I’d exhausted the supply of training batches that gave the student useful feedback. I set that version aside without a test score.

A correct choice and a correct verdict together earned one point. Anything else earned zero. Once the student knows which option is right, judging a proposal takes just a comparison. I could check consistency that way, though the student could raise its score simply by learning how to express agreement.

This was reinforcement learning with verifiable rewards: the student tried answers, and the checking program supplied the training signal. For each prompt I sampled eight attempts from the current student. I compared each attempt’s reward with the average of the other seven. I repeated that calculation for the first choice alone and gave it half weight in training. A good choice could still count when the verdict went wrong.

### Two ways to choose

Both specialists started from the same parent, the student I’d trained on preferences between pairs of summaries. The direct specialist used the model’s scores for A and B as the next letter after the question and evidence.

I trained it for 1,280 updates and kept the version from step 1,024. On a separate validation set, that version had the lowest probability of getting either decision wrong, averaged over both proposals. Its joint test score was 50%.

For the other specialist I used the language model to rank two possible continuations. For quotations, I put the same quotation after each excerpt in turn and asked how likely the model found it there. For rules, I kept the rule and card fixed and scored each offered action as a continuation.

The model predicts one piece of text, or token, at a time. For each candidate I added up the logarithms of the probabilities it assigned to those tokens. Longer candidates have more terms in that sum, each of them zero or negative. To temper the length penalty I divided the sum by the square root of the token count. Those two scores took the place of the scores for A and B. The option label came after the text being scored.

The specialists trained on separate prompts (20,480 direct, 14,336 ranking) and different schedules. I couldn’t attribute a difference in their scores to ranking alone. To measure what the ranking specialist learned, I used the same ranking procedure on its parent.

### Where the points came from

I used the same 4,096 test prompts for both specialists, with wording held out of training. I took the most likely response at each step and scored each prompt with its assigned proposal. With ranking, joint accuracy rose from 33.8% before training to 73.6% afterward. First-choice accuracy rose from 68.0% to 73.6%.

On the 2,048 quotation prompts, the parent already picked the right speaker 86.2% of the time. Requiring a correct verdict as well cut that figure to 43.2%. After training, both figures were 96.1%. Most of the room for improvement had been in the verdict.

On the 2,048 rule prompts the joint score more than doubled, from 24.5% to 51.0%. Yet the student picked the right action just 51.0% of the time, barely up from 49.8%. When it chose correctly, the verdict now almost always followed. The choice itself was still close to chance.

### Change one fact

For a stricter test, I tried both possible proposals on both members of each pair. I counted a group as correct only if the student got all four encounters right. My always-A strategy fails every group. So did the direct specialist.

The ranking specialist passed 983 of 1,024 quotation groups. It passed just 107 of 1,024 rule groups. When I swapped the speakers, the student usually followed the quotation. When I changed the fact that determined the action, it failed the full test nearly nine times in ten.

I took the Foundation-003 ranking checkpoint into run 004 with a narrower question. How much difference would it make to keep the facts and rules fixed and change only how I named the actions?

*Records: CONTINUATION.md · What changed, What the verifiable rewards taught; rewards.md · Two ways to commit, How the verifier assigns credit; results.md · What ranking actually changed, The action-name experiment.*

## 12 · 004 · The verbs mattered

With X and Z in place of verbs, the Foundation-004 `bind` checkpoint solved all 1,024 pairs of rule questions from start to finish. When I put the verbs back, it solved 97.

### Where the answer went wrong

The Foundation-003 ranking checkpoint scored 96.1% on quotation attribution and 51.0% on conditional rules. Could it tell whether a condition held, yet stumble over matching the resulting action to one of two choices?

I reused the 2,048 rule cards from 003. In each pair, changing one fact changed the correct action. I split the task into five decisions.

The model checked two claims, each against its own fact. Its third decision was the gate: did both checks pass for AND, or at least one for OR? Fourth, it had to find the action specified by that outcome among the displayed options. Only then did it see a proposed answer and judge whether it was correct.

I took the model’s more likely answer at each step, letting mistakes carry forward. I tried each option as the proposal on every card. I counted a success only if the model got both the option and the verdict right.

The unchanged 003 checkpoint got both claims right on 21.4% of cards and the gate right on 50.0%. Option-and-verdict accuracy averaged 25.0% with either verbs or X/Z. I reproduced the 51.0% score separately under the old procedure: two decisions, one assigned proposal per card.

### What the parser did for the model

Even the original-verb version had help. I used a parser, a program that recognized four exact question forms. It matched claims to facts by property spelling, dropped a decoy and an incidental quotation, translated threshold wording into AND or OR, and put the branches of an “unless” rule in yes/no order.

For the fixed-name version I gave the parser one more job. It replaced the verb in option A with X and the verb in option B with Z throughout the rule and choices. The model still had to check the claims and select a branch. Once it got there, X always meant A and Z always meant B.

I started with a supervised drill on 1,024 cards. A verifier supplied 12 answers per card, covering the two claims, all four possible inputs to the gate, both gate outcomes at the action step and all four choice-and-proposal combinations. That let me train later decisions even when the model would have taken a wrong turn earlier.

After the drill, the model got both claims and the gate right on every test card. It still missed the action about half the time. Option-and-verdict accuracy was 49.9% with verbs and 50.0% with fixed names.

### Train each way, test both ways

I trained two copies of the drilled model, `logic` with verbs and `bind` with fixed names. Both saw the same separate set of 4,096 training cards in the same order. On roughly half the pairs I randomly renamed properties and verbs consistently across both cards before the extra X/Z step for `bind`.

Each model trained by trial and error, trying eight paths per card, 32,768 attempts apiece. Half the reward came from the fraction of correct decisions along the path. The other half required a perfect path.

Both models still got both claims and the gate right on every test card. With verbs, `logic` scored 50.3% on the option and verdict. Giving it X/Z at test time brought that to 49.5%. The `bind` model scored 100% with X/Z and 50.7% with verbs. Only one combination worked reliably.

I selected each model by its lowest probability of failing a sampled path, averaged over both proposals on 256 validation cards. A coin flip replaced each decision 4% of the time, giving even a perfect model a 2% chance of a wrong turn. Over five steps the lowest possible failure probability was `1 − 0.98⁵`, about 9.6%. With X/Z, `bind` reached that floor. With verbs, `logic` finished at 53.3%.

### How many different problems were left?

To pass a whole pair, the model had to get every decision right for both proposals on both cards. With verbs, `logic` passed 258 pairs against 97 for `bind`, despite their similar average scores. With X/Z, `bind` passed all 1,024.

I counted distinct problems after parsing. Different sentences could produce identical sets of decision prompts. Of 1,406 distinct sets with fixed names, 648 combined familiar pieces in ways unseen during 004 training. Every individual prompt was familiar. At the action step there were just four possibilities: two arrangements of X and Z times two gate outcomes. Even with verbs, all 24 action prompts had appeared in training.

I tried a second exercise with different properties and verbs. It included all four ways the two claims could be true or false. Its 512 wordings reduced to 128 distinct sets of prompts with verbs or 64 with X/Z. All 64 were new combinations. Eight claim prompts were new, but the same four X/Z action prompts covered the whole exercise.

On option-and-verdict accuracy with verbs, the drilled model scored 59.4%, `logic` 46.9% and `bind` 50.0%. With X/Z the first two scored 50.0% each and `bind` scored 100%. I could see the model combining familiar steps. It barely had to handle unfamiliar language.

I’d keep 003 for quotation attribution. Under the old scoring procedure, `bind` fell to 83.3% on quotations and 36.0% on rules. Prediction loss, the average surprise per token, rose from 5.191 to 5.215 on fresh participant answers and from 4.211 to 4.241 on summaries.

The perfect score depended on handing the parser the job that still tripped up the model: matching verbs to choices.

*Records: RULES.md · Results, What the parser supplies, Training and verification; results.md · What ranking actually changed, The action-name experiment, What transferred, what was lost.*

## 13 · 005 · Returning to language training

In run 005 I used three passes of supervised fine-tuning to teach `reasoning_extraction` to quote and summarize interview answers. The version I carried forward came from update 456 of 1,524, before the first pass was over.

### Which weights I inherited

I started 005 from the 003 language checkpoint, a saved set of model weights. In 002 I’d trained on 192 summaries from 96 interviews, then continued language training in 003. I branched off before the later 003 preference and quotation training and the 004 rule experiments.

On the old quotation task, the model had to identify the speaker and judge a proposed answer. Across 256 interviews, averaging both speaker assignments and both proposals, the 003 specialist scored 96.97%. The 005 preference checkpoint scored 47.66%. To call that gap forgetting, I’d have to assume 005 had inherited the specialist’s training. Its actual starting point scored 42.29%.

I kept the 12 layers, 97.6 million parameters and 256-token context. A token is a piece of text the model predicts in one step. I broadened the English language pool by dropping the length limits and the requirements for a question mark and the letter sequence `ai`. After reserving interviews for later tasks, I drew 471,076 question–answer pairs from 32,768 interviews.

### Nearly forty million more predictions

I shuffled 155,648 windows of 256 prediction targets and trained on 16 windows per update. That added 39,845,888 next-token predictions, bringing the total across the three language stages to 50,855,936 before replay.

At each stage I reset the optimizer, which adjusts the weights. I set aside validation data to choose among checkpoints, including the starting weights. If two checkpoints tied for the best score, I kept the earlier one.

For language training I reused the earlier 4,096 validation targets. I measured cross-entropy, the average surprise of seeing the actual next token given the model’s predictions. I used natural logarithms, so the unit of surprise is a nat. Loss fell from 2.676 to 2.384 nats per token, reaching its minimum at the last update, 9,728.

That score mixes both speakers, and interviewers often reuse questions. So I also scored just the replies: 143,773 participant tokens from 256 fresh interviews. Language training cut loss by 0.418 nats per token. By the end of preference training, 0.225 of that gain remained. Of 3,800 answers, 190 also appeared in training or earlier material. Excluding those repeats left the gain unchanged to three decimal places.

### A bridge from prediction to literal evidence

I used midtraining, an intermediate supervised stage, to practice returning words from the supplied answer. I took one pair per language training interview and asked for whole answers, opening or closing slices, copies guided by a cue, or one participant’s words in the presence of a distractor.

Two teacher models, DeepSeek V4.1 Flash and Inkling 2 Small, selected evidence and wrote summaries for a separate pool. I matched proposed excerpts back to the answers and used the original wording for training. From 4,096 training interviews I got 4,045 matching excerpts. Adding those to the copying tasks gave me 36,813 examples per pass. Two passes covered 921,596 response tokens.

I kept language training in the mix through replay. In both midtraining and supervised fine-tuning (SFT), I used batches of up to 16 examples. Each update also revisited two 128-target stretches from the language windows. I averaged the losses separately, giving the requested response 82% of the weight and replay 18%.

On 127 validation excerpts, loss fell from 4.372 to 0.581 nats per token by midtraining’s last update, 4,602. The same weights started SFT at 6.041. What changed between measurements? I’d switched from scoring copies to scoring 128 validation summaries.

### Which lessons survived selection

Each SFT pass mixed 4,071 summaries, 2,023 evidence excerpts and 2,019 responses that quoted evidence before summarizing. Several tasks could draw on one interview. The 8,113 examples came from 4,079 interviews.

Summary validation loss bottomed out at 2.833 at update 456 and ended at 3.162 after 1,524 updates. I saved both checkpoints. I chose the earlier one for preference training. It had seen 7,296 examples from 4,051 interviews. I’d reworded the instructions for the second pass, so none of those variations reached the selected model.

Counting midtraining and just the selected portion of SFT gives me 1,096,025 supervised response tokens and 1,294,848 replay targets. The replay count is larger even though it had much less weight in each update.

### What a preference win means

I reserved 448 more interviews for feedback. I showed the two teachers each pair of summaries in opposite orders, hiding authorship. I kept a pair only when both picked the same winner. Of the 331 training pairs, 288 favored a teacher over the student. Just 43 compared two student summaries.

For direct preference optimization (DPO), I froze a copy of the selected SFT model. I measured how much each answer’s log probability changed from that reference, summing over the whole response through the stop token. I subtracted the rejected answer’s change from the winner’s and scaled the difference by 0.1. Training rewarded a larger gap.

One pass in batches of up to four pairs took 83 updates. The last had the lowest loss on 26 validation pairs.

On 27 separate test pairs, the gap moved in the preferred direction 22 times. Only nine winners became more probable. Every rejected summary became less probable. In the end, the model gave the judges’ winner higher probability than the alternative on just five pairs.

The preference checkpoint carried 14,869 updates from run 005. The locator and quotation experiments each started from it independently.

*Records: FOUNDATION-005.md · Design and data, What actually trained, Language modeling and answer matching, Retention on the older tasks, What the preference score means; research.md · Ancestry, Supervised training and replay, Learning curves, Preference learning.*

## 14 · 005 · What happened after preferences

The Foundation-005 preference checkpoint met my target for improvement in writing, though 77 of its 96 summaries failed. In a separate test, exact quotations fell from 66 in 128 attempts to zero when I reworded the request.

### What counted as usable writing

Before summary training I reserved 96 English interviews. I compared two summaries of each short answer. One came from 003 SFT, trained on examples through supervised fine-tuning. The other came from 005 DPO, which also learned from pairs of preferred and rejected answers through direct preference optimization.

Two AI judges, Flash and Inkling, saw the question, the answer and the anonymous summaries in both orders. A usable summary had to preserve the main point, its scope and any qualifications without adding unsupported claims. I scored each summary separately and required all four approvals. Four summaries failed screening, three because they were unfinished. I showed blanks in their place, counted them as failures and kept every interview in the test.

On 19 interviews, 005 alone passed. On one, 003 alone passed. They never passed together. Of the 76 interviews where both fell short, the judges unanimously rejected both summaries on 46. On the other 30, the verdicts were mixed.

I’d required a gain of at least ten percentage points and a p-value below 0.05 on the exact McNemar test. The gain was 18.75 points. On the 20 interviews where only one model passed, how likely was a split at least as uneven as 19 to one if either model had an equal chance of winning? The two-sided p-value was 0.0000401.

The 384 ratings gave me 96 comparisons. Across both judges, verdicts held up after the order swap in 165 of 192 checks. Both judges had supplied training examples. No human rated the summaries.

### What I could check word for word

The blind comparison spans several stages. I can’t credit preference training alone for the gain. On 128 separate, held-out answers I compared 005 immediately before and after that step. I measured the longest sequence of words each summary shared with one teacher’s version, allowing gaps and accounting for both lengths. This overlap score, ROUGE-L F1, fell from 0.3665 at 005 SFT to 0.3250 at 005 DPO. A good paraphrase can score poorly.

For quotations I checked the answer directly. The model could freely generate up to 64 tokens, or pieces of text. It had to stop after copying 6 to 18 consecutive words, preserving capitalization, punctuation and internal spacing. I trimmed only the outside whitespace.

DPO passed 66 of 128 ordinary requests and none of the 128 reworded ones. The drop came earlier. After midtraining, when 005 practiced copying and selecting text, it passed 75 reworded requests. After supervised fine-tuning it passed none.

### Two ways to reward copying

I started two experiments independently from 005 DPO. Both used the same 4,096 training interviews. Training was online: the current model tried each request eight times, and I compared the reward for each attempt with the average for the other seven. A program scored each attempt.

The `locate` branch had to copy three words immediately before or after a cue. It could choose any displayed word at each step. Half the reward came from getting individual positions right and half from getting the whole sequence right.

On each of 512 held-out passages I asked about two cues in both directions. DPO got 41 of 2,048 requests right, the locator 467. Each passage had four different correct answers. Repeating one of them four times would earn 25%, above the locator’s 22.8%. It got both directions right for just 46 of 1,024 cues. It never got all four requests right on one passage.

The `quote` branch could use its entire vocabulary. A correct beginning could earn partial credit during training. Each of the same 512 held-out interviews got two requests: any exact excerpt of 6 to 18 words, and 6 to 10 words starting at a specified point inside the answer. I allowed 32 decisions and scored untrimmed text, so I kept these results separate from the writing test.

The branch passed 391 ordinary requests and 97 interior ones, up from DPO’s 250 and 11. That’s 488 out of 1,024 against DPO’s 261. Copying the first eight words every time scored 512, solving every ordinary request and missing every interior one. Rewording the interior requests cut the branch’s 97 successes to 50.

### Where I stopped the base release

Back on the 128-answer writing test, `quote` raised exact copies from 66 to 96 on ordinary requests and from zero to 20 on rewordings. When I asked for a quote and summary on separate lines, correctly formatted replies fell from 111 to 98. Yet replies that met the format and contained an exact quote doubled from 34 to 68.

Of the 96 ordinary successes, 61 began at the first word, up from 14 of 66. Exact matches with the 127 available teacher selections fell from 17 to 10. Several excerpts could be defensible, so I checked what happened when the question changed.

I asked two questions about each of 64 fictional passages. The quote branch gave identical replies on 60 pairs. Of 128 requests, 99 yielded literal excerpts and only 47 also picked out the requested detail without including the competing one. All 47 came when the requested detail appeared first. A simple rule matching cue words answered both questions on every passage. The branch never did.

I kept `base` at 005 DPO, the version the judges had actually reviewed. Both branches improved at their own exercises. Neither gave me reliable control over which words the model would bring back when I changed the question.

*Records: FOUNDATION-005.md · What changed, Evaluation design; research.md · Literal evidence, Locating a span, Free quotation; measurements005.json · blind, comparisons, decoders, locate, quote, relevance.*

## 15 · From base to the five releases

My model answered both questions correctly in 560 of 2,048 trials on the development set. Five hundred updates later it solved 565, and I kept the earlier version.

### A question the model could ignore

I released the Foundation-005 preference checkpoint of `reasoning_extraction` as `base`. Given a summary and four interview replies, it matched the summary to the right reply in all 128 cases. Could it pick the right sentence to quote when I changed the question?

I asked two questions about each of 64 fictional passages. Each question called for a different detail. On the CPU, `base` returned the exact sentence 22 times in 128 attempts. All 22 hits came from the first sentence. On the GPU I got 21 hits, again all from the first sentence. Neither run answered both questions correctly on a single passage.

Copying the first eight words passed the literal quotation check all 128 times. It answered half the questions correctly and solved zero pairs. I made the choice between sentences part of training itself.

### Two ways to teach the same choice

I trained two branches from `base` on the same 288,000 fictional pairs, one pass each. Each pair used one passage, two questions and two different target sentences. I added no interview text. In `plain-control` I kept the instruction fixed. In `tight-kl` I varied how I asked for the quotation.

The model predicts one piece of text, or token, at a time. At the first token where the two target sentences diverged, I added a penalty if the model didn’t favor the right continuation by a wide enough margin. I also gave mistakes on the first three tokens more weight, even when the sentences began alike.

In both branches I pinned the embeddings, the shared table that represents tokens on the way in and scores them on the way out. After each update I restored that table to its `base` values and nudged the other weight matrices back toward their starting points. I also penalized changes in the model’s predictions on synthetic language and summary examples.

### Where I drew the line

For selection I tested 1,024 development pairs twice, once with plain instructions and once with varied wording. Each question had to yield its own complete sentence, punctuation included. I ranked saved versions, or checkpoints, by their average paired accuracy across the two formats.

To qualify, a checkpoint also had to stay close to `base`. I measured the shift in next-token probabilities using KL divergence. I set two ceilings: 0.15 for language and 0.30 for plain summary requests.

At steps 9,000 and 11,000, `tight-kl` solved 550 of the 2,048 trials. Both times it exceeded the language ceiling. Step 10,000 solved 530 and passed both checks. I started `main` there, cut the peak learning rate to one sixth and increased the penalties for changing language and summary predictions.

At step 1,500, `main` solved 286 plain pairs and 274 varied ones. Its language divergence was 0.1465. At step 2,000 that figure reached 0.1596. That’s why I gave up five correct pairs. I chose step 1,500 before running the blind test once.

### What happened when I reworded the instruction

The blind test used 48 new fictional scenarios, each rearranged into four passages. I asked both questions in four formats per passage: one plain, two with the instruction on opposite sides of the question, and one structured request. That gave me 192 plain pairs and 576 reworded ones.

On plain requests, `plain-control` and `tight-kl` solved 37 and 45 pairs respectively. On reworded requests the counts were zero and 129. That gap suggests that varying the instruction helped. The runs shared examples, training budget and update settings, though I used different random seeds and selected different steps.

`base` solved 0/768 pairs. `main` solved 162, twelve fewer than its parent `tight-kl`. The success rates for `main` looked similar across plain and reworded requests: 42/192 and 120/576. Yet `main` answered both questions correctly in all four formats on only 29 of the 192 passages.

A rule that picked the sentence sharing the most distinct words with the request, taking the first in a tie, beat every model at 412/768. All 412 successes came from the two-sentence groups. In the group that added a third sentence and required paraphrase or inference, the rule scored 0/256 and `main` managed 12/256.

### What repeated and what slipped

For the fifth branch, `unpinned-rep1`, I let the embeddings change. This branch took a different training route from `base`, so I can’t isolate the effect of freeing that table. Its language divergence of 0.1927 missed the cutoff. It solved 264/768 blind pairs, the best of the seven checkpoints, yet missed every three-sentence pair.

I evaluated two more candidates without releasing them. Neither qualified on development data. I repeated the pinned training on a separate set of fictional pairs. This time I started stage two from the final checkpoint of stage one and changed the learning rate and penalties. This model solved 146/768 blind pairs, including 102/576 reworded pairs. The second unpinned run solved 245/768, including 186/576 reworded.

Both unpinned models did worse at predicting interview replies. Across 143,773 reply tokens from 256 held-out interviews, I measured how surprising each next token was to the model. I used natural logarithms, so the unit of surprise is a nat. Relative to `base`, average surprise rose by 0.0721 nats per token for `main` and 0.0649 for the second pinned run. The unpinned increases were 0.3565 and 0.3807. Both unpinned models also slipped to 118/128 on the summary matching test that `base` had passed every time.

*Records: REPRODUCE-005.md · Start in a new destination; replication.json · controls, replay; training.json · development, blind; model-card.md · Synthetic quotation training, Evaluation; stage_release.py · Training; Foundation-005-Robust-README.md · Sealed blind panel, 005 retention, Checkpoints.*

## Sources and scope

The records lines identify my experimental notes and measurement snapshots. The [public articles](https://github.com/MercuriusDream/reasoning_extraction/tree/main/docs/foundation) and [stage histories](https://extraction.mercuriusdream.com/stages.json) include the measured outcomes. The five downloadable branches hold the Foundation-005 preference checkpoint (`base`) and four checkpoints trained from it. An earlier checkpoint’s fingerprint records which weights I evaluated; it is not a download link.

Interview source: Anthropic Institute, [Your thoughts on AI, public release v1](https://institute.anthropic.com/your-thoughts-on-ai/download/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). I counted metadata, selected English training examples, trained models and computed aggregate evaluations. I have omitted the interviews. This is independent research, separate from the [Institute’s analysis](https://institute.anthropic.com/your-thoughts-on-ai/analysis/). [References and technical papers](https://extraction.mercuriusdream.com/deep-dive/#references).
