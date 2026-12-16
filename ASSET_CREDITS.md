# Asset provenance

## Aster Works artwork

The station exterior, overhead interior and project illustrations were generated with the built-in OpenAI image generation tool. The interior kept the geometry of the earlier ASPEn workshop. The original workshop was generated without game artwork as input.

The crew were drawn in code in [crew.ts](packages/world/src/crew.ts). It builds portraits in six shell colors and a 12-frame walking sheet from the same vector parts. Phaser mirrors the side view when the player walks left.

| Asset under `public/assets/` | Use |
| --- | --- |
| `orbit.webp` | Station exterior for project selection |
| `sensor.webp`, `migration.webp`, `lab.webp`, `plans.webp` | Teaching cases and custom projects |
| `hq-floor.svg` | Headquarters interior floor plan, authored vector art at 1536 by 1024, rendered at 3× world scale |
| `hq-layout.json` | Department bounds, corridor rectangles and room metadata |
| `navigation.json` | Walkability grid generated from that layout |

The [generation prompts](docs%20and%20research/aster-art-prompts.md) document the images and original workshop reference. Generation does not establish legal clearance or exclusive rights.

## Audio and navigation

All shipped WAV files are synthesized by `node scripts/generate-world-assets.mjs`. Selection and completion sounds use decaying sine tones, footsteps use short mechanical pulses, and workshop ambience uses an eight-second harmonic hum. No sampled game recordings remain. `node scripts/generate-hq-assets.mjs` rebuilds the headquarters floor plan SVG and the navigation grid from `hq-layout.json`.

The former map, crew sprites, walk sheets, audio recordings and traced navigation mask have been removed from the current tree. Existing saved room identifiers are accepted through an alias table; visible station names use Aster Works terminology.

## Fonts and interface symbols

Outfit and DM Sans are locally hosted variable fonts from Fontsource. The SIL Open Font License 1.1 accompanies [Outfit](public/fonts/outfit-LICENSE.txt) and [DM Sans](public/fonts/dm-sans-LICENSE.txt). Lucide symbols use the library's ISC license. The ASPEn favicon is repository-authored SVG.

This replacement changes the current tree. Older Git commits may still contain the removed assets.
