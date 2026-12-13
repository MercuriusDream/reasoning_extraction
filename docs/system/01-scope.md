# What this system does

I’m mercuriusdream. I built Your Thoughts in AI for researchers who want to find participant statements in Anthropic’s public interviews or test whether a small language model selects evidence relevant to a question.

## Find a source passage

The local index covers only participant responses. A text query returns ranked passages with the original wording, language and location in the interview. Several hits can come from one interview. Treat the index and results as sensitive source material.

A separate extractor groups participant answers by question and records claims, actors, actions and conditions with references to the source turns. I excluded its unreviewed labels from student training.

## Run the student offline

The student is an English language model with 97.6 million parameters. It cannot search the index. Given an interview question alone, it generates a possible participant reply. Add a passage and it attempts a summary. With an explicit instruction, you can request an exact sentence or a quotation followed by a summary.

For a controlled test, submit the same short fictional passage twice, each time with a different question and no conversation history. Check that each quotation appears verbatim and answers its question. Avoid automated citation, decisions about individuals and attribution of generated replies to participants.

## Compare checkpoints

Foundation-001 through 005 name five research runs. All five downloadable checkpoints, or saved sets of model weights, derive from 005. I excluded interview transcripts from the release.

I trained the student to predict text from English interviews. In 005, two AI models supplied writing examples and judged competing responses. Compare the resulting `base` checkpoint with four revisions I trained further using only fictional passages, each paired with two questions targeting different sentences.

*Records: README.md, Run it and Purpose; docs/search.md; docs/model/intro.md, Your first conversation and What fits in a turn; website docs/model-card.md, Intended uses, How to use the model, Training data and procedure, Bias, risks and limitations.*
