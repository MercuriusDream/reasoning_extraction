# Inside a 97.6 million parameter model

I set just 18,432 of the 97,573,632 learned parameters in `reasoning_extraction` to zero. On the same validation text, the decoder’s loss for predicting the next token more than doubled.

## What fits in 256 positions

I’ll follow one token through the decoder. I trained the tokenizer on pretraining questions and answers, excluding validation and test data. It uses byte-pair encoding: start with individual bytes, then repeatedly merge frequent adjacent pairs into single tokens. A common word can occupy one position while a less familiar spelling takes several. The resulting vocabulary has 16,384 entries, including five special tokens for padding, questions, answers, summaries and the end of a sequence.

The Foundation-002 and Foundation-005 checkpoints share a 256-token context window. My prompt and requested output have to fit together. A 200-token prompt, including markers, leaves room for 56 more tokens.

For pretraining, I shuffled pairs within each split and packed them end to end. From 257 consecutive tokens, I gave the decoder the first 256 as inputs and the last 256 as prediction targets. Sliding forward by 256 puts the last target of one window at the first input position of the next. That one-token overlap gives me 256 predictions per window without scoring a target twice.

## How a token reads its neighbors

A token enters as an index into a table. Its row, called an embedding, holds 768 learned numbers. That gives me the first `16,384 × 768 = 12,582,912` parameters. Each of the 12 layers takes in a vector of that width at every position and returns one just as wide.

Self-attention lets my token draw information from earlier tokens and itself. One matrix turns 768 numbers into 2,304 by stacking three transformations, called projections. They produce a query, a key and a value.

Each of 12 attention heads gets 64 numbers from each projection. In one head, the query at my position scores each visible key by taking their dot product, the sum of corresponding products, and dividing by eight, the square root of 64.

Before that comparison, the decoder rotates pairs of coordinates in the queries and keys by angles that depend on position. The relative rotation lets the score reflect how far apart two tokens are. The values travel without that rotation.

The decoder hides future positions so it can’t see the answer to its own prediction. Within a packed window, a new question can still draw on the preceding pair. The `END` marker signals a boundary, but only the window edge cuts off that earlier history.

A function called softmax converts the visible scores into weights that sum to one. Each head takes a weighted average of the values. An output projection combines the heads. Counting all four projections across 12 layers gives `12 × 4 × 768² = 28,311,552` parameters.

## Where most of the weights go

The larger part of each layer works on one position at a time. It expands 768 numbers into two sets of 2,048. One set acts as a gate: a smooth function called SiLU reshapes each gate number before it multiplies its partner in the other set. A final matrix brings the result back to 768. This arrangement, called SwiGLU, accounts for `12 × 3 × 768 × 2,048 = 56,623,104` parameters, exactly twice the count for attention projections.

I use RMSNorm before attention, before SwiGLU and before the final prediction. It divides each vector by `√(mean of squared entries + 0.000001)`, then applies a learned scale to each coordinate. That adds `25 × 768 = 19,200` parameters. All the projections omit bias terms, so there are no extra offsets to count.

## How the decoder looks back through its layers

An ordinary residual connection keeps a running sum, adding each operation’s contribution to what came before. Here I keep the embedding separate and sum six contributions at a time: attention and SwiGLU from three successive layers. After 12 layers I have four completed sums and the original embedding.

This gives attention a second job: choosing which depths to draw from at a single position. This is block attention over residuals. Each mixer uses one learned query for all tokens. It scores normalized copies of the available sources, including any unfinished sum. The sources vary by token, so the softmax weights can vary too. The mixer applies them to the original vectors.

The first attention operation has only the embedding to read. That leaves 11 attention inputs, 12 SwiGLU inputs and one final readout where a choice is possible. Each of those 24 mixers gets a query and a normalization scale, adding `24 × 2 × 768 = 36,864` parameters.

At readout I score the resulting normalized vector against every row of the embedding table. Sharing the input and output weights this way, called weight tying, saves a second 12,582,912-parameter table. The five counts now add up to 97,573,632.

## What broke when I equalized the weights

At the 002 language checkpoint I zeroed only the depth queries: `24 × 768 = 18,432` parameters. Every source now scored zero, forcing each mixer to average its sources equally. On the same 4,096 validation targets, next-token loss rose from 3.0374 to 7.2822. Loss here is the negative natural logarithm of the probability assigned to the actual next token, averaged over targets. The less likely the right token, the steeper the penalty.

That experiment tells me how much this checkpoint relied on its learned mixtures. To find out how well a decoder with ordinary residual sums could do, I’d have to train one that way.

*Records: architecture.md · Trainable parameters, Scoring sources; data.md · Packing and holdouts; tokens.py · encode_base; model.py · Student; config.json · max_position_embeddings; modeling_reasoning_extraction.py · ReasoningExtractionForCausalLM; verify.py · verify; STUDENT.md · Foundation-002 · R9700.*
