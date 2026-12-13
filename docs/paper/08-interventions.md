# Holding meaning and changing presentation

I asked how often a correct pair of answers survived a change in presentation. Each display came with two questions that required different sentences. I counted a pass only when the model copied the requested sentence exactly and stopped for each question. Changing the question tested whether the model switched targets. I kept both questions fixed across interventions to test whether it could sustain that performance.

## Which successes survived rewording?

I presented the same 192 displays in four formats. The unpinned checkpoint passed 68 with the plain cue, 68 with instructions before the question, 62 with instructions after it and 66 with a structured request. The instructions differed in wording as well as placement, so I cannot attribute the six-display spread to placement alone.

When I matched displays across formats, 51 of the 68 plain successes (75%) survived all three rewrites. The largest net decline was six, yet 17 displays failed under at least one rewrite. The plain-only control passed 37 of 192 displays with the plain cue and none of the 576 reworded pairs.

## Reversing order and exchanging facts

I reversed the sentence order while holding the facts fixed. Separately, I held order fixed and exchanged the facts between the two target sentences. This second intervention changed the correct sentence for each question. I scored each version against its own target.

The unpinned checkpoint passed both orders in 96 of 384 comparisons. It passed exactly one order in 72 and failed both in 216. Exchanging the facts gave a similar split: 98 of 384 passed both assignments, 68 passed one and 218 failed both. These counts show how often the outcome changed without identifying a preferred order or assignment.

I measured robustness as the fraction of the 264 successful pairs whose counterpart also passed. Each comparison with two passes contributed twice to the numerator. Reversing order preserved 192 successes (72.7%); exchanging facts preserved 196 (74.2%). Simple agreement in pass status would also credit double failures. The parent model illustrates the problem: it agreed with itself in every comparison because it never passed.

I then required eight exact answers per scenario and format: two questions in both orders under both assignments. Across 48 scenarios and four formats, the unpinned checkpoint passed 30 of 192 sets, the first-stage pinned model 16, its cooled successor 12, the plain-only control four and the parent zero. Each complete set contributed four successful pairs. Only 120 of the unpinned checkpoint’s 264 successes (45.5%) survived every combination of order and assignment at a fixed instruction.

<!-- Audit: protocol.json formats, scenarios, pairs_per_format, reworded_pairs, order_tests, assignment_tests, scenario_formats, primary; blind.py FORMATS, _build, _paired, evaluate. evaluation.json candidates.*.blind and reference.blind: by_format.*.{paired,pairs}, reworded.{paired,pairs}, paired_in_all_formats, unique_displays, overall.{paired,both_orders,order_tests,both_assignments,assignment_tests,all_eight,scenario_formats}. stage_release.py branch/run_id: focal v5-varied-rep1-kl65 is unpinned-rep1; tight-kl is v6-varied-rep1-pin-ad2; release main is v7-varied-rep1-cool-tight; plain-control is v6-plain-rep1-pin-ad2; base is reference. Matched complete factorial: plain retention 51/68, losses 68−51; spread 68−62; per axis exactly one = 264−2×both, neither = 384−both−one; conditional retention = 2×both/264 (each success indexed once); parent paired=0 implies universal double failure. Sets = 48×4; complete-set share = 4×30/264. Counts reuse scenarios. -->
