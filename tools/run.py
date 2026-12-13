"""Run reasoning_extraction locally with the adjacent native_model.py. No network access.

Choose weights from the Foundation-005 checkpoint or one of its quotation branches.

The GGUF layouts require this decoder. Compressed matrices are expanded to FP32
before inference. Scaled E4M3FN uses SafeTensors plus an adjacent tokenizer.json.
"""
import argparse
from pathlib import Path

import torch
from safetensors.torch import load_file
from tokenizers import Tokenizer

from native_model import Config, Student

ROOT = Path(__file__).resolve().parent
ARCH = 'reasoning-extraction'
LEGACY_ARCH = 'foundation005'


def export_gguf(path, state, tokenizer, precision='f32'):
    from gguf import GGUFWriter
    if path.exists():
        raise FileExistsError(f'Refusing to replace {path}')
    writer = GGUFWriter(path, ARCH)
    # Preserve the published GGUF metadata for byte-for-byte reproduction.
    writer.add_name('Foundation-005 · native ' + ('FP32' if precision == 'f32' else precision.upper()))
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
        if tensor.ndim == 1 or precision == 'f32':
            writer.add_tensor(key, tensor.numpy())
        else:
            from gguf import GGMLQuantizationType as Type, quantize
            kind = Type[precision.upper()]
            data = q6_blocks(tensor) if precision == 'q6_k' else quantize(tensor.numpy(), kind)
            writer.add_tensor(key, data, raw_dtype=kind)
    try:
        writer.write_header_to_file()
        writer.write_kv_data_to_file()
        writer.write_tensors_to_file()
    finally:
        writer.close()


def q6_blocks(tensor):
    # gguf-py 0.19 reads but cannot write Q6_K. Use the GGML reference encoder.
    import ctypes as c
    from ctypes.util import find_library
    import os
    import numpy as np
    lib = os.environ.get('GGML_BASE_LIB') or find_library('ggml-base')
    if not lib:
        raise RuntimeError('For Q6_K export, set GGML_BASE_LIB to your trusted libggml-base shared library')
    encode = c.CDLL(lib).quantize_row_q6_K_ref
    encode.argtypes = (c.c_void_p, c.c_void_p, c.c_int64)
    encode.restype = None
    if tensor.ndim != 2 or tensor.shape[1] % 256 or tensor.dtype != torch.float32:
        raise ValueError('Expected FP32 matrix with rows divisible by 256')
    data = tensor.contiguous()
    packed = np.empty((data.shape[0], data.shape[1] // 256 * 210), dtype=np.uint8)
    encode(data.data_ptr(), packed.ctypes.data, data.numel())
    return packed


def export_fp8(path, state):
    from safetensors.torch import save_file
    if path.exists() or path.suffix != '.safetensors':
        raise ValueError('Choose a new .safetensors path')
    packed = {}
    for key, tensor in state.items():
        if tensor.ndim == 1:
            packed[key] = tensor
        else:
            scale = tensor.abs().max() / 448
            if not scale:
                scale = torch.ones(())
            packed[key] = (tensor / scale).clamp(-448, 448).to(torch.float8_e4m3fn)
            packed[key + '.scale'] = scale
    save_file(packed, path, metadata={'format': 'foundation005-scaled-e4m3fn'})


def load(path):
    if path.suffix != '.gguf':
        state = load_file(str(path), device='cpu')
        for key in list(state):
            if key in state and state[key].dtype == torch.float8_e4m3fn:
                scale = state.pop(key + '.scale')
                if scale.ndim or not torch.isfinite(scale) or scale <= 0:
                    raise ValueError('Expected one finite positive scale per matrix')
                state[key] = state[key].float() * scale
        return state, path.with_name('tokenizer.json').read_text(encoding='utf-8')
    from gguf import GGUFReader, GGMLQuantizationType as Type, dequantize
    reader = GGUFReader(path)
    architecture = reader.get_field('general.architecture').contents()
    if architecture not in (ARCH, LEGACY_ARCH) or len(reader.tensors) != 122:
        raise ValueError('Expected a reasoning-extraction GGUF produced by this runner')
    if any(t.tensor_type not in (Type.F32, Type.F16, Type.Q8_0, Type.Q6_K, Type.Q4_0) for t in reader.tensors):
        raise ValueError('Unsupported tensor encoding')
    state = {t.name: torch.from_numpy(dequantize(t.data, t.tensor_type).copy()) for t in reader.tensors}
    return state, reader.get_field(architecture + '.tokenizer_json').contents()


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
    parser.add_argument('--model', type=Path, default=ROOT / 'model.safetensors',
                        help='path to a GGUF or SafeTensors file (default: model.safetensors beside this script)')
    output = parser.add_mutually_exclusive_group()
    output.add_argument('--export-gguf', type=Path, help='write a custom GGUF; requires gguf==0.19.0')
    output.add_argument('--export-fp8', type=Path, help='write scaled FP8 SafeTensors; keep tokenizer.json alongside')
    parser.add_argument('--precision', choices=['f32', 'f16', 'q8_0', 'q6_k', 'q4_0'], default='f32')
    parser.add_argument('--question', default='What did the participant say about Friday?')
    parser.add_argument('--passage', default='We added automated tests after a bad release. Reviews still take most of Friday.')
    args = parser.parse_args()
    torch.set_num_threads(min(torch.get_num_threads(), 4))
    state, text = load(args.model)
    model = Student(Config()).eval()
    model.load_state_dict(state, strict=True, assign=True)
    tokenizer = Tokenizer.from_str(text)
    if args.precision != 'f32' and not args.export_gguf:
        parser.error('--precision requires --export-gguf')
    if args.export_fp8:
        export_fp8(args.export_fp8, state)
        return
    if args.export_gguf:
        export_gguf(args.export_gguf, state, text, args.precision)
        return
    answer, stopped = generate(model, tokenizer, 'Quote the exact sentence that answers this: ' + args.question, args.passage)
    print(answer)
    if not stopped:
        print('[Unfinished: generation reached 64 tokens.]')
    elif not answer or answer not in args.passage:
        print('[No exact match in passage.]')


if __name__ == '__main__':
    main()
