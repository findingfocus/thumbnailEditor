#!/usr/bin/env python3
"""
Capture a live Tashio screenshot using tashio-tools/run.sh and stage an editable
draft directly into thumbnailEditor/current-draft.js.

Example:
  ./tashio-tools/stage-draft.py \
    --preset water-spell \
    --flags colliders,hideHud \
    --title "CIRCLE COLLISION" \
    --color "#38E8FF" \
    --color2 "#0077FF"
"""
import argparse
import base64
import json
import subprocess
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RUN_SH = ROOT / "tashio-tools" / "run.sh"
OUT_DRAFT = ROOT / "current-draft.js"


def main():
    p = argparse.ArgumentParser(description="Capture Tashio scene & stage into Thumbnail Studio")
    p.add_argument("--preset", help="ThumbnailTools preset (boar-crate, boar-fire, water-spell, gecko-debug, dungeon-bats, pit-chasm, inventory, minimap, refinery, title)")
    p.add_argument("--map", help="Map row,col (e.g. 7,3)")
    p.add_argument("--state", help="Game state name (e.g. playState, pauseState, minimap)")
    p.add_argument("--flags", default="hideHud", help="Comma-separated overlay flags (paths,grid,selector,colliders,vectors,tiles,hideHud,all)")
    p.add_argument("--select", help="Auto-select entity type (boar, gecko, bat, player)")
    p.add_argument("--frames", type=int, default=8, help="Frames to run before capture")
    p.add_argument("--title", default="TASHIO DEVLOG", help="Thumbnail title (use \\n for 2 lines)")
    p.add_argument("--name", help="Draft display name")
    p.add_argument("--video-id", help="Optional YouTube video ID (prefixed onto exported filename)")
    p.add_argument("--append", action="store_true", help="Append this draft to window.THUMB_DRAFTS in current-draft.js instead of replacing")
    p.add_argument("--size", type=int, default=120, help="Title font size")
    p.add_argument("--color", default="#FFF22B", help="Title hex color")
    p.add_argument("--color2", help="Optional gradient bottom hex color")
    p.add_argument("--zoom", type=int, default=105, help="Background zoom %")
    p.add_argument("--offset-y", type=int, default=55, help="Background Y offset")
    args = p.parse_args()

    with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
        raw_path = Path(tmp.name)

    cmd = [str(RUN_SH), f"--thumb-out={raw_path}", f"--thumb-frames={args.frames}", f"--thumb-flags={args.flags}"]
    if args.preset:
        cmd.append(f"--thumb-preset={args.preset}")
    if args.map:
        cmd.append(f"--thumb-map={args.map}")
    if args.state:
        cmd.append(f"--thumb-state={args.state}")
    if args.select:
        cmd.append(f"--thumb-select={args.select}")

    subprocess.run(cmd, check=True)

    raw_bytes = raw_path.read_bytes()
    raw_path.unlink(missing_ok=True)

    title_text = args.title.replace("\\n", "\n")
    draft = {
        "id": f"draft-{int(time.time() * 1000)}",
        "videoId": args.video_id or "",
        "name": args.name or title_text.replace("\n", " "),
        "imageDataUrl": "data:image/png;base64," + base64.b64encode(raw_bytes).decode("ascii"),
        "state": {
            "titleText": title_text,
            "titleUppercase": True,
            "titleSize": args.size,
            "letterSpacing": 5,
            "textScaleY": 86,
            "textScaleX": 106,
            "titleColor": args.color,
            "titleGradientEnabled": bool(args.color2),
            "titleColor2": args.color2 or "#FFB800",
            "fontFamily": "oswald",
            "titleStroke": 18,
            "titleLineHeight": 1.06,
            "titleX": 40,
            "titleY": 32,
            "titleShadow": True,
            "titleGlow": False,
            "titleGlowStrength": 45,
            "devlogShow": True,
            "devlogText": "DEVLOG",
            "devlogColor": "#2BFF2B",
            "devlogSize": 122,
            "devlogX": 32,
            "devlogY": 12,
            "tagShow": True,
            "tagText": "Lua",
            "tagColor": "#FF9429",
            "tagSize": 120,
            "tagX": 38,
            "tagY": 148,
            "bgZoom": args.zoom,
            "bgOffsetX": 0,
            "bgOffsetY": args.offset_y,
            "pixelCrisp": True,
            "bgScrim": 25,
            "bgBrightness": 102,
            "bgContrast": 105,
            "bgSaturation": 108,
            "showSafeZone": True,
            "callouts": [],
        },
    }

    drafts = []
    if args.append and OUT_DRAFT.exists():
        raw_js = OUT_DRAFT.read_text().strip()
        if raw_js.startswith("window.THUMB_DRAFTS = "):
            payload = raw_js[len("window.THUMB_DRAFTS = "):].rstrip(";")
            drafts = json.loads(payload)
        elif raw_js.startswith("window.THUMB_DRAFT = "):
            payload = raw_js[len("window.THUMB_DRAFT = "):].rstrip(";")
            drafts = [json.loads(payload)]
    drafts.append(draft)

    OUT_DRAFT.write_text("window.THUMB_DRAFTS = " + json.dumps(drafts) + ";\n")
    print(f"Staged draft #{len(drafts)} '{draft['name']}' -> {OUT_DRAFT} ({OUT_DRAFT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
