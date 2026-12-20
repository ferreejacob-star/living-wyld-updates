# Living Wyld — update server

Static files for the Living Wyld phone app (launcher + updater). Published with GitHub Pages at
https://ferreejacob-star.github.io/living-wyld-updates/

- `version.json` — app manifest (version, updateBaseUrl, file list with sizes and sha256).
- All other files — the game files at the same paths the game uses (`index.html`, `game.js`, `art/`, `assets/`, ...).

The app checks `version.json` on each start and downloads only changed files.
