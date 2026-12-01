# thumbnailEditor

A lightweight, zero-dependency browser tool for creating YouTube devlog thumbnails (`1280×720`).

## Usage

Open `index.html` directly in your browser (double-click it in Finder, or run `open index.html` from the terminal).

### Quick Workflow
1. **Load Screenshot:** Drag & drop an image onto the canvas, click the upload box, or paste directly from your clipboard (`⌘V`).
2. **Frame It:** Drag the canvas to pan and scroll to zoom. Crisp pixel-art scaling (`nearest-neighbor`) is enabled by default.
3. **Customize Title:** Edit the multi-line title, adjust font size, pick a color preset (or custom color / vertical gradient), and tweak outline/position if needed.
4. **Bottom Badges:** Defaults to `DEVLOG` (bottom-left, neon green) and `Lua` (bottom-right, raised above YouTube's timestamp area, orange). Expand **3. Bottom Badges** to edit text, colors, positions, or upload a custom transparent PNG overlay.
5. **Export:** Click **Export PNG** (lossless `1280×720`), **Export JPG** (automatically compressed under YouTube's 2MB limit), or **Copy Image**.
