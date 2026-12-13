# Representing the weights

I use FP32 as the reference and count the bits needed to reconstruct a matrix, including any shared scales. These rates apply to complete blocks. They exclude file headers, alignment padding and parameters stored in other formats. The precision of the stored weights does not specify the precision of arithmetic during inference.

FP32 assigns each weight one sign bit, eight exponent bits and 23 fraction bits. FP16 uses one, five and ten, respectively. Rounding to FP16 halves storage from 32 to 16 bits per weight and reduces both precision and exponent range. Neither format needs a shared scale.

## Block quantization

I derive the following rates from the [GGML block definitions](https://github.com/ggml-org/ggml/blob/4b326040f9303c302abf1ab9703261be2286b167/src/ggml-common.h#L194-L368). The nominal bit widths exclude scales, which are themselves rounded.

**Q4_0** packs 32 codes into 16 bytes and adds a two-byte FP16 scale. That gives 18 × 8 / 32 = 4.5 bits per weight. The [reference encoder](https://github.com/ggml-org/ggml/blob/4b326040f9303c302abf1ab9703261be2286b167/src/ggml-quants.c#L110-L142) divides the signed weight of greatest magnitude by −8. Decoding subtracts eight from each code and multiplies by the stored scale. The levels run from −8 through 7 before scaling, so the two endpoints differ in magnitude.

**Q6_K** packs 256 six-bit codes into 192 bytes. Each group of 16 weights has a signed one-byte scale. All 16 groups share a two-byte FP16 multiplier. The [decoder](https://github.com/ggml-org/ggml/blob/4b326040f9303c302abf1ab9703261be2286b167/src/ggml-quants.c#L1879-L1979) subtracts 32 from each code and multiplies the result (−32 through 31) by both factors. The cost is (192 + 16 + 2) × 8 / 256 = 6.5625 bits per weight.

**Q8_0** stores 32 signed bytes and one FP16 scale, or 34 × 8 / 32 = 8.5 bits per weight. The [reference encoder](https://github.com/ggml-org/ggml/blob/4b326040f9303c302abf1ab9703261be2286b167/src/ggml-quants.c#L273-L296) divides the largest absolute weight by 127 and rounds the normalized weights to integers. It uses −127 through 127, leaving −128 unused.

## Scaled floating point

I stored [FP8 E4M3FN](https://onnx.ai/onnx/technical/float8.html#e4m3fn-and-e5m2) matrices in SafeTensors, separately from GGUF. One sign bit, four exponent bits and three fraction bits give unevenly spaced values, with no infinities and a [maximum finite magnitude of 448](https://arxiv.org/abs/2209.05433). For each nonzero tensor, I divided its maximum absolute weight by 448 to obtain its scale. An all-zero tensor can use a unit scale. I divided weights by the scale before rounding and multiplied by it on decoding. With one FP32 scale per tensor of N weights, the cost is 8 + 32 / N bits per weight.
