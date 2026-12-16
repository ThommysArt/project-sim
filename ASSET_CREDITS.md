# Asset provenance

## Aster Works artwork

The 3D office and staff are built with Three.js from repository-authored geometry, materials and animation in [interior.ts](packages/world/src/interior.ts), [bricks.ts](packages/world/src/bricks.ts) and [figure.ts](packages/world/src/figure.ts). The user supplied reference images for the direction of the cutaway, characters, HUD and incidents. The screenshots are not shipped. The office toolbar icons and crew portraits use original vector paths.

The station exterior and project illustrations were generated with the built-in OpenAI image generation tool.

| Asset under `public/assets/` | Use |
| --- | --- |
| `orbit.webp` | Station exterior for project selection |
| `sensor.webp`, `migration.webp`, `lab.webp`, `plans.webp` | Teaching cases and custom projects |

The [generation prompts](docs%20and%20research/aster-art-prompts.md) document the images and original workshop reference. Generation does not establish legal clearance or exclusive rights.

## Audio and navigation

All shipped WAV files are synthesized by `node scripts/generate-world-assets.mjs`. Selection and completion sounds use decaying sine tones, footsteps use short mechanical pulses, and workshop ambience uses an eight-second harmonic hum. No sampled game recordings remain. The room and furniture construction code writes the collision grid at runtime.

The former map, crew sprites, walk sheets, audio recordings and traced navigation mask have been removed from the current tree. Existing saved room identifiers are accepted through an alias table; visible station names use Aster Works terminology.

## Fonts and interface symbols

Outfit and DM Sans are locally hosted variable fonts from Fontsource. The SIL Open Font License 1.1 accompanies [Outfit](public/fonts/outfit-LICENSE.txt) and [DM Sans](public/fonts/dm-sans-LICENSE.txt). The office HUD uses Lilita One and Roboto Condensed from Fontsource under the SIL Open Font License 1.1. See [Lilita One](public/fonts/lilita-one-LICENSE.txt) and [Roboto Condensed](public/fonts/roboto-condensed-LICENSE.txt). Lucide symbols use the library's ISC license. The ASPEn favicon is repository-authored SVG.

This replacement changes the current tree. Older Git commits may still contain the removed assets.
