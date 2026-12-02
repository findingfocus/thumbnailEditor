#!/usr/bin/env bash
set -euo pipefail

# Runs Tashio with ThumbnailTools overlays without modifying a single file in git/tashio.
# Usage:
#   ./tashio-tools/run.sh                          # Interactive mode (F1-F12 hotkeys)
#   ./tashio-tools/run.sh --thumb-preset=boar-fire --thumb-flags=colliders,hideHud --thumb-out=out.png

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
TASHIO_DIR="${TASHIO_REPO:-/Users/findingfocus/git/tashio}"
LOVE_BIN="${LOVE_BIN:-/Applications/love.app/Contents/MacOS/love}"

if [ ! -d "$TASHIO_DIR" ]; then
  echo "Error: Tashio repo not found at $TASHIO_DIR (set TASHIO_REPO env var to override)" >&2
  exit 1
fi

RUNNER_DIR="$(mktemp -d /tmp/tashio-thumb-runner.XXXXXX)"
cleanup() { rm -rf "$RUNNER_DIR"; }
trap cleanup EXIT

# Symlink all Tashio project files/folders except main.lua
for item in "$TASHIO_DIR"/*; do
  base="$(basename "$item")"
  if [ "$base" != "main.lua" ]; then
    ln -s "$item" "$RUNNER_DIR/$base"
  fi
done

# Generate wrapper main.lua that loads untouched tashio/main.lua + ThumbnailTools.lua
cat > "$RUNNER_DIR/main.lua" <<EOF
dofile("${TASHIO_DIR}/main.lua")
dofile("${SCRIPT_DIR}/ThumbnailTools.lua")

local _origLoad = love.load
local _origUpdate = love.update
local _origDraw = love.draw
local _origKeypressed = love.keypressed
local _origMousepressed = love.mousepressed

function love.load(args)
  if _origLoad then _origLoad(args) end
  thumbnailTools = ThumbnailTools()
  thumbnailTools:parseArgs(arg or args)
  thumbnailTools:applyCliSetup()

  -- Wrap push.finish so overlays render inside virtual 160x144 space
  if push and push.finish and not push._thumbWrapped then
    local _origFinish = push.finish
    push._thumbWrapped = true
    function push:finish(shader)
      if thumbnailTools then
        if thumbnailTools.flags.hideHud then
          love.graphics.push('all')
          love.graphics.setColor(0, 0, 0, 1)
          love.graphics.rectangle('fill', 0, VIRTUAL_HEIGHT - 16, VIRTUAL_WIDTH, 16)
          love.graphics.pop()
        end
        thumbnailTools:render()
      end
      return _origFinish(self, shader)
    end
  end
end

function love.keypressed(key, scancode, isrepeat)
  if thumbnailTools and thumbnailTools:keypressed(key) then
    return
  end
  if _origKeypressed then
    return _origKeypressed(key, scancode, isrepeat)
  end
end

function love.mousepressed(x, y, button, istouch, presses)
  if thumbnailTools then
    thumbnailTools:mousepressed(x, y, button)
  end
  if _origMousepressed then
    return _origMousepressed(x, y, button, istouch, presses)
  end
end

function love.update(dt)
  if thumbnailTools then
    thumbnailTools:update(dt)
    if thumbnailTools:shouldSkipUpdate() then
      return
    end
  end
  if _origUpdate then
    return _origUpdate(dt)
  end
end

function love.draw()
  if _origDraw then _origDraw() end
  if thumbnailTools then
    thumbnailTools:afterFinishFrame()
  end
end
EOF

"$LOVE_BIN" "$RUNNER_DIR" "$@"
