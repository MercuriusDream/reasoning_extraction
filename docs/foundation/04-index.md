# Two ways to find a reply

A passage that comes in 61st twice can beat the best match in my keyword index. The arithmetic rewards finding the same stretch of a reply by two different routes.

## What counts as a match

My search engine runs locally on Apple Silicon, separate from my interview model, `reasoning_extraction`. I can type words I expect someone to have used or describe an idea in my own words. The engine looks for both matching terms and similar meanings.

The public release contains 187,098 interviews across 82 language codes. If I indexed each conversation as a whole, I could get a match on the strength of a question the interviewer asked. Even a close match might tell me very little about the reply.

I indexed each nonempty participant reply on its own. I split long replies every 480 tokens, the units of text the model reads. To preserve the original wording, I cut the text at the character where the next token began. I saved each passage in a SQLite database with its turn number and starting character position within the reply.

The cuts leave no overlap. A qualification at the end of a sentence can land in the next passage, out of sight of both searches when they score the first one. And a short reply that depends on the question for its meaning can be hard to find at all. Keeping the interviewer out of the index costs me some context.

## Looking for an idea

I used EmbeddingGemma to turn each passage into a vector, a list of 768 numbers. The model gets a different prefix for a search query than it gets for a passage. The aim is to put a query close to passages that answer it, even when the wording differs. I measure closeness by how nearly the vectors point in the same direction.

I counted the passages from the size of the completed vector file. Each stored number takes two bytes, so each vector takes 1,536 bytes. Dividing the file size by that figure gave me 3,023,595 passages. That’s about 4.64 GB of vectors alone, before the text or the structure I use to search them.

To get a shortlist, I use just the first 256 numbers of each vector. USearch stores a compact version of these numbers, one byte apiece, in a graph that links nearby passages. A search follows links through that graph to find up to 200 likely neighbours. It’s an approximate search: a closer passage can escape the shortlist.

For each candidate I go back to the file, read all 768 numbers and calculate the similarity again using 32-bit arithmetic. I keep up to 100 passages. This second pass can correct the order of the shortlist. It can’t bring back a passage the graph left out.

I tested the second pass with three artificial passage vectors. Their first 256 numbers were identical. At the 501st position, the query and one passage had positive values. The other two passages had negative values. The full comparison broke the three-way tie and put the matching passage first.

## Looking for words

The other route asks which passages contain any of the terms I typed. I pick out runs of letters and numbers, quote each separately and join them with `OR`. If there are no terms, I skip this search.

SQLite’s full-text search engine, FTS5, ranks matches using a formula called BM25. A rare word generally carries more weight than a common one. The formula also considers passage length and how often the word appears within the passage. I keep up to 100 matches.

That gives a distinctive word a route into the final results even if the vector search missed it entirely. It also means typing several words in order doesn’t require them to appear together. Even quotation marks I type around a phrase disappear when the software picks out the individual terms.

There’s another limit across those 82 language codes. I use SQLite’s default Unicode rules for finding word boundaries. I don’t supply language-specific rules to separate words in continuous text or reduce related forms to a common stem. A word I can pick out by eye inside a longer run of text may never get its own entry in the keyword index.

## Where the lists meet

Both searches need the same set of passages, even when I’m still building the index. I save a snapshot of the graph after the first 64 interviews, roughly every 1,024 interviews after that and at the end. I limit keyword results to passages in the latest snapshot. A new reply can already be in SQLite and still be invisible to both searches.

I combine the two lists by position, a method called reciprocal rank fusion. Each appearance earns a passage `1 / (60 + rank)`, counting from first place. This saves me having to decide what score for matching words should equal a given angle between two vectors.

First place on the keyword list alone earns `1 / 61`. Place 61st on both lists and the sum is `2 / 121`, just a little higher. At 62nd on both lists it’s an exact tie. The agreement has to be about the very same passage. If the two searches find adjacent pieces of one long reply, each piece keeps its own score.

I return up to 20 passages. Several can come from one interview, even from one turn. If a passage ends in the middle of a thought, I use its starting character position to find it in the original reply and read across the cut.

*Records: 01-search.html · How I indexed participants’ replies; search.md · Local interview search (Apple Silicon); search.py · Encoder, build, search, rrf; test_search.py · FakeEncoder, test_resume_and_rerank.*
