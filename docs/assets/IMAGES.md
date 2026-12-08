# Project images

These illustrations explain the idea behind Renewal Engine. They are drawings, not screenshots: none of them shows a working interface or a measured result.

| File | Used for | Alt text |
|---|---|---|
| `cover.png` | Cover (Tanduna position 0, README header) | Two machines, one lit amber and one teal, take the same stream of inputs and produce matching outputs joined by measuring lines. |
| `pipeline.png` | How it works | Four stations in a row: a net catching signals, a robot arm swapping one small part, two side-by-side chambers with identical waveforms, and a report panel with one coral row. |
| `fault-check.png` | The planted-fault check | Two identical teal machines; one holds a single swapped coral part and a beam from above lands exactly on it. |
| `report-mock.png` | The review report | A floating dark window with two columns of matching amber and teal rows and one coral row that differs. |

## How they were made

- **Tool:** OpenAI Codex CLI, built-in `image_gen` tool, run with the `gpt-6.2-astra` model on 2026-12-08.
- **Post-processing:** center-cropped to 16:9 and resized to 1920×1080 with Python Pillow. No other edits.
- **Rules:** no text, letters or numbers, no people, no logos, brands or real products. Each image was checked for baked text after generation.
- **Prompt:** each image's prompt is the shared paragraph, one blank line, then its own paragraph.

### Shared paragraph

> Wide 16:9 isometric technical illustration. Deep navy (#0E1A2B) ground, matte slate-blue structures, soft shadows, subtle grain, fine blueprint lines and generous negative space. Warm amber denotes baseline, cool teal denotes candidate, coral is reserved for a detected difference. Keep the whole subject inside the central 75% of the frame height. No text, letters, numbers, glyphs, logos, brands, people or photorealism.

### cover.png

> Two parallel machines on a navy plane. A single stream of luminous packets forks into identical inputs for an older amber-lit machine on the left and its teal-lit replica on the right. The two output tracks run parallel, carrying the same sequence of shapes. Fine measuring lines join corresponding packets. Everything matches. Use no coral.

### pipeline.png

> One continuous diagram, four stations in a horizontal sequence. First a mesh net catches glowing packets. Second a robotic arm replaces one small insert in a mechanism. Third, a wide platform carries two separate short instruments NEXT TO EACH OTHER at the same height, amber chamber on the left and teal chamber on the right, with identical waveforms on their front faces. Both instruments rest directly on the platform. Fourth a report panel shows green horizontal bars and exactly one short coral bar. Leave clear gaps between stations and link them with a fine conduit.

### fault-check.png

> Two identical teal-lit machines stand side by side in the same orientation. Both have an exposed socket on top. The left socket holds a teal insert, the right holds a single swapped coral insert. A narrow pale scanning beam from above lands precisely on the coral insert. Match every other component and light.

### report-mock.png

> A single floating dark terminal-style window at a slight isometric angle, close enough to compare individual rows. Two aligned columns of abstract horizontal bars, amber left and teal right. On matching rows, paired green slivers form a check-like silhouette through negative space. One differing row has a single short coral segment. Blank title bar, no icons or readable text.

The older concept image in `assets/vision-concept.png` predates this set; see `assets/README.md`.
