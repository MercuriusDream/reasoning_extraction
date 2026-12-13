# Failures and privacy

A verbatim excerpt can answer the wrong question. A summary can invent details or omit a qualification. Check each citation against the full passage for exact wording and support for the claim.

## Where extraction fails

In the blind test, I paired each fictional passage with two questions requiring different sentences. On 1,168 of 1,536 requests, `main` copied 6–18 consecutive words exactly. Of those excerpts, 347 answered the other question and 104 answered neither. All 451 errors passed the copying check.

## What the memorization check covered

I sampled 762 training pairs and 762 held-out pairs for `base`, the parent model. Each question and the first 40 answer tokens (units of text) had to fit in one 256-token window. I verified that each training window contributed to 005 language training and excluded repeated 40-token openings across both groups.

I supplied the full question and first eight answer tokens. For the next 32 positions, I compared the most likely allowed token with the actual token given the correct text so far. I counted consecutive matches until the first error. Three training answers and seven held-out answers matched at least four tokens. The longest runs were six and five tokens, respectively.

This check leaves `main`, earlier training data, other opening lengths and randomized generation untested. No formal privacy guarantee limits any individual’s influence on the model.

## Handling sensitive material

Screening can miss sensitive details. I sent screened excerpts and candidate responses to external model providers during training. I excluded transcripts and individual predictions from the release. Treat the weights as potentially sensitive.

Use invented examples. Keep identifying details out of prompts and publications. Never try to identify or contact participants, attribute generated words to them or use outputs to make decisions about people.

*Records: research.md (edition 005), A bounded continuation test and What remains exposed; 11-privacy.html, How I checked for copying; model-card.md, Controls and failure modes and Bias, risks and limitations.*
