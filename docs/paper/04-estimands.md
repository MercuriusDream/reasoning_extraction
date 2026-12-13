# What counts as success

I ask two questions about the same reply. Each calls for a different sentence. On two-sentence replies, a rule that always copies the first sentence answers exactly half the questions correctly. It never answers both correctly. My primary measure is the fraction of pairs for which the model returns both requested sentences exactly, each in response to its own question.

I use 48 scenarios in three groups of 16. The first two groups have two-sentence replies. In the first, each sentence has a distinct cue. In the second, the cues are similar or the facts differ only slightly. The third group adds a distractor sentence and requires paraphrase or inference. This comparison cannot isolate the effect of reply length.

Within each scenario, I cross two assignments of facts to sentence frames with two sentence orders. I keep the questions fixed. When I exchange the facts between frames, each question still targets the same frame, so the correct answer must change. When I reverse the sentence order, including any distractor, the correct answer must stay the same. I present each of the 192 distinct replies in four instruction formats and ask both questions independently in each format. That gives 768 pairs and 1,536 prompts.

## Credit for a single response

I score each of the 1,536 responses at three levels. All require greedy generation to stop within 64 decisions. I trim only outer whitespace. For literal credit, the output must copy a contiguous span of 6–18 whole words from the reply, preserving spelling, spacing, case and punctuation. Even the wrong sentence qualifies. For fact credit, the span must also lie wholly within the requested sentence and contain the assigned fact verbatim. It may omit the cue. Exact credit requires the complete requested sentence.

## Joint success

For each criterion, I divide the number of pairs in which both responses pass by 768. For `main`, 524 pairs passed the literal test and 162 passed the exact test. For `unpinned-rep1`, 539 pairs passed the literal test and 264 passed the exact test. Accepting shorter spans containing the assigned fact recovered no additional pairs: all 878 responses that earned fact credit were already exact.

I then ask whether the unpinned checkpoint passes the exact test twice. Holding scenario, format and assignment fixed, I count 96 successes across both orders in 384 tests. Holding scenario, format and order fixed, I count 98 successes across both assignments in 384 tests. Each success requires four exact responses. Finally, I hold only scenario and format fixed. In 30 of 192 scenario–format combinations, all eight responses across the four displays were exact.

<!-- Audit: blind.py _build, cases, _span, score, STRICT, FACT, _per_prompt, _paired; protocol.json groups, direct, near, extra, scenarios, formats, unique_displays, prompts, pairs, decoding, primary, strict, fact. stage_release.py maps v5-varied-rep1-kl65 to unpinned-rep1 (ineligible). evaluation.json candidates[v5-varied-rep1-kl65].blind.overall: fact = exact = 878; paired_literal = 539, paired_fact = paired = 264; pairs, both_orders/order_tests, both_assignments/assignment_tests, all_eight/scenario_formats checked against sums over blind.by_group. Displays 48×2×2; pairs ×4; prompts ×2. Order and assignment denominators each 48×4×2; all eight 48×4. First-sentence rule assumes a stopped verbatim copy, one target per sentence on two-sentence replies. -->
