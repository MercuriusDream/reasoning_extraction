# What changed on each update

On the thirteenth preference update, a single pair of summaries had the whole batch to itself. How far could one comparison move 97.6 million weights?

## What went into one step

I trained the original student twice from random weights: Foundation-001 on a CPU and Foundation-002 on a GPU. I shuffled the examples before each pass. For each batch I cleared the old gradients, ran the model once and reduced its prediction errors to one number, the loss. Backpropagation calculated how sensitive that number was to each weight. The optimizer used those sensitivities, the gradients, to update the weights.

I cut the question and answer stream into windows of 257 tokens, the pieces of text the model reads. The first 256 were inputs, the last 256 their next-token targets. I advanced the window by 256, so the last target of one window became the first input of the next.

That gave me `8 × 256 = 2,048` predictions per CPU update and `16 × 256 = 4,096` per GPU update. Going from 160 to 640 steps brought the GPU run to eight times the CPU total: 2,621,440 targets against 327,680.

## Where I put the denominator

For each target I took the negative natural logarithm of the probability the student assigned to the correct token. A probability close to one costs almost nothing. Halving that probability adds the same penalty every time, about 0.693. I summed the penalties and divided by the number of scored tokens in the batch.

For supervised fine-tuning, or SFT, I kept that arithmetic and changed which tokens counted. The student could read the question and answer as context. I masked their prediction errors out of the loss, along with the padding that made the rows equally long. I scored every token of the target summary, including the end marker.

Each batch held 12 summaries. A longer summary contributed more terms to the average, since I divided once across the batch. Three passes through 192 summaries took 48 updates and supplied 14,766 scored tokens in each run.

For direct preference optimization, or DPO, I kept the response mask but summed the log probabilities within each summary. Before training I saved the SFT model’s scores as a fixed reference. For each pair I measured how much the gap between scores (preferred minus rejected) had changed since SFT.

I multiplied that change by 0.1 and applied a sigmoid, which maps numbers to values between zero and one. The negative log of the result was the pair’s loss. At the start, the change was zero and each pair cost `−ln(0.5)`, about 0.693.

I averaged over pairs. The 49 training pairs filled 12 batches of four and left one pair for step 13. I reshuffled and took three more batches of four. That’s 61 pair presentations in 16 steps. The lone pair’s loss went straight into backpropagation, with no division by four.

## How far the weights moved

For SFT and DPO I loaded the previous stage’s weights with the lowest loss on held-out validation examples. I reset momentum, the optimizer’s running memory of gradients, to zero. For every batch I measured the whole gradient’s length: the square root of the sum of its squared components. If it exceeded one, I scaled everything down together to length one. Then, for each parameter, I added its clipped gradient to 95% of its previous momentum.

The optimizer, MuonClip, handled matrices and vectors differently. For a matrix it normalized momentum, then used five Newton–Schulz iterations to push the rows or columns toward right angles to one another. The learning rate `r` sets the step size. I multiplied the weights by `1 − 0.1r` (weight decay), then subtracted the transformed direction scaled by `0.2r` times the square root of the larger matrix dimension. The input and output shared one matrix, so it got one update.

For vectors I divided momentum by its length, with a minimum divisor of `1e-12`, and skipped weight decay. I checked the 24 vectors that mix information from earlier layers. Each has 768 components, so a unit direction gives a step of length `0.2r × sqrt(768)`. All 5,376 measured moves in 001 matched within `2e-9` in absolute length. The vectors themselves could grow or shrink.

An attention head compares a token’s query with keys at the current and earlier positions to decide where to look. If its peak score exceeded 100, I’d shrink the head’s query and key weights after the update. The rule never fired. Scores peaked at 18 in 001 and 75 in 002.

## What one pair could change

I raised the learning rate linearly to 0.0012 over 16 language updates in 001 and 64 in 002. SFT reached 0.00015 in four updates and DPO reached 0.00002 on its first. After each peak I followed a cosine curve down to one tenth of the peak by the final step.

Both runs used BF16, a 16-bit floating-point format, for selected operations. I kept weights, running sums between layers, momentum and token loss calculations in 32 bits. The five matrix iterations ran in 32 bits on the CPU and BF16 on the GPU. In Foundation-003 I switched preference scoring to 32 bits.

By preference step 13 the learning rate was down to 18.6% of its peak. That put the predicted step length for each mixing vector at `0.0000206`. Momentum still carried information from all twelve earlier batches.

Across the same 13 validation pairs, average loss fell from 0.6885 to 0.6879 on that step in 001. In 002 it got worse, rising from 0.6897 to 0.6908.

*Records: STUDENT.md · Foundation-001 · EPYC, Foundation-002 · R9700; objectives.py · batch; train.py · shuffled and schedule; optimizer.md · State and update order; operations.md · Runtime and precision; measurements.json · 001.dpo, 002.dpo.*
