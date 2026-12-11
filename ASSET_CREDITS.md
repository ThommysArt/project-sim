# Asset provenance

## Aster Works artwork

The map and four workshop robots were generated for ASPEn on 25 November 2026 with the built-in OpenAI image generation tool. No former game assets were supplied as reference images. The map uses a new rectangular workshop layout; the robots have separate monitor heads, articulated limbs, tool aprons and boots.

| Asset | Use |
| --- | --- |
| `public/assets/aster-works.png` | Original 1536 by 1024 overhead workshop, rendered at 3× world scale |
| `public/assets/robot-{cyan,red,yellow,lime}.png` | Four transparent robot cutouts, extracted from the generated sheet and resized to 320px tall |
| `public/assets/aster-layout.json` | Authored floor rectangles, room bounds and station coordinates |
| `public/assets/navigation.json` | Walkability grid generated from that layout |

The sprite filenames retain color keys for application compatibility. Visible robot colors are teal, coral, ochre and sage. Robot movement articulates the legs cut from the generated artwork and adds a small body sway. No extracted animation frames are used.

Final generation prompts and the transparency edit are recorded in [the art prompts](docs%20and%20research/aster-art-prompts.md). The generated images are new project artwork, not a legal clearance or a claim that AI output has exclusive copyright protection.

## Audio and navigation

All shipped WAV files are synthesized by `node scripts/generate-world-assets.mjs`. Selection and completion sounds use decaying sine tones, footsteps use short mechanical pulses, and workshop ambience uses an eight-second harmonic hum. No sampled game recordings remain. The script also rebuilds navigation from `aster-layout.json`.

The former map, crew sprites, walk sheets, audio recordings and traced navigation mask have been removed from the current tree. Existing saved room identifiers are accepted through an alias table; visible station names use Aster Works terminology.

## Fonts and interface symbols

Barlow and Barlow Condensed are locally cached from Google Fonts. Their [upstream license](https://github.com/google/fonts/blob/main/ofl/barlow/OFL.txt) and [Barlow Condensed license](https://github.com/google/fonts/blob/main/ofl/barlowcondensed/OFL.txt) are SIL Open Font License 1.1. Lucide symbols use the library's ISC license. The ASPEn favicon is repository-authored SVG.

This replacement changes the current tree. Older Git commits may still contain the removed assets.
