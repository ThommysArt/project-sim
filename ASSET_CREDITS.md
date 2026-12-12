# Asset provenance

## Aster Works artwork

The coastal campus and characters were generated for ASPEn with the built-in OpenAI image generation tool. The new interior uses the November 2026 Aster Works illustration as its layout reference. The original workshop was generated without game artwork as input.

| Asset under `public/assets/` | Use |
| --- | --- |
| `coast.webp` | Campus view for project selection |
| `sensor.webp`, `migration.webp`, `lab.webp`, `plans.webp` | Teaching cases and custom projects |
| `station.webp` | Overhead campus interior, 1536 by 1024, rendered at 3× world scale |
| `engineer.png` | Twelve transparent walking frames in three rows of four. Left-facing frames mirror the right-facing row. |
| `team-0.webp` through `team-5.webp` | Player portrait and five resource portraits |
| `aster-layout.json` | Authored floor rectangles, room bounds and station coordinates |
| `navigation.json` | Walkability grid generated from that layout |

The [generation prompts](docs%20and%20research/aster-art-prompts.md) document the images and original workshop reference. Generation does not establish legal clearance or exclusive rights.

## Audio and navigation

All shipped WAV files are synthesized by `node scripts/generate-world-assets.mjs`. Selection and completion sounds use decaying sine tones, footsteps use short mechanical pulses, and workshop ambience uses an eight-second harmonic hum. No sampled game recordings remain. The script also rebuilds navigation from `aster-layout.json`.

The former map, crew sprites, walk sheets, audio recordings and traced navigation mask have been removed from the current tree. Existing saved room identifiers are accepted through an alias table; visible station names use Aster Works terminology.

## Fonts and interface symbols

Outfit and DM Sans are locally hosted variable fonts from Fontsource. The SIL Open Font License 1.1 accompanies [Outfit](public/fonts/outfit-LICENSE.txt) and [DM Sans](public/fonts/dm-sans-LICENSE.txt). Lucide symbols use the library's ISC license. The ASPEn favicon is repository-authored SVG.

This replacement changes the current tree. Older Git commits may still contain the removed assets.
