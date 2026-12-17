# Offline Hindi in Chatter Studio 3.5

The Hindi profiles share the quantized Kokoro 82M v1.0 model and the existing local speech worker. This update requires the earlier English pack and the running chatter-studio Docker container. The four new profiles add 2,088,960 bytes. The initial installation needs internet access. Voice generation and recording run offline.

Save your script. With Docker Desktop running, use PowerShell from the folder containing server.mjs and run `python install-hindi.py`. After the installation checks pass, refresh the studio with Ctrl+F5. If you recreate the container from an older image, run the installer again.

Choose a voice under **हिन्दी · India · Offline** for each character. Alpha and Beta are female. Omega and Psi are male. The previous English, Bengali and Hindi selections remain available. For the most predictable pronunciation, use Devanagari. The app does not transliterate Romanized Hindi. Start with 150–155 WPM. English stage directions stay outside the spoken text.

```text
A: [walk] [curious] अरे, इतनी जल्दी कहाँ जा रही हो?
B: [stand] [happy] चाय पीने। तुम भी चलोगे?
A: [excited] हाँ, बिल्कुल!
B: [walk] [happy] तो चलो!
```

The [Kokoro voice list](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md#hindi) lists these voices under Hindi. [ONNX Community](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/tree/1939ad2a8e416c0acfeecc08a694d14ef25f2231/voices) provides the profiles. The [Hindi phoneme mappings](https://github.com/hexgrad/misaki/blob/main/misaki/espeak.py) use the multilingual Kokoro conventions. Noto Sans Devanagari is distributed with its [SIL Open Font License](src/OFL-hindi.txt).
