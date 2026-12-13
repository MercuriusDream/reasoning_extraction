# What the uncertainty interval covers

The unpinned checkpoint solved 102 more question pairs than the checkpoint I selected on development data. Yet it solved at least one pair in two fewer scenarios. The distinction matters for how I measure uncertainty: each scenario offers 16 opportunities to succeed.

Before blind testing, I specified the primary contrast as the development-selected checkpoint’s paired exact accuracy minus the baseline’s. A pair passes when both answers reproduce their requested sentences exactly and stop. Four instruction formats, two fact assignments and two sentence orders give every scenario equal weight. I can therefore compute the pooled difference by averaging the 48 within-scenario differences.

## What varies across resamples

Treating all 768 pairs as independent would count repeated tests of the same material as fresh evidence. For each of 10,000 bootstrap samples, I drew 16 scenarios with replacement from each of the three groups. I kept all 16 pairs and both checkpoints’ results together whenever I drew a scenario. I sorted the resulting mean differences and used ranks 250 and 9,750 as the limits of the 95% percentile interval.

For the development-selected checkpoint, I estimated a gain of 21.09 percentage points over baseline (95% interval 14.06 to 28.39). For the unpinned checkpoint, the gain was 34.38 points (25.78 to 42.97). These intervals describe sensitivity to which handwritten scenarios recur, holding the group mix, instructions and trained weights fixed. They leave uncertainty across training runs and transfer to real interviews unmeasured.

## How widely the gain spread

Against baseline, the selected checkpoint gained on 26 scenarios, lost on none and tied on 22. The unpinned checkpoint had 24 gains, no losses and 24 ties. The baseline solved zero pairs, so a decline was impossible on this panel. Among scenarios with any gain, the unpinned checkpoint averaged 11 successful pairs (264/24) and the selected checkpoint averaged 6.23 (162/26).

My prespecified two-sided exact sign test drops ties and gives one vote to each remaining scenario, whether the gain was one pair or 16. For the selected checkpoint, all 26 signs were positive. Assuming independent signs and equal odds of gain and loss, the probability of 26 gains or 26 losses is p = 2/2²⁶ ≈ 2.98 × 10⁻⁸. Given the baseline floor, that probability depends entirely on how many scenarios yielded any success.

I treat the head-to-head comparison as post hoc. The unpinned checkpoint exceeded the development limit on language drift, and I made no adjustment for multiple comparisons. A bootstrap interval for its 13.28-point lead would require resampling the two checkpoints together. Their separate intervals against baseline omit the information about which scenarios they solved in common.

<!-- Audit: robust005/stage_release.py branch map and docs/system/07-005.md: base=005_dpo; selected main=v7-varied-rep1-cool-tight; focal unpinned-rep1=v5-varied-rep1-kl65 exceeded dev language KL. protocol.json primary, pairs, scenarios, groups, formats, paired_intervals, draws, seed, scenario_sign, limits; evaluation.json blind_protocol_sha256 matches protocol.json; code_sha256 matches robust005/blind.py. score, _paired, compare, _change, _sign: 4×2×2 pairs/scenario; Random(912005).choices by group; ceil(10000×.025/.975) ranks. evaluation.json reference.blind.overall.{paired,pairs}=0/768; candidates[respective runs].blind.overall.{paired,pairs}=162/768,264/768; .blind_vs_dpo.overall.{paired_rate.{delta,ci95},scenario_sign.{improved,declined,tied,p_two_sided}}. Stored interval endpoints ×100 (scenario vectors unavailable for redraw); 264−162=102, ×100/768=13.28 pp; 26−24=2; zero baseline implies 162/26 and 264/24 conditional means; 2/2²⁶ assumes independent fair signs conditional on non-ties. -->
