#!/usr/bin/env bash
# Fetch the open Kokoro voice model (Apache 2.0, about 350 MB) into .cache/models.
set -euo pipefail
cd "$(dirname "$0")/.."; mkdir -p .cache/models
base=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
for pair in kokoro-v1.0.onnx:kokoro.onnx voices-v1.0.bin:voices.bin; do
  out=.cache/models/${pair#*:}; [ -s "$out" ] || { curl -fL --retry 4 -o "$out.part" "$base/${pair%%:*}" && mv "$out.part" "$out"; }
done
echo "Voice model ready."
