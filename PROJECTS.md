# Editable projects in Chatter Studio 4.1

Give the scene a name above the stage. **Save project** or **Ctrl+S** saves the current version in the browser on this device. To update it, keep the name. To make another version, change the name before saving.

To continue later, start the studio, return to the same browser profile at http://127.0.0.1:3000, choose a name in **Saved projects**, then click **Open**. Edit directly in the usual controls. Choose **Generate & play** to rebuild the speech and **Record scene** to make a new video.

## Keep an independent backup

Choose **Download copy** or **Ctrl+Shift+S** to download a portable `.chatter` file. Store it alongside the exported video and use **Open file** to load it in Chatter Studio. Each download creates a separate copy. After more edits, download a new copy. A downloaded video alone cannot restore a project.

The browser library uses IndexedDB. Clearing site data, switching browser profiles or changing the address or port can make that library unavailable. Private browsing may discard local saves. Use the portable file for long-term storage or transfer to another computer.

## What travels with the project

- Both conversation and solo scripts, including movement and emotion tags.
- Voice selections, delivery controls, pace and lip anticipation.
- Built-in or uploaded characters, size, placement, mouth alignment and cover settings.
- Stage framing, walking background, uploaded scenery, captions and opening hook styling.

The file contains your original images and dialogue in readable form. Keep it private if they are sensitive. The receiving installation must have compatible speech models. Generated audio, video and the playhead are excluded. If a selected voice is unavailable, the studio displays a warning and uses an available voice.
