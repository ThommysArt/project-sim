# Asset sources and ownership

Among Us artwork, characters, maps, animation frames and audio are owned by Innersloth LLC. ASPEn is an unaffiliated educational prototype. Public archive availability does not transfer ownership of the original game art.

## Ship and character artwork

Files in `public/assets` were retrieved from the public [Infinity-DJ-Gaming/among-us-browser-game archive](https://github.com/Infinity-DJ-Gaming/among-us-browser-game/tree/8d338e03fad2d13535e4573645fd4c08b5631214) at commit `8d338e03fad2d13535e4573645fd4c08b5631214`:

| Local file | Archive file |
| --- | --- |
| `skeld.png` | `assets-skeld.png` |
| `navigation.json` | `assets-map.json` |
| `crew-{cyan,red,lime,yellow}.png` | `assets-crew-{color}-idle.png` |
| `crew-{cyan,red,lime,yellow}-walk.png` | `assets-crew-{color}-modern.png` |

The archive attributes the underlying game art to Innersloth and extracted assets to [itsssskye/amongus-assets](https://github.com/itsssskye/amongus-assets). The walk sheets contain an idle cell and twelve original walking-art frames in 96 by 112 pixel cells. The archive's recommended 24 FPS is a presentation recommendation, not proof of native Unity clip timing.

The navigation mask is a browser reconstruction supplied by that archive. It is not original native collision geometry. ASPEn's navigation and rendering code is implemented in this repository; no claim of exact physics parity follows from use of the original artwork.

## Audio

Original game clips were retrieved from [itsssskye/amongus-assets](https://github.com/itsssskye/amongus-assets/tree/17fd05308dac23f89a82c3e92b433da603cc7267/Assets/AudioClip), commit `17fd05308dac23f89a82c3e92b433da603cc7267`:

- `AMB_Cafeteria.ogg`
- `FootstepMetal01.wav`, `FootstepMetal02.wav`, `FootstepMetal03.wav`
- `UI_Select.wav`
- `taskcomplete.wav`

Playback cadence and volume are application settings, not independently verified original game parameters. Audio can be disabled in the local workspace settings.

## Fonts and interface symbols

Barlow and Barlow Condensed are locally cached from Google Fonts. Their [upstream license](https://github.com/google/fonts/blob/main/ofl/barlow/OFL.txt) and [Barlow Condensed license](https://github.com/google/fonts/blob/main/ofl/barlowcondensed/OFL.txt) are SIL Open Font License 1.1. Lucide symbols use the library's ISC license. The small ASPEn favicon is repository-authored SVG.

## Distribution

Consult [Innersloth's published content policy](https://www.innersloth.com/fan-creation-policy/) before distributing original game artwork. The current implementation is a local educational build, without a published Site or claim of endorsement.
