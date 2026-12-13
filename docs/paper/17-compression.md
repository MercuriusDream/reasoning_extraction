# A separate test of compressed weights

I exported each of the five public checkpoints six ways. For the FP32 GGUF I verified the tokenizer and all 97,573,632 parameters against the original SafeTensors file. For the five smaller variants I converted the 49 matrices, including the shared embedding, directly from FP32. I kept the remaining 73 vectors in FP32. Every file loads into the same FP32 decoder. The size comparison concerns transport and disk space. It offers no reduction in the memory occupied by the restored weights.

## A new public test

I used a second set of 24 fictional passages, drafted and checked with AI assistance after the original study. Eight juxtapose different topics, eight contain closely matched cues and eight use paraphrase. Each has two sentences and two questions. I tested both sentence orders, with the same quotation instruction each time. That yields 48 displayed pairs or 96 prompts per file. I publish these examples with the runner. They contain no interview material and do not reproduce the sealed evaluation.

For each question, I scored both candidate sentences. I supplied each candidate’s correct prefix one token at a time in a single causal forward pass. I excluded the four non-output marker IDs and included the stop decision. I counted an exact token sequence if the highest-scoring allowed token matched at every position, including the stop. By induction, that is the greedy path under identical arithmetic. This criterion can reject alternative tokenizations of the same string. It is stricter than the original trimmed-text test.

I also asked which of the two supplied continuations had lower mean negative log probability per token, including the stop. Ties count as failures. This ranking task gives the model both answer choices. It can succeed even when free generation would fail. For `main` in FP32, ranking solved 15 of 48 pairs, while exact reproduction solved 11. For `base`, ranking identified 48 individual answers but solved zero pairs.

## How I measured drift

For each checkpoint I compared the most likely next token with its own FP32 reference at the 1,342 requested-answer positions. I used the target prefix even after an error. This isolates the next decision from compounding mistakes. Differences at multiple positions in one answer are dependent. The same 24 passages recur across all 30 files.

I measured relative weight error as the Euclidean norm of the difference divided by the norm of all original weights. For timing I used PyTorch 2.12.0 on an Apple M5 Pro CPU with four threads and a batch of one. I timed the forward pass to the last logits of one fixed 52-token prompt, excluding loading and tokenization. I ran three warm-ups and kept all eleven subsequent times. The accuracy batches used eight candidate sequences. I ran formats in a fixed order on a shared machine, so I treat latency as a check on the execution path, not a speed ranking.
