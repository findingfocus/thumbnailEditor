# thumbnailEditor

A lightweight, zero-dependency browser tool for creating YouTube devlog thumbnails (`1280×720`).

## Usage

Open `index.html` directly in your browser (double-click it in Finder, or run `open index.html` from the terminal).

### Quick Workflow
1. **Load Screenshot:** Drag & drop an image onto the canvas, click the upload box, or paste directly from your clipboard (`⌘V`).
2. **Frame It:** Drag the canvas to pan and scroll to zoom. Crisp pixel-art scaling (`nearest-neighbor`) is enabled by default.
3. **Customize Title:** Edit the multi-line title, adjust font size, tracking, vertical/horizontal scale, color presets (or vertical gradient), and optional drop shadow or subtle white outer glow.
4. **Bottom Badges:** Defaults to `DEVLOG` (bottom-left, neon green) and `Lua` (bottom-right, raised above YouTube's timestamp area, orange). Expand **3. Bottom Badges** to edit text, colors, positions, or upload a custom transparent PNG overlay.
5. **Callouts Tab (Optional):** Switch to the **Callouts** tab to add curved arrows, highlight circles/ellipses, and rotatable small labels (`NEW!`, `60 FPS`, etc.). Click and drag callouts (and arrow endpoints) directly on the canvas; press `Delete` to remove.
6. **Export:** Click **Export Thumbnail** to download a YouTube-ready `1280×720` PNG (automatically falls back to high-quality JPG only if a file ever exceeds YouTube's 2MB limit).

## Tashio Showcase & Capture Tooling (`tashio-tools/`)
All LÖVE2D debug overlays and staging presets live segmented in `tashio-tools/` so `../tashio` stays completely untouched:
- **Interactive mode (`F1`–`F12` overlays):** `./tashio-tools/run.sh`
- **Automated capture:** `./tashio-tools/run.sh --thumb-preset=boar-fire --thumb-flags=colliders,hideHud --thumb-out=out.png`
- **Stage straight into editor:** `./tashio-tools/stage-draft.py --preset boar-axis --flags axis,hideHud --title "BOAR AXIS\nALIGNMENT"`
- Override the Tashio repo path anytime with `TASHIO_REPO=/path/to/tashio ./tashio-tools/run.sh`.

### Overlay Layering Rule (Default)
- Ground-level debug/tool graphics (`Tile Grid`, `Jumper Grid`, `Axis Alignment`, `Pathfinding Routes`) always render **underneath** Tashio, enemies, crates, and active spells so sprites are never obscured.
- Only non-obscuring outlines (`Colliders`, `Entity Inspector` anchored to the opposite corner) render above sprites.
