# When smaller files change an answer

For `main`, I saw no changed top choices at the 1,342 target positions after FP16 or Q8_0 conversion. The two reconstructions were numerically different: their relative weight errors were 0.0174% and 0.4555%. Of the five Q8_0 files, only `main` preserved every measured choice. Across all five, eight decisions changed. None changed whether a requested sequence passed. A token can change from one wrong choice to another, or change after a prefix the model would never generate.

The smaller Q6_K file changed fewer choices than FP8 on four checkpoints and tied it on the fifth. Across those checkpoints I counted 20 changed choices for Q6_K and 31 for FP8. The nominal number of bits misses two differences: Q6_K shares scales locally instead of across a whole matrix, and its integer levels are evenly spaced within each group. I did not vary these properties independently.

## The same score can hide different failures

On `tight-kl`, FP32 and Q4_0 each reproduced 47 of 96 target sequences. Two successes disappeared and two appeared. The number of solved pairs increased from nine to ten. For `main`, Q4_0 gained seven answers and lost one; its pair count rose from 11 to 13. On the unpinned checkpoint, Q4_0 solved one more displayed pair yet succeeded in both orders on one fewer passage.

I would not select a new precision on that basis. The panel is small, open and reused. A change at the first differing token can move a complete sentence across the pass threshold even when mean loss worsens. On `main`, for example, mean target loss increased from 0.2450 to 0.2568 nats per token at Q4_0. I average per-sequence means, giving each question equal weight.

## Storage and compute

For `main`, Q4_0 reduced the GGUF from 391.46 to 56.24 decimal megabytes, an 85.6% reduction. It still restored a full set of FP32 weights before the first forward pass. Pooling the 55 timing observations per format across the five checkpoints, the medians ranged from 22.73 to 24.96 milliseconds. This experiment does not test low-bit matrix multiplication, continuous generation speed or peak memory use.
