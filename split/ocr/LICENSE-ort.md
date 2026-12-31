ONNX Runtime Web (ort.js, ort-wasm.*) is Copyright (c) Microsoft Corporation, MIT License: https://github.com/microsoft/onnxruntime/blob/main/LICENSE
find.pack and read.pack come from PP-OCRv6 small by PaddlePaddle, Apache License 2.0 (see LICENSE.md). Both were changed: weights are stored as 8-bit numbers, and the output layer of read.pack keeps only Latin letters, digits and signs.
