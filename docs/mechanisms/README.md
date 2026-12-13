# reasoning_extraction · Residual routing and optimizer design

Implementation notes for the Foundation training path. The starting points are [Block AttnRes §3.2](https://arxiv.org/abs/2603.15031) and [MuonClip Algorithm 1](https://arxiv.org/abs/2507.20534). The details below specify our block partition, additive initialization, vector updates and dense-MHA clipping convention.

## Block AttnRes · four blocks, 24 routing sites

Each block accumulates six sublayer outputs from three consecutive Transformer layers. Let `C = [E, B₁, …, Bₖ]` contain the embedding and completed block sums. `P` contains only updates within the active block. A mixer reads `C` and, when present, `P`. Its output drives the next sublayer but **never replaces the accumulator**.

```mermaid
flowchart LR
    C[Completed sources C] --> A[Attention mixer]
    P[Partial P if present] --> A
    A --> T[RMSNorm → MHA]
    T --> S((+))
    P --> S
    S --> F[FFN mixer]
    C --> F
    F --> M[RMSNorm → SwiGLU]
    M --> U((+))
    S --> U
    U -->|Within block| N[Next partial P]
    U -->|Every third layer| B[Append to C and clear P]
```

For one token at site $s$, stack the available sources into $V\in\mathbb{R}^{n\times768}$. Each site has its own RMSNorm gain and query $q_s\in\mathbb{R}^{768}$.

$$
\alpha_s=\operatorname{softmax}_{\rm depth}(\operatorname{RMSNorm}_s(V)q_s),\qquad h_s=[1+(n-1)(1-r)]\,V^\top\alpha_s.
$$

Keys are normalized; values are not. The first attention reads `E` directly because a one-source softmax has zero query gradient. This leaves 11 attention mixers, 12 FFN mixers and one readout over `[E, B₁, B₂, B₃, B₄]`. The 24 queries and 24 gains contribute **36,864 parameters**.

**Step-zero equivalence.** With zero queries, each coefficient is `1/n`. At `r = 0` the multiplier is `n`, recovering the additive residual sum independently of source count. Without that factor, the initial residual scale would depend on block position. In a fresh run the ramp spans `min(32, warmup_steps)` updates; runs initialized from a parent use `r = 1` immediately. Once queries move, the mixer need not reproduce the additive path.

[Decoder implementation: `AttnRes.forward`, `Student.forward`](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/main/native_model.py)

## MuonClip · independent vector updates and per-head QK correction

The Foundation optimizer uses a single momentum path for matrices, RMSNorm gains and depth queries. It does not concatenate queries across sites or route vectors to AdamW. A vector is treated as its own $1\times d$ matrix, whose nonzero polar factor is the unit vector in its direction.

```mermaid
flowchart TD
    F[Training forward] --> G[Backward → global gradient norm cap 1]
    F --> H[Cache causal score peaks per layer and head]
    G --> M[Momentum: 0.95 m + g]
    M --> A[Matrix: five Newton–Schulz iterations]
    M --> V[Vector: independent L2 normalization]
    A --> D[Decoupled matrix decay]
    D --> U[Scaled parameter update]
    V --> U
    H --> Q[Post-update QK correction]
    U --> Q
    Q --> R[Clear cached peaks]
```

For learning rate $\eta$, momentum $m$ and parameter $W$, the update before QK correction is

$$
W\leftarrow (1-\eta\lambda_W)W-0.2\eta\sqrt{\max(\operatorname{shape}(W))}\,\operatorname{polar}(m).
$$

Foundation uses $\lambda_W=0.1$ for matrices and zero for vectors. Continuation recipes can override decay. For a 768-wide depth query above the normalization floor, the update norm is therefore $0.2\sqrt{768}\,\eta\approx5.54\eta$, independent of other sites’ momentum norms.

**Matrix branch.** Transpose tall matrices to form the smaller Gram matrix, normalize by the Frobenius norm floored at `1e-12`, then iterate five times with $G=XX^\top$:

$$
X\leftarrow 3.4445X+(-4.775G+2.0315G^2)X.
$$

The iteration runs in BF16 on CUDA and FP32 otherwise. Restore the original orientation before applying the update. This is an approximate polar factor; the vector branch uses direct normalization instead.

**Dense-MHA correction.** Cache the maximum signed causal pre-softmax score $p_h$ per head across the training batch and valid query positions. After the optimizer update, multiply both the Q and K slices of the fused projection by $c_h=\sqrt{100/\max(100,p_h)}$. V and the output projection are untouched. Scaling both slices gives a product factor $c_h^2$; applying the full ratio to each would overcorrect. The peak comes from the **preceding forward**, so this is not a hard bound on the next batch. The step requires fresh peaks and consumes them exactly once.

Implementation anchors: `student/model.py` (`Attention.clip_qk`), `student/muon.py` (`polar`, `MuonClip.step`), `student/train.py` (`train`).
