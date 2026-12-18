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

## Timed story hooks in 4.3

Under On-screen text, enable Timed story hooks. Fill one to five rows. Each has a start time from the beginning and a duration, both in seconds with tenths supported. Blank or unchecked rows stay off. After generating speech, use Go to start to pause and inspect a hook. If two hooks overlap, the later one replaces the earlier one. For equal starts the higher numbered row wins.

The five hooks share the title position, size, colors and background opacity. Spoken captions remain independent. Save the project or download a new copy after editing. A project from 4.1 or 4.2 keeps its original opening hook in row one. Check timing again after changing the script or speed.

## Viewer-facing lines and compact hooks in 4.4

New projects start with only Hook 1 enabled inside Timed story hooks. Check another row to expand it. Unchecking a row hides the controls and keeps the text and timing for reuse. Existing populated hooks keep their saved state.

Use `B: [stand] [cta] [excited] Which would you choose?` to turn both characters toward the audience. The tag stays silent and out of captions. Facing returns to your normal setting after the line. Use `[walk]` on the next line to resume walking. The CTA tag alone leaves walking unchanged.

The speaker menu also has a CTA option for every line by that speaker. Auto uses confident delivery on a tagged CTA unless you provide a different mood. The CTA tag works with [happy], [curious] and the other delivery tags.
