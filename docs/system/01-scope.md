# What this system does

I’m mercuriusdream. I built Your Thoughts in AI for researchers who want to find participant statements in Anthropic’s public interviews or test whether a small language model selects evidence relevant to a question.

## Find a source passage

The local index covers only participant responses. A text query returns ranked passages with the original wording, language and location in the interview. Several hits can come from one interview. Treat the index and results as sensitive source material.

A separate extractor groups participant answers by question and records claims, actors, actions and conditions with references to the source turns. I excluded its unreviewed labels from student training.

## Run the student offline

The student, `reasoning_extraction`, is a 97.6M-parameter English model. It cannot search the index. Given an interview question alone, it generates a possible participant reply. Add a passage and it attempts a summary. With an explicit instruction, you can request an exact sentence or a quotation followed by a summary.

For a controlled test, submit the same short fictional passage twice, each time with a different question and no conversation history. Check that each quotation appears verbatim and answers its question. Avoid automated citation, decisions about individuals and attribution of generated replies to participants.

## Compare checkpoints

Foundation-001 through Foundation-005 label checkpoints of the same model. A run can save weights at many steps. For example, I used 002’s supervised checkpoint at step 48 for 003.

All five Hub branches derive from 005. For `base`, I trained on English interviews with writing examples and judgments from two AI teachers. For the other four variants I continued on fictional passages alone, each with two questions targeting different sentences. I released no transcripts.

*Records: README.md, Run it and Purpose; docs/search.md; docs/model/intro.md, Your first conversation and What fits in a turn; website docs/model-card.md, Intended uses, How to use the model, Training data and procedure, Bias, risks and limitations.*
