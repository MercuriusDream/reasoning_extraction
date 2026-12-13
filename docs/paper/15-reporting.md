# How to report a replication

I distinguish an audit of the published counts from a rerun on the restricted test cases. From the [aggregate evaluation](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/a779fd254c76885e374852915760b19157df1f23/evaluation.json), I can sum successes across formats, check the totals against the difficulty groups and recompute differences in rates. I cannot reconstruct the prompts from their digest, check individual scoring decisions or reproduce the bootstrap interval from marginal counts alone.

## Rerunning the comparison

Before opening the test panel, I would record the model revisions, weight and tokenizer hashes, evaluator version, precision and hardware. I would compare the [development-selected checkpoint](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/a779fd254c76885e374852915760b19157df1f23/README.md) (`main`) with `base` and label `unpinned-rep1` exploratory. With authorized access, I would verify the protocol and prompt hashes. For each reply and instruction format, I would ask two questions targeting different sentences, decoding each independently and greedily. A pair passes only if both answers stop within 64 decisions each and match their targets exactly after trimming outer whitespace.

I would report the published benchmarks alongside the rerun: 717 exact answers in 1,536 prompts for `main`, but only 162 successful pairs in 768, against 0 in 768 for `base`. I would report the paired accuracy difference in percentage points with a 95% percentile interval from 10,000 paired bootstrap draws (seed 912005, nearest-rank limits). I would resample 16 scenarios with replacement within each difficulty group, keeping results for both checkpoints and all repetitions together. I would report accuracy by format and count successes across both sentence orders at fixed assignment, then across both fact assignments at fixed order (384 tests each).

## A follow-up on lexical overlap

For new fictional replies, I would write two equivalent versions of each question. One would share more distinct words with the target sentence, the other with a distractor. I would have independent readers verify the intended answers before testing. I would compare the change in paired accuracy for `main` with that for the word-overlap rule.