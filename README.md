# Merry Sling! 🎄

A Christmas slingshot game for the browser, by **Blind Dragon Studios**.
Krampus and his imps have stolen every present from the North Pole. Load Santa's team into the candy-cane slingshot and get them back.

## Play
- **Story:** 24 levels across 4 worlds (North Pole Village, Santa's Workshop, Frozen Pine Forest, Town Square). Each world ends with a boss: the Abominable Yeti, the Toy King, the Frost Giant and Krampus himself. Animated cutscenes open each world, and there's an ending.
- **Co-op:** two slingshots on one screen. Both players fire into the same fort and share the score.
- **Versus:** players take turns on the same fort, and whoever scores more wins.

## Controls
| | Aim & launch | Special move |
|---|---|---|
| Mouse / touch | Drag back from the slingshot, release | Click/tap while the hero is flying |
| Keyboard P1 | Arrows aim, **Space** launches | **Space** in flight |
| Keyboard P2 | **W/A/S/D** aim, **F** launches | **F** in flight |
| Gamepad (1 = P1, 2 = P2) | Left stick pulls the sling, **A** launches | **A** or **X** in flight |

**Esc / P / Start** pauses the game and **R** restarts the level.

## Graphics
A WebGL post-processing layer (`js/post.js`) sits over the Canvas2D renderer. It adds two-level HDR bloom, real-time 2D point lights (explosions, burning coal, the workshop fireplace, the town tree, fireworks), shockwave distortion, chromatic-aberration hit kicks, per-world colour grading, vignette and film grain. You can set it to High, Medium or Off under Settings → Effects. Without WebGL, the game falls back to the plain canvas.

## Heroes
Santa (Ho-Ho-Slam) · Elf (splits into three) · Reindeer (turbo dash) · Gingerbread (cookie shrapnel) · Nutcracker (chomps through gingerbread and ice) · Ornament (explodes) · Snowman (freezes the fort so it shatters) · Penguin (belly-slide) · Candy Cane (hooks back the other way)

Every character is animated. Heroes have six poses (idle, blink, yell, fly, dizzy, cheer) and villains have six too (idle, blink, laugh, hurt, scared, defeated). They switch between them as the action unfolds, and they lip-flap through the cutscenes.

## Play it
- **Browser:** https://bmkoscak.github.io/merry-sling/
- **Windows desktop:** download the installer from [Releases](https://github.com/BMKoscak/merry-sling/releases/latest).

## Desktop build (Tauri)
The desktop app wraps the same web game in [Tauri](https://tauri.app) 2, which uses the system WebView2 instead of bundling a browser. The installer is only a few MB.
- **Automatic:** push a tag like `v1.0.1` (keep the version in `src-tauri/tauri.conf.json` in step) and the `Desktop build` GitHub Action builds the `.exe` and `.msi` and attaches them to a release.
- **Local:** install [Rust](https://rustup.rs) and the Visual Studio C++ build tools, then run `npm install`, `npm run web` and `npm run tauri build`.

## Host on GitHub Pages
The repo is served from `main` / root (Settings → Pages → Deploy from a branch).

To run it locally, serve the folder (for example `python -m http.server`) and open `http://localhost:8000`. Opening `index.html` directly won't work, because browsers block loading the audio files from `file://`.

## Credits
- Art: Nano Banana 2.1 (Google Flow)
- Music & SFX: ElevenLabs Music v2.5 / Sound Effects v3
- Physics: [Rapier](https://rapier.rs) 2D, WebAssembly (Apache-2.0)
- Fonts: Lilita One & Nunito (SIL Open Font License)

Every asset is optional at runtime. If an image or sound is missing, the game falls back to its built-in vector art and synthesized audio.
