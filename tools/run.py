"""Run Foundation-005 locally with the adjacent native_model.py. No network access.

The optional lossless GGUF is a custom Foundation-005 container for this runner,
not a llama.cpp model. It includes the original tokenizer and all 122 FP32 tensors.
"""
import argparse
from pathlib import Path

import torch
from safetensors.torch import load_file
from tokenizers import Tokenizer

from native_model import Config, Student

ROOT = Path(__file__).resolve().parent
ARCH = 'foundation005'


def export_gguf(path, state, tokenizer):
    from gguf import GGUFWriter
    if path.exists():
        raise FileExistsError(f'Refusing to replace {path}')
    writer = GGUFWriter(path, ARCH)
    writer.add_name('Foundation-005 · native FP32')
    writer.add_context_length(256)
    writer.add_embedding_length(768)
    writer.add_block_count(12)
    writer.add_head_count(12)
    writer.add_feed_forward_length(2048)
    writer.add_uint32(ARCH + '.layers_per_block', 3)
    writer.add_string(ARCH + '.tokenizer_json', tokenizer)
    for key, tensor in state.items():
        if tensor.dtype != torch.float32:
            raise ValueError('Expected original FP32 tensors')
        writer.add_tensor(key, tensor.numpy())
    try:
        writer.write_header_to_file()
        writer.write_kv_data_to_file()
        writer.write_tensors_to_file()
    finally:
        writer.close()


def load(path):
    if path.suffix != '.gguf':
        return load_file(str(path), device='cpu'), path.with_name('tokenizer.json').read_text(encoding='utf-8')
    from gguf import GGUFReader, GGMLQuantizationType
    reader = GGUFReader(path)
    if reader.get_field('general.architecture').contents() != ARCH or len(reader.tensors) != 122:
        raise ValueError('Expected a Foundation-005 GGUF produced by this runner')
    if any(t.tensor_type != GGMLQuantizationType.F32 for t in reader.tensors):
        raise ValueError('Only the lossless FP32 layout is supported')
    return ({t.name: torch.from_numpy(t.data.copy()) for t in reader.tensors},
            reader.get_field(ARCH + '.tokenizer_json').contents())


@torch.inference_mode()
def generate(model, tokenizer, question, passage):
    query = tokenizer.encode(question).ids
    context = tokenizer.encode(passage).ids
    ids = [1, *query, 2, *context, 3]
    if len(ids) > 192 or any(t < 5 for t in query + context):
        raise ValueError('Use plain text without special markers and at most 192 prompt tokens including markers')
    output = []
    for _ in range(64):
        logits = model(torch.tensor([ids + output]))[0, -1, 4:]
        token = int(logits.argmax()) + 4
        if token == 4:
            break
        output.append(token)
    return tokenizer.decode(output).strip(), len(output) < 64


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--model', type=Path, default=ROOT / 'model.safetensors')
    parser.add_argument('--export-gguf', type=Path, help='write a custom lossless GGUF; requires gguf==0.19.0')
    parser.add_argument('--question', default='What did the participant say about Friday?')
    parser.add_argument('--passage', default='We added automated tests after a bad release. Reviews still take most of Friday.')
    args = parser.parse_args()
    torch.set_num_threads(min(torch.get_num_threads(), 4))
    state, text = load(args.model)
    model = Student(Config()).eval()
    model.load_state_dict(state, strict=True, assign=True)
    tokenizer = Tokenizer.from_str(text)
    if args.export_gguf:
        export_gguf(args.export_gguf, state, text)
        return
    answer, stopped = generate(model, tokenizer, 'Quote the exact sentence that answers this: ' + args.question, args.passage)
    print(answer)
    if not stopped:
        print('[Unfinished: generation reached 64 tokens.]')
    elif not answer or answer not in args.passage:
        print('[No exact match in passage.]')


if __name__ == '__main__':
    main()
