# A search result is not an answer

A search for what people want AI to do can turn up the losing side of a comparison. If I count both sides as endorsements, I’ve turned one preference into two requests.

## Where an answer ends

My passage search splits long replies in Anthropic’s public interviews every 480 tokens, the small pieces of text a model reads. It combines two rankings: one based on similarity in meaning and one based on matching words. The word search joins terms with `OR`. Adding a word that expresses refusal gives it another term to match. It doesn’t require the refusal and the action to appear together, let alone establish how they’re related.

To interpret a request, I first need to know which parts of the conversation belong together. A qualification can come several turns later, in response to a follow-up. Anthropic’s released tags name question areas but carry no turn numbers, so I can’t use them to locate that reply.

I use nine main question areas, including separate questions about what people want AI to change and what they want preserved. I give the boundary model the interviewer’s turns. It proposes pairs: a question number and the turn number where that question starts. Both numbers must increase. The code allows skipped questions and checks the recorded speaker rather than assuming the speakers alternate.

An answer collects every participant turn between two starts. The last answer runs to a closing interviewer turn, if marked, or the end of the conversation. Empty answers fail validation. The audit lists unassigned participant turns. I send the frame model only the grouped participant turns, leaving out interviewer wording and released tags.

## What a frame keeps together

I call each distinct claim, wish or concern in an answer a frame. A single answer can describe an experience, express fear about its consequences and ask for a change. I give each its own heading: `did`, `fear` and `want`. The other three are `keep` for preservation, `avoid` for non-use or unease and `expect` for prediction.

Inside a frame I use Python-like notation to bind an actor to a verb, its objects and details such as who benefits or what instrument the actor uses. Python’s parser turns the notation into a tree of expressions and statements. My code walks that tree, accepting only specified forms. It never runs the script.

The original proposal allowed several independent statements under one heading. During extraction the parser requires one top-level statement per cited block. That statement can still branch. An `if` can contain a `while`, so an action can depend on a prerequisite and apply only for as long as a state lasts. A `for` can specify a set of cases. Each action statement at the end of a branch gets its own row, carrying the enclosing conditions in order and sharing the block’s evidence.

## How I would count a request

The passage search doesn’t query these rows. If I wanted to count preferences in them, I’d start with `want` rows and look for the actor and verb in the same action. Then I’d read the expression saved alongside the action list. A comparison puts both actions on that list. The preferred one is on the left of `>` or the right of `<`. The list alone also loses the distinction between alternatives joined by `or` and events ordered by `.then()`.

Where I find `not` matters. On an action it flips the `negated` flag. In an `if` test it stays in the test. An action in the `else` branch carries the original test and an `else` marker. Filtering out negated actions still leaves requests that apply only when a condition fails.

I store hedges (expressions of uncertainty), self-qualifications and markers of possibility or obligation with the whole answer. The extractor checks that each marked phrase occurs in the cited participant turn. I still have to decide which request a hedge modifies. Its presence alone tells me little about how strongly someone feels.

## What passed verification

A frame cites one or more whole participant turns within its answer. I record each turn’s start and end positions in the joined original text, so I can recover the evidence without copying it into every row. The parser checks that each numeric constant in the expression appears in the cited turns. It can’t establish what the number measures.

The verifier reconstructs the answer from the source, checks the offsets, parses the saved script again and compares the resulting rows with the stored frames and evidence links. I can run all of that without a model.

In a development pilot, three configurations grouped the participant turns into the same 36 answers across four interviews. After retries, 32 to 35 of those 36 answers passed structural checks per run. All 461 frames emitted across the runs had valid turn links.

Did those turns support the claims? Two AI reviewers per interview judged each frame without knowing which configuration produced it. They penalized errors such as reversing the sense of a statement or dropping a condition. Their average support ratings were 70.8% for the run with 190 frames, 74.4% for 162 and 68.3% for 109.

Of 215 propositions on the AI reviewers’ reconciled checklist, 36 sat inside a branch or loop. None of the three runs used a single explicit branch or loop. Some loops simply enumerated cases that separate statements could convey. A query for `if` blocks would have returned nothing. I’d still have to read the answers alongside the frames to find out which conditions survived.

*Records: README.md · Extraction units, Grammar; source.py · segment; extract.py · process, materialize, spans; symbolic.py · parse_script, statements, expression; search.py · passages, search; verify.py · verify_answer; PILOT.md · Results, Comparison design.*
