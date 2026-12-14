#!/bin/sh
set -eu
cd "$(dirname "$0")"
verify() {
  echo "5efe09e69902187827af646e1a6e9d269dee769f9877d17b16b1b46eeaaf019f  $1" | sha256sum -c -
}
if [ ! -f models/voice.onnx ]; then
  curl --fail --location --retry 3 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/lessac/medium/en_US-lessac-medium.onnx' -o models/voice.onnx.part
  verify models/voice.onnx.part
  mv models/voice.onnx.part models/voice.onnx
fi
verify models/voice.onnx
python3 prepare.py
