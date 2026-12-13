# A pilot for the extractor

In one run, 35 of 36 answers passed my automated checks, the best result in the pilot. Yet AI reviewers credited that same run with recovering just 26.7% of the claims on their checklist, the worst result of the three.

## Four interviews, three runs

The public interview file for Anthropic’s *Your thoughts on AI* is roughly sorted by language. Rather than take the first four interviews, I used reservoir sampling, which gives every interview an equal chance of selection in one pass through the file. I drew two whole interviews in English, one in French and one in Japanese. I also used these four to debug the extractor, so the results describe what I could get working on familiar material.

I gave the system two jobs. First it had to find where each main question began, using only the interviewer’s side of the conversation. I counted the participant’s reply and any replies to follow-ups as one answer. For each answer, I then gave the model just those participant turns and asked for a set of frames. Each frame had to describe one claim in compact notation and point back to the turns offered as evidence.

I ran Qwen4 35B A3B in two different software setups and Inkling 2 Mini 26B in a third. All three runs and all three sets of AI annotations grouped the participant turns exactly the same way for all 36 answers. I couldn’t check those groupings against the published topic tags because the tags don’t say which turns belong together.

## What the clock counted

I ran one model at a time on an R9700 graphics card. I timed each run from when the server was ready until the extractor saved its last result. That left model loading and the subsequent review outside the timings.

With the vLLM server, Qwen processed four interviews at once in 24.6 seconds. Running Qwen through llama.cpp with Vulkan, one interview at a time, took 115.3 seconds. Inkling ran four at once on vLLM and took 453.8 seconds. The setups also differed in how they stored the models and generated text, so I couldn’t isolate the effect of running interviews in parallel.

Why did Inkling take so long? I divided the number of generated tokens, the small units of text a model works with, by the elapsed time including retries. The faster Qwen averaged 516.7 tokens per second. Inkling managed 230.0, ahead of Vulkan Qwen’s 153.7. But Inkling logged 104,369 generated tokens against Vulkan Qwen’s 17,725. The models also split text into tokens differently.

Inkling’s server counted internal processing against the same allowance as the final answer. My initial limit of 768 tokens for finding question boundaries yielded no final answers at all. The timed Inkling run allowed 6,144 tokens for that step and 8,192 per answer for extraction.

## Where the rejected answers went

My software checked each answer record as a whole. Could it read the output? Did the frames follow the grammar I’d specified? Did each citation point to a participant turn in that answer? When the model supplied evidence for a category or a linguistic feature, did the quoted words appear exactly in the source?

When a record failed, I gave the model the validation error and asked it to try again. The faster Qwen run went from 25 of 36 answers passing on the first try to 34 after retries. Vulkan Qwen went from 20 to 32, and Inkling from 26 to 35. That left two, four and one rejected answer records respectively. I saved those failures separately. The integrity check could pass with rejections as long as every record was accounted for.

All 461 accepted frames pointed to turns in the right answer. A model could still pass that check while reversing the meaning of a statement or crediting it to the wrong person.

## Reading in both directions

For a human check, I’d need someone to annotate whole interviews independently, including the answers the extractor missed. I had no human labels for this pilot. AI models did both the annotation and the judging.

Two AI readers independently annotated each interview. Across all four interviews, one set of annotations contained 218 frames and the other 208. A third reader for each interview helped reconcile the two sets into a checklist of 215 claims before seeing the extractor’s output. Two more AI reviewers per interview then saw the source, the checklist and the three runs under rotating aliases. They could credit a paraphrase or recognize one claim spread over several frames.

I averaged the two judgments in each direction. Starting from the output, what share of each run’s frames did the cited turns support? The faster Qwen scored 70.8% on 190 frames, Vulkan Qwen 74.4% on 162 and Inkling 68.3% on 109.

Starting from the checklist, what share of the 215 claims survived? Both Qwen runs reached 36.3% coverage and Inkling reached 26.7%. Every claim in a rejected answer counted as missing. The reviewers could share blind spots, so I can only put a number on what the extractor missed relative to their checklist.

One gap was especially hard to interpret. In the checklist, 36 of the 215 claims fell inside explicit conditions or loops. Across all three runs, I got zero such structures. A loop applies one statement repeatedly. The annotators sometimes used one to group a list of examples. Writing out each example separately could preserve the meaning perfectly well. Dropping a condition that limits when a claim holds could change it entirely. My counter gave me the same zero either way.

*Records: PILOT.md · Results, Comparison design, Serving measurements; RUNBOOK.md · Reproduce a bounded experiment, Interpretation and review; README.md · Validation rules; metrics.json · counts.*
