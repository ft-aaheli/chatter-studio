# Offline English voices

Start Docker Desktop and the existing chatter-studio container on port 3000. From the project root on Windows, run `python install-english.py` with Python 3.11 or newer. The installer uses the existing NumPy and ONNX Runtime environment in Docker. It downloads approximately 98 MB once and verifies SHA-256 checksums before installing. It keeps the current server binding and the local neural.py. Save any open work before updating. Reload the studio with Ctrl+F5 after the speech check succeeds.

The new dropdown defaults to Heart and Michael. Try Fenrir or Puck for quicker responses and George for British English. Four youthful characters use synthetic blends of adult voices. The original Lessac voice and older synthesizers remain available. Hindi and Bengali continue through the existing backend.

The English pack uses the [Kokoro 82M v1.0 ONNX conversion](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) of [hexgrad/Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), Apache 2.0. Weights are downloaded from the publisher separately. The worker exposes the duration tensor in memory for mouth animation. The model runs locally with two CPU threads. Initial startup and long lines can take several seconds or more. Run `python tests/english.py` to exercise every new profile.

The installer copies the pack into the existing container and the local project. Restarting that container retains the update. If you recreate it from an older image, rerun the installer. A timestamped backup contains the prior server and player. Restore those two files to the project and container and restart to roll back.
