"""Serve reasoning_extraction locally over MCP stdio (Python 3.12).

Choose weights from the Foundation-005 checkpoint or one of its quotation branches.

Install the runner dependencies and the official Python SDK (mcp>=1.10,<2).
Keep run.py and native_model.py beside this file. Launch from a stdio client:

    python3.12 lm_tool.py --model model.safetensors

Keep tokenizer.json beside the weights, or supply one of the native GGUF files
instead. Call extract_quote with an unprefixed question and a plain-text passage.
The prompt, including the instruction and markers, must fit in 192 tokens.
"""
import argparse
import logging
from pathlib import Path

import torch
from mcp.server.fastmcp import FastMCP
from pydantic import BaseModel
from tokenizers import Tokenizer

from native_model import Config, Student
from run import generate, load


class QuoteResult(BaseModel):
    quote: str | None
    literal_substring: bool
    stopped: bool


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--model', type=Path, required=True, help='path to a GGUF or SafeTensors file')
    args = parser.parse_args()

    # SDK diagnostics can include request arguments, even on validation errors.
    logging.disable(logging.CRITICAL)
    torch.set_num_threads(min(torch.get_num_threads(), 4))
    state, text = load(args.model)
    model = Student(Config()).eval()
    model.load_state_dict(state, strict=True, assign=True)
    tokenizer = Tokenizer.from_str(text)
    server = FastMCP('reasoning_extraction')

    @server.tool()
    def extract_quote(question: str, passage: str) -> QuoteResult:
        """Return a quote only if generation stopped and the passage contains it verbatim.

        These checks do not establish that the quote answers the question.
        """
        prompt = 'Quote the exact sentence that answers this: ' + question
        answer, stopped = generate(model, tokenizer, prompt, passage)
        literal = bool(answer) and answer in passage
        return QuoteResult(
            quote=answer if literal and stopped else None,
            literal_substring=literal,
            stopped=stopped,
        )

    server.run(transport='stdio')


if __name__ == '__main__':
    main()
