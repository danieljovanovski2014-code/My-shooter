# Below — A Cave Adventure

[![▶ PLAY NOW](https://img.shields.io/badge/▶%20PLAY%20NOW-Play%20the%20game-7c3aed?style=for-the-badge)](https://danieljovanovski2014-code.github.io/My-shooter/)

A first-person 3D cave adventure built with Three.js. Explore three themed levels, collect glowing crystals, and avoid the Clickers. The renderer is tuned for lower-end hardware with capped resolution, instanced scenery, and no real-time shadow maps.

## Play locally
Open `index.html` in a modern browser. No Python, package manager, or build step is required.

## Controls
- **A / D** or **← / →** — move
- **Space**, **W**, or **↑** — jump
- **Esc** — pause
- On touch screens, use the on-screen controls.

Collect the floating lights, avoid the cave spikes, and find the glowing doorway.

## Publish with GitHub Pages
This repository includes a GitHub Actions workflow at `.github/workflows/pages.yml`.
1. Open the repository's **Settings → Pages**.
2. Under **Build and deployment**, choose **GitHub Actions** as the source.
3. Push to `main` (or rerun the Pages workflow under the Actions tab).
4. Once the workflow succeeds, the game will be available at the repository's GitHub Pages URL.

The game is plain HTML, CSS, and JavaScript, so it runs client-side with no server or WASM compilation required.
