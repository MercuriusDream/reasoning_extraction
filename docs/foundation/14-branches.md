# 005 · What happened after preferences

The Foundation-005 preference checkpoint met my target for improvement in writing, though 77 of its 96 summaries failed. In a separate test, exact quotations fell from 66 in 128 attempts to zero when I reworded the request.

## What counted as usable writing

Before summary training I reserved 96 English interviews. I compared two summaries of each short answer. One came from 003 SFT, trained on examples through supervised fine-tuning. The other came from 005 DPO, which also learned from pairs of preferred and rejected answers through direct preference optimization.

Two AI judges, Flash and Inkling, saw the question, the answer and the anonymous summaries in both orders. A usable summary had to preserve the main point, its scope and any qualifications without adding unsupported claims. I scored each summary separately and required all four approvals. Four summaries failed screening, three because they were unfinished. I showed blanks in their place, counted them as failures and kept every interview in the test.

On 19 interviews, 005 alone passed. On one, 003 alone passed. They never passed together. Of the 76 interviews where both fell short, the judges unanimously rejected both summaries on 46. On the other 30, the verdicts were mixed.

I’d required a gain of at least ten percentage points and a p-value below 0.05 on the exact McNemar test. The gain was 18.75 points. On the 20 interviews where only one model passed, how likely was a split at least as uneven as 19 to one if either model had an equal chance of winning? The two-sided p-value was 0.0000401.

The 384 ratings gave me 96 comparisons. Across both judges, verdicts held up after the order swap in 165 of 192 checks. Both judges had supplied training examples. No human rated the summaries.

## What I could check word for word

The blind comparison spans several stages. I can’t credit preference training alone for the gain. On 128 separate, held-out answers I compared 005 immediately before and after that step. I measured the longest sequence of words each summary shared with one teacher’s version, allowing gaps and accounting for both lengths. This overlap score, ROUGE-L F1, fell from 0.3665 at 005 SFT to 0.3250 at 005 DPO. A good paraphrase can score poorly.

For quotations I checked the answer directly. The model could freely generate up to 64 tokens, or pieces of text. It had to stop after copying 6 to 18 consecutive words, preserving capitalization, punctuation and internal spacing. I trimmed only the outside whitespace.

DPO passed 66 of 128 ordinary requests and none of the 128 reworded ones. The drop came earlier. After midtraining, when 005 practiced copying and selecting text, it passed 75 reworded requests. After supervised fine-tuning it passed none.

## Two ways to reward copying

I started two experiments independently from 005 DPO. Both used the same 4,096 training interviews. Training was online: the current model tried each request eight times, and I compared the reward for each attempt with the average for the other seven. A program scored each attempt.

The `locate` branch had to copy three words immediately before or after a cue. It could choose any displayed word at each step. Half the reward came from getting individual positions right and half from getting the whole sequence right.

On each of 512 held-out passages I asked about two cues in both directions. DPO got 41 of 2,048 requests right, the locator 467. Each passage had four different correct answers. Repeating one of them four times would earn 25%, above the locator’s 22.8%. It got both directions right for just 46 of 1,024 cues. It never got all four requests right on one passage.

The `quote` branch could use its entire vocabulary. A correct beginning could earn partial credit during training. Each of the same 512 held-out interviews got two requests: any exact excerpt of 6 to 18 words, and 6 to 10 words starting at a specified point inside the answer. I allowed 32 decisions and scored untrimmed text, so I kept these results separate from the writing test.

The branch passed 391 ordinary requests and 97 interior ones, up from DPO’s 250 and 11. That’s 488 out of 1,024 against DPO’s 261. Copying the first eight words every time scored 512, solving every ordinary request and missing every interior one. Rewording the interior requests cut the branch’s 97 successes to 50.

## Where I stopped the base release

Back on the 128-answer writing test, `quote` raised exact copies from 66 to 96 on ordinary requests and from zero to 20 on rewordings. When I asked for a quote and summary on separate lines, correctly formatted replies fell from 111 to 98. Yet replies that met the format and contained an exact quote doubled from 34 to 68.

Of the 96 ordinary successes, 61 began at the first word, up from 14 of 66. Exact matches with the 127 available teacher selections fell from 17 to 10. Several excerpts could be defensible, so I checked what happened when the question changed.

I asked two questions about each of 64 fictional passages. The quote branch gave identical replies on 60 pairs. Of 128 requests, 99 yielded literal excerpts and only 47 also picked out the requested detail without including the competing one. All 47 came when the requested detail appeared first. A simple rule matching cue words answered both questions on every passage. The branch never did.

I kept `base` at 005 DPO, the version the judges had actually reviewed. Both branches improved at their own exercises. Neither gave me reliable control over which words the model would bring back when I changed the question.

*Records: FOUNDATION-005.md · What changed, Evaluation design; research.md · Literal evidence, Locating a span, Free quotation; measurements005.json · blind, comparisons, decoders, locate, quote, relevance.*
