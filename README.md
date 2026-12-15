# Chatter Studio

Create a solo cartoon or a two-character conversation in the browser. Drag and resize each actor, choose voices, upload a backdrop and record a clip with synchronized speech.

## Local setup

Tested on Debian 13 x86-64. Install Node.js 22 or later with npm, Python 3 with NumPy, curl, libflite1, libonnxruntime.so.1.21 and FFmpeg with the rubberband filter. The neural code uses the ONNX Runtime 1.21 C API directly.

```sh
npm ci
npm run setup-model
npm start
```

Open http://127.0.0.1:3000 in Chrome or Edge. The model setup script checks the Lessac voice checksum and exposes the timing tensor. To use an existing backup, copy studio/models/voice.onnx into models/ before setup. For basic offline synthesis without the model, select Classic for both actors.

## Make a scene

Enter one turn per line, up to 450 characters each.

```text
A: Did you hear about the restaurant on the moon?
B: Great food, no atmosphere!
```

Choose Video size before positioning actors. Use Preview voice or Play to listen. Record scene starts at the beginning. In Chrome and Edge with WebCodecs the export preview runs silently at encoding speed. The saved WebM includes speech at normal speed and 30 frames per second. Stop export saves a partial clip. Browsers without VP8 and Opus encoding use real-time capture, which may drop frames. Keep the tab visible and download before leaving. Uploaded images and scene edits are session-only.

## Implementation and limits

- src/ contains the SVG rigs, playback, timing and MediaRecorder integration. Flat images use a positioned mouth overlay.
- server.mjs serves a single-user local app. Speech generation blocks other requests while synthesizing.
- neural.mjs and neural.py use eSpeak phonemes and Piper Lessac. Male and child presets apply effects to one adult voice. Hindi and Bengali neural options approximate pronunciation with a US voice.
- voice.py uses CMU Flite. Classic voices use eSpeak NG.
- tests/ contains Python Playwright checks for a running server with /usr/bin/chromium. Run python3 tests/voices_size.py for the character size and voice test.

Model weights, recordings, installed dependencies and native libraries are excluded. Review the [Lessac model card](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/lessac/medium), eSpeak NG GPL terms and Flite terms before redistribution.

## Walk & Talk

Pogo and Riff walk with the dialogue clock. Enable Walk & talk and Body movement. Uploading a background replaces the scrolling park with a fixed image. This recovery branch reconstructs the walking update from the development session. Install the dependencies and run the model setup above before using neural speech.

The browser bundles webm-muxer 5.1.4 under its MIT license at the end of src/app.js to work offline with the existing server. To check all six export sizes with the server running, install Python Playwright, Chromium and FFmpeg, then run `python tests/video.py`. Set CHROMIUM to the browser executable and STUDIO_URL to the server URL if needed.
