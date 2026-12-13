# reasoning_extraction · Residual routing, MuonClip and pinned continuation

The Foundation decoder adapts [Block AttnRes §3.2](https://arxiv.org/abs/2603.15031) and [MuonClip Algorithm 1](https://arxiv.org/abs/2507.20534). The paired quotation continuation changes the training objective and update rule, not the decoder.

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

RMSNorm acts on each key across channels (ε = 10⁻⁶); the FP32 softmax runs across sources independently at each token. Values are unnormalized. The first attention reads `E` directly because a one-source softmax has zero query gradient. This leaves 11 attention mixers, 12 FFN mixers and one readout over `[E, B₁, B₂, B₃, B₄]`. The 24 queries and 24 gains contribute **36,864 parameters**.

**Step-zero equivalence.** With zero queries, each coefficient is `1/n`. At `r = 0` the multiplier is `n`, recovering the additive residual sum independently of source count. Without that factor, the initial residual scale would depend on block position. At training step $t$ (one-based), a fresh run uses $r=\min(1,(t-1)/R)$ with $R=\min(32,\text{warmup steps})$; runs initialized from a parent use $r=1$ immediately. Once queries move, the mixer need not reproduce the additive path.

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

Implementation: `student/model.py` (`Attention.forward`, `clip_qk`), `student/muon.py` (`polar`, `MuonClip.step`), `student/train.py` (`train`).

## Pinned continuation · choosing a sentence without penalizing shared text

`plain-control` and `tight-kl` start from the Foundation-005 DPO checkpoint (`base`). They use the same synthetic passage pairs with fixed and varied instructions, respectively. `main` starts from `tight-kl` step 10,000, but **the frozen reference remains `base`** for both predictions and parameters. These settings describe the pinned runs, not `unpinned-rep1` or Foundation DPO.

```mermaid
flowchart TD
    P[24 passages × two questions] --> S[Student: one teacher-forced forward]
    A[16 plain + 16 reworded anchors] --> S
    B[Frozen base] --> R[Plain prompts: greedy summaries and reference logits]
    R -->|Replay summary tokens| A
    S --> C[Weighted response CE]
    S --> D[First differing token: two directional margins per pair]
    S --> K[Language and summary KL]
    R -->|Aligned distributions| K
    C --> L[Joint loss]
    D --> L
    K --> L
    L --> U[Gradient cap → MuonClip → QK correction]
    U --> W[Restore tied table and pull body matrices toward base]
    B -->|Reference weights| W
```

**Task loss.** Let $y_i$ and $y_j$ be the two target token sequences for one passage, and $d$ their first unequal index, starting at zero. For each direction, gather $z_i$ from row $i$ at `prompt_len_i − 1 + d`. The questions differ, but the target prefix is identical. Both candidate tokens can therefore be scored under the same context in that row, without a negative-sequence forward.

$$
\Delta_i=z_i[y_i[d]]-z_i[y_j[d]],\qquad
L=L_{\rm CE}+\frac{0.25}{48}\sum_{i=1}^{48}\operatorname{softplus}(2-\Delta_i)
+\lambda_L K_L+\frac{\lambda_S}{2}(K_P+K_R).
$$

CE sums response-token losses with weights $(2,1.5,1.2,1,\ldots)$ and divides by the sum of weights across the batch. The softplus is a smooth penalty, not a hinge at two logits. Only the branch token gets an explicit contrast; CE still supervises the shared prefix and the entire suffix.

**Prediction anchors.** Each $K$ averages $D_{\rm KL}(p_{\rm base}\Vert p_{\rm student})$ over its own masked token positions. The 16 plain rows supply language positions from the answer offset up to the summary boundary ($K_L$) and summary positions ($K_P$). For the other 16 rows, `base` sees plain instructions and the student sees reworded instructions ($K_R$). Both follow the same precomputed greedy `base` summary, aligned by response offset rather than absolute position. The student forward covers 80 rows; the reference scores only the 32 plain anchor inputs.

**Parameter anchors.** The trainer disables MuonClip’s standard weight decay. After QK correction, copy `base`’s `embed.weight` back into the student, restoring both input lookup and output scoring. The table still contributes to global gradient clipping and accumulates momentum. For every other matrix, apply $W\leftarrow W+\min(1,\eta a)(W_{\rm base}-W)$. Gains and routing queries receive no such pull.

| Pinned run | Peak LR | $\lambda_L$ | $\lambda_S$ | $a$ | Selected step |
|---|---:|---:|---:|---:|---:|
| `plain-control` / `tight-kl` | 1.5e−4 | 3 | 2.5 | 2 | 12,000 / 10,000 |
| `main` cooldown | 2.5e−5 | 5 | 4.5 | 2.5 | 1,500 |

Selection maximizes mean plain and varied paired exact accuracy subject to development language KL ≤ 0.15 and **plain** summary KL ≤ 0.30. Reworded summary KL contributes to training but does not gate selection.

Sources: `robust005/train_hf_v5.py` (`first_divergence_indices`, `precompute_ref_summaries`, training loop and `run_eval`); [released run configurations](https://huggingface.co/MercuriusDream/reasoning_extraction/blob/a779fd254c76885e374852915760b19157df1f23/evaluation.json) (`candidates.*.meta.config`); [development traces](../../training.json); [checkpoint lineage](../foundation/15-replication.md).
