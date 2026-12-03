ThumbnailTools = Class{}

-- Featured maps for quick cycling with F9
local SHOWCASE_MAPS = {
  { row = 7, col = 3, name = 'Crates & Boars' },
  { row = 4, col = 2, name = 'Start / Forest' },
  { row = 7, col = 5, name = 'Boulders & Boars' },
  { row = 4, col = 11, name = 'Dungeon / Bats' },
  { row = 3, col = 11, name = 'Dungeon / Crates' },
  { row = 6, col = 4, name = 'Overworld Boar' },
  { row = 5, col = 3, name = 'Crates Overworld' },
}

function ThumbnailTools:init()
  self.flags = {
    showHelp = false,
    showPaths = false,
    showJumperGrid = false,
    entitySelector = false,
    showColliders = false,
    showVectors = false,
    showAxis = false,
    showRedNodes = false,
    showTileGrid = false,
    hideHud = false,
    paused = false,
  }

  self.stepOnce = false
  self.selectedEntity = nil
  self.selectedIndex = 0
  self.showcaseIndex = 1
  self.toastText = ''
  self.toastTimer = 0

  -- CLI automation fields
  self.cliActive = false
  self.cliOutPath = nil
  self.cliFrames = 8
  self.cliFrameCount = 0
  self.cliMap = nil
  self.cliState = nil
  self.cliSelectType = nil
  self.cliPreset = nil
end

function ThumbnailTools:toast(msg)
  self.toastText = msg
  self.toastTimer = 1.8
end

function ThumbnailTools:parseArgs(args)
  if not args then return end
  for _, a in ipairs(args) do
    local out = a:match('^%-%-thumb%-out=(.+)$')
    if out then
      self.cliActive = true
      self.cliOutPath = out
    end

    local mapStr = a:match('^%-%-thumb%-map=(%d+,%d+)$')
    if mapStr then
      local r, c = mapStr:match('(%d+),(%d+)')
      self.cliMap = { row = tonumber(r), col = tonumber(c) }
    end

    local st = a:match('^%-%-thumb%-state=(.+)$')
    if st then
      self.cliState = st
    end

    local frames = a:match('^%-%-thumb%-frames=(%d+)$')
    if frames then
      self.cliFrames = tonumber(frames)
    end

    local selType = a:match('^%-%-thumb%-select=(.+)$')
    if selType then
      self.cliSelectType = selType
    end

    local preset = a:match('^%-%-thumb%-preset=(.+)$')
    if preset then
      self.cliPreset = preset
    end

    local flagList = a:match('^%-%-thumb%-flags=(.+)$')
    if flagList then
      for token in flagList:gmatch('[^,]+') do
        if token == 'paths' then self.flags.showPaths = true end
        if token == 'grid' then self.flags.showJumperGrid = true end
        if token == 'selector' then self.flags.entitySelector = true end
        if token == 'colliders' then self.flags.showColliders = true end
        if token == 'vectors' then self.flags.showVectors = true end
        if token == 'axis' then self.flags.showAxis = true end
        if token == 'rednodes' then self.flags.showRedNodes = true end
        if token == 'tiles' then self.flags.showTileGrid = true end
        if token == 'hideHud' then self.flags.hideHud = true end
        if token == 'help' then self.flags.showHelp = true end
        if token == 'all' then
          self.flags.showPaths = true
          self.flags.showJumperGrid = true
          self.flags.entitySelector = true
          self.flags.showColliders = true
          self.flags.showVectors = true
        end
      end
    end
  end
end

function ThumbnailTools:findFirstMapWithEntity(entityType)
  if not MAP then return nil, nil end
  for r, rowTbl in pairs(MAP) do
    if type(rowTbl) == 'table' then
      for c, cell in pairs(rowTbl) do
        if type(cell) == 'table' and cell.entities then
          for _, ent in ipairs(cell.entities) do
            if ent.type == entityType then
              return r, c
            end
          end
        end
      end
    end
  end
  return nil, nil
end

function ThumbnailTools:applyCliSetup()
  if not self.cliActive then return end

  OST_VOLUME = 0
  if stopOST then stopOST() end

  -- Preset staging (covers major devlog categories across all 430 episodes)
  if self.cliPreset == 'boar-crate' then
    sceneView = Scene(gPlayer, 7, 3)
    gStateMachine:change('playState')
    gPlayer.x = TILE_SIZE * 7
    gPlayer.y = TILE_SIZE * 4
    gPlayer.direction = 'left'
    gPlayer:changeAnimation('idle-left')

  elseif self.cliPreset == 'boar-axis' then
    sceneView = Scene(gPlayer, 7, 3)
    gStateMachine:change('playState')
    gPlayer.x = TILE_SIZE * 6.6
    gPlayer.y = TILE_SIZE * 4
    gPlayer.direction = 'left'
    gPlayer:changeAnimation('idle-left')

    local map = self:getCurrentMap()
    if map and map.entities then
      local first = true
      for _, ent in ipairs(map.entities) do
        if ent.type == 'boar' then
          if first then
            ent.x = TILE_SIZE * 2.6
            ent.y = TILE_SIZE * 4
            ent.direction = 'right'
            ent.axisAligned = true
            ent.walkSpeed = 42
            ent:changeAnimation('walk-right')
            self.selectedEntity = ent
            first = false
          else
            ent.x = TILE_SIZE * 1.2
            ent.y = TILE_SIZE * 2
          end
        end
      end
    end

  elseif self.cliPreset == 'boar-fire' then
    sceneView = Scene(gPlayer, 7, 3)
    gStateMachine:change('playState')
    gPlayer.flammeUnlocked = true
    gPlayer.elementEquipped = 'flamme'
    gPlayer.x = TILE_SIZE * 3.4
    gPlayer.y = TILE_SIZE * 4
    gPlayer.direction = 'right'
    gPlayer:changeAnimation('idle-right')
    SPELLCAST_FADE = 255
    gPlayer.spellcastCount = 3
    AMP = 20

    local map = self:getCurrentMap()
    if map and map.collidableMapObjects then
      for _, obj in ipairs(map.collidableMapObjects) do
        if obj.type == 'crate' then
          obj.x = TILE_SIZE * 7.2
          obj.y = TILE_SIZE * 4
          break
        end
      end
    end
    if map and map.entities then
      local first = true
      for _, ent in ipairs(map.entities) do
        if ent.type == 'boar' then
          if first then
            ent.x = TILE_SIZE * 5.3
            ent.y = TILE_SIZE * 4
            ent.direction = 'left'
            ent:changeAnimation('walk-left')
            first = false
          else
            ent.x = TILE_SIZE * 1.2
            ent.y = TILE_SIZE * 2
          end
        end
      end
    end

  elseif self.cliPreset == 'water-spell' then
    local gr, gc = self:findFirstMapWithEntity('gecko')
    sceneView = Scene(gPlayer, gr or 7, gc or 3)
    gStateMachine:change('playState')
    gPlayer.aquisUnlocked = true
    gPlayer.elementEquipped = 'aquis'
    gPlayer.x = TILE_SIZE * 6.5
    gPlayer.y = TILE_SIZE * 4
    gPlayer.direction = 'left'
    gPlayer:changeAnimation('idle-left')
    gPlayer.aquisCasting = true
    if gPlayer.aquisProjectile then
      gPlayer.aquisProjectile.x = TILE_SIZE * 4.5
      gPlayer.aquisProjectile.y = TILE_SIZE * 4.5
      gPlayer.aquisProjectile.radius = 16
    end

  elseif self.cliPreset == 'gecko-debug' then
    local gr, gc = self:findFirstMapWithEntity('gecko')
    sceneView = Scene(gPlayer, gr or 7, gc or 3)
    gStateMachine:change('playState')
    self.cliSelectType = self.cliSelectType or 'gecko'

  elseif self.cliPreset == 'dungeon-bats' then
    sceneView = Scene(gPlayer, 4, 11)
    gStateMachine:change('playState')
    gPlayer.x = TILE_SIZE * 4
    gPlayer.y = TILE_SIZE * 5
    gPlayer.direction = 'right'
    gPlayer:changeAnimation('idle-right')
    self.cliSelectType = self.cliSelectType or 'bat'

  elseif self.cliPreset == 'pit-chasm' then
    sceneView = Scene(gPlayer, 7, 3)
    gStateMachine:change('playState')
    gPlayer.x = TILE_SIZE * 4.8
    gPlayer.y = TILE_SIZE * 4.7
    gPlayer.direction = 'down'
    gPlayer:changeAnimation('idle-down')

  elseif self.cliPreset == 'inventory' then
    sceneView = Scene(gPlayer, 4, 2)
    gPlayer.flammeUnlocked = true
    gPlayer.luteUnlocked = true
    gPlayer.coinCount = 250
    gPlayer.rubyCount = 42
    gStateMachine:change('pauseState')

  elseif self.cliPreset == 'minimap' then
    sceneView = Scene(gPlayer, 4, 2)
    gStateMachine:change('minimap')

  elseif self.cliPreset == 'refinery' then
    sceneView = Scene(gPlayer, 4, 2)
    gStateMachine:change('refineryState')

  elseif self.cliPreset == 'title' then
    gStateMachine:change('titleState')

  else
    if self.cliMap then
      sceneView = Scene(gPlayer, self.cliMap.row, self.cliMap.col)
    end
    gStateMachine:change(self.cliState or 'playState')
    if self.cliMap and self.cliMap.row == 7 and self.cliMap.col == 3 then
      gPlayer.x = TILE_SIZE * 7
      gPlayer.y = TILE_SIZE * 4
      gPlayer.direction = 'left'
      gPlayer:changeAnimation('idle-left')
    end
  end

  if self.cliSelectType and self.cliSelectType ~= 'none' then
    self.flags.entitySelector = true
    local list = self:getSelectableList()
    for i, item in ipairs(list) do
      if item.type == self.cliSelectType then
        self.selectedEntity = item
        self.selectedIndex = i
        break
      end
    end
  end
end

function ThumbnailTools:getCurrentMap()
  if sceneView and sceneView.currentMap then
    local r = sceneView.currentMap.row
    local c = sceneView.currentMap.column
    if r and c and MAP and MAP[r] and MAP[r][c] then
      return MAP[r][c]
    end
    return sceneView.currentMap
  end
  return nil
end

function ThumbnailTools:getSelectableList()
  local list = {}
  local map = self:getCurrentMap()
  if map and map.entities then
    for _, ent in ipairs(map.entities) do
      table.insert(list, ent)
    end
  end
  if map and map.collidableMapObjects then
    for _, obj in ipairs(map.collidableMapObjects) do
      if obj.classType == 'pushable' or obj.type == 'crate' or obj.type == 'boulder' then
        table.insert(list, obj)
      end
    end
  end
  if gPlayer then
    table.insert(list, gPlayer)
  end
  return list
end

function ThumbnailTools:cycleSelectedEntity()
  local list = self:getSelectableList()
  if #list == 0 then
    self.selectedEntity = nil
    self.selectedIndex = 0
    return
  end
  self.selectedIndex = (self.selectedIndex % #list) + 1
  self.selectedEntity = list[self.selectedIndex]
  self.flags.entitySelector = true
  self:toast('SEL: ' .. tostring(self.selectedEntity.type or 'entity'))
end

function ThumbnailTools:selectAtPoint(gx, gy)
  local list = self:getSelectableList()
  for i, obj in ipairs(list) do
    local w = obj.width or TILE_SIZE
    local h = obj.height or TILE_SIZE
    if gx >= obj.x and gx <= obj.x + w and gy >= obj.y and gy <= obj.y + h then
      self.selectedEntity = obj
      self.selectedIndex = i
      self.flags.entitySelector = true
      self:toast('SEL: ' .. tostring(obj.type or 'entity'))
      return true
    end
  end
  return false
end

function ThumbnailTools:jumpToNextShowcaseMap()
  self.showcaseIndex = (self.showcaseIndex % #SHOWCASE_MAPS) + 1
  local target = SHOWCASE_MAPS[self.showcaseIndex]
  if MAP[target.row] and MAP[target.row][target.col] then
    sceneView = Scene(gPlayer, target.row, target.col)
    if gStateMachine and gStateMachine.current and gStateMachine.current.stateName ~= 'PlayState' then
      gStateMachine:change('playState')
    end
    self.selectedEntity = nil
    self.selectedIndex = 0
    self:toast('MAP ' .. target.row .. ',' .. target.col .. ' ' .. target.name)
  end
end

function ThumbnailTools:captureScreenshot(customPath)
  local outPath = customPath
  if not outPath then
    os.execute('mkdir -p screenshots')
    local map = self:getCurrentMap()
    local mapTag = map and (tostring(map.row) .. '_' .. tostring(map.column)) or 'screen'
    outPath = string.format('screenshots/thumb_%s_%d.png', mapTag, os.time())
  end

  love.graphics.captureScreenshot(function(imgData)
    local fileData = imgData:encode('png')
    local f = io.open(outPath, 'wb')
    if f then
      f:write(fileData:getString())
      f:close()
    end
    if self.cliActive then
      love.event.quit()
    else
      self:toast('SAVED: ' .. outPath)
    end
  end)
end

function ThumbnailTools:keypressed(key)
  if key == 'f1' then
    self.flags.showHelp = not self.flags.showHelp
    return true
  elseif key == 'f2' then
    self.flags.showPaths = not self.flags.showPaths
    self:toast('PATHS: ' .. (self.flags.showPaths and 'ON' or 'OFF'))
    return true
  elseif key == 'f3' then
    self.flags.showJumperGrid = not self.flags.showJumperGrid
    self:toast('JUMPER GRID: ' .. (self.flags.showJumperGrid and 'ON' or 'OFF'))
    return true
  elseif key == 'f4' then
    self.flags.entitySelector = not self.flags.entitySelector
    if self.flags.entitySelector and not self.selectedEntity then
      self:cycleSelectedEntity()
    else
      self:toast('INSPECTOR: ' .. (self.flags.entitySelector and 'ON' or 'OFF'))
    end
    return true
  elseif key == 'f5' then
    self.flags.showColliders = not self.flags.showColliders
    self:toast('COLLIDERS: ' .. (self.flags.showColliders and 'ON' or 'OFF'))
    return true
  elseif key == 'f6' then
    self.flags.showTileGrid = not self.flags.showTileGrid
    self:toast('TILE GRID: ' .. (self.flags.showTileGrid and 'ON' or 'OFF'))
    return true
  elseif key == 'f7' then
    self.flags.paused = not self.flags.paused
    self:toast(self.flags.paused and 'FROZEN (] to step)' or 'RESUMED')
    return true
  elseif key == 'f8' then
    self.flags.hideHud = not self.flags.hideHud
    self:toast('HUD: ' .. (self.flags.hideHud and 'HIDDEN' or 'SHOWN'))
    return true
  elseif key == 'f9' then
    self:jumpToNextShowcaseMap()
    return true
  elseif key == 'f10' then
    self.flags.showVectors = not self.flags.showVectors
    self:toast('VECTORS: ' .. (self.flags.showVectors and 'ON' or 'OFF'))
    return true
  elseif key == 'f12' then
    self:captureScreenshot()
    return true
  elseif key == 'tab' then
    self:cycleSelectedEntity()
    return true
  elseif key == ']' and self.flags.paused then
    self.stepOnce = true
    return true
  end
  return false
end

function ThumbnailTools:mousepressed(x, y, button)
  if button == 1 and self.flags.entitySelector then
    local gx, gy = push:toGame(x, y)
    if gx and gy then
      self:selectAtPoint(gx, gy)
    end
  end
end

function ThumbnailTools:shouldSkipUpdate()
  if self.flags.paused then
    if self.stepOnce then
      self.stepOnce = false
      return false
    end
    return true
  end
  return false
end

function ThumbnailTools:update(dt)
  if self.toastTimer > 0 then
    self.toastTimer = math.max(0, self.toastTimer - dt)
  end
end

function ThumbnailTools:afterFinishFrame()
  if not self.cliActive then return end
  self.cliFrameCount = self.cliFrameCount + 1
  if self.cliFrameCount == self.cliFrames then
    self:captureScreenshot(self.cliOutPath)
  end
end

-- ============================================================================
-- VISUAL OVERLAY RENDERERS (Drawn inside push:start() virtual 160x144 space)
-- ============================================================================

function ThumbnailTools:getJumperGridSource()
  if self.selectedEntity and self.selectedEntity.jumperMap and #self.selectedEntity.jumperMap > 0 then
    return self.selectedEntity.jumperMap
  end
  local map = self:getCurrentMap()
  if map and map.entities then
    for _, ent in ipairs(map.entities) do
      if ent.pathEnabled and ent.jumperMap and #ent.jumperMap > 0 then
        return ent.jumperMap
      end
    end
  end
  if gPlayer and gPlayer.jumperMap and #gPlayer.jumperMap > 0 then
    return gPlayer.jumperMap
  end
  return nil
end

function ThumbnailTools:renderTileGrid()
  love.graphics.setLineWidth(1)
  love.graphics.setColor(1, 1, 1, 0.2)
  for col = 0, 10 do
    local x = col * TILE_SIZE
    love.graphics.line(x, 0, x, 8 * TILE_SIZE)
  end
  for row = 0, 8 do
    local y = row * TILE_SIZE
    love.graphics.line(0, y, 10 * TILE_SIZE, y)
  end
end

function ThumbnailTools:renderJumperGrid()
  local grid = self:getJumperGridSource()
  if not grid then return end

  local pushableTiles = {}
  local map = self:getCurrentMap()
  if map and map.collidableMapObjects then
    for _, obj in ipairs(map.collidableMapObjects) do
      if obj.classType == 'pushable' or obj.type == 'crate' or obj.type == 'boulder' then
        local tx = math.floor((obj.x + (obj.width or TILE_SIZE) / 2) / TILE_SIZE) + 1
        local ty = math.floor((obj.y + (obj.height or TILE_SIZE) / 2) / TILE_SIZE) + 1
        pushableTiles[ty .. ',' .. tx] = true
      end
    end
  end

  love.graphics.setLineWidth(1)
  for row = 1, #grid do
    for col = 1, #grid[row] do
      local val = grid[row][col]
      local x = (col - 1) * TILE_SIZE
      local y = (row - 1) * TILE_SIZE
      local isPushable = pushableTiles[row .. ',' .. col]

      if isPushable then
        love.graphics.setColor(1, 0.55, 0.1, 0.42)
        love.graphics.rectangle('fill', x + 1, y + 1, TILE_SIZE - 2, TILE_SIZE - 2)
        love.graphics.setColor(1, 0.7, 0.15, 0.95)
        love.graphics.rectangle('line', x + 0.5, y + 0.5, TILE_SIZE - 1, TILE_SIZE - 1)
      elseif val == 1 then
        love.graphics.setColor(1, 0.15, 0.2, 0.28)
        love.graphics.rectangle('fill', x + 1, y + 1, TILE_SIZE - 2, TILE_SIZE - 2)
        love.graphics.setColor(1, 0.25, 0.3, 0.65)
        love.graphics.line(x + 3, y + 3, x + TILE_SIZE - 3, y + TILE_SIZE - 3)
        love.graphics.line(x + TILE_SIZE - 3, y + 3, x + 3, y + TILE_SIZE - 3)
      else
        love.graphics.setColor(0.2, 1, 0.5, 0.22)
        love.graphics.rectangle('line', x + 0.5, y + 0.5, TILE_SIZE - 1, TILE_SIZE - 1)
      end
    end
  end
end

function ThumbnailTools:getRemainingPathNodes(ent)
  if not ent or not ent.pathNodes or #ent.pathNodes == 0 then
    return nil, 1
  end

  local ex = (ent.x or 0) + (ent.width or TILE_SIZE) / 2
  local ey = (ent.y or 0) + (ent.height or TILE_SIZE) / 2
  local closestIdx = 1
  local bestDist = math.huge

  for i, node in ipairs(ent.pathNodes) do
    local nx = (node:getX() - 0.5) * TILE_SIZE
    local ny = (node:getY() - 0.5) * TILE_SIZE
    local dx = nx - ex
    local dy = ny - ey
    local d2 = dx * dx + dy * dy
    if d2 < bestDist then
      bestDist = d2
      closestIdx = i
    end
  end

  local startIdx = closestIdx
  if ent.destinationNodeIndex and ent.destinationNodeIndex > 1 then
    startIdx = math.max(startIdx, ent.destinationNodeIndex - 1)
  end
  startIdx = math.min(startIdx, #ent.pathNodes)

  local remaining = {}
  for i = startIdx, #ent.pathNodes do
    table.insert(remaining, ent.pathNodes[i])
  end
  return remaining, startIdx
end

function ThumbnailTools:renderRedNodes()
  local map = self:getCurrentMap()
  if not map or not map.entities then return end

  love.graphics.setLineWidth(1)
  for _, ent in ipairs(map.entities) do
    local nodes = self:getRemainingPathNodes(ent)
    if nodes and #nodes > 0 then
      local total = #nodes
      for i, node in ipairs(nodes) do
        local nx = (node:getX() - 1) * TILE_SIZE
        local ny = (node:getY() - 1) * TILE_SIZE
        local t = total > 1 and ((i - 1) / (total - 1)) or 0
        local fillAlpha = 0.72 - 0.50 * t
        local borderAlpha = 0.95 - 0.55 * t
        love.graphics.setColor(1.0, 0.14, 0.18, fillAlpha)
        love.graphics.rectangle('fill', nx + 1, ny + 1, TILE_SIZE - 2, TILE_SIZE - 2)
        love.graphics.setColor(1.0, 0.35, 0.35, borderAlpha)
        love.graphics.rectangle('line', nx + 0.5, ny + 0.5, TILE_SIZE - 1, TILE_SIZE - 1)
      end
    end
  end
end

function ThumbnailTools:renderPaths()
  local map = self:getCurrentMap()
  if not map or not map.entities then return end

  local palette = {
    { 0.15, 0.95, 1.0 },
    { 1.0, 0.9, 0.15 },
    { 1.0, 0.3, 0.5 },
  }

  local idx = 0
  for _, ent in ipairs(map.entities) do
    local nodes, startIdx = self:getRemainingPathNodes(ent)
    if nodes and #nodes > 0 then
      idx = idx + 1
      local col = palette[((idx - 1) % #palette) + 1]

      for i, node in ipairs(nodes) do
        local nx = (node:getX() - 1) * TILE_SIZE
        local ny = (node:getY() - 1) * TILE_SIZE
        local origIdx = startIdx + i - 1
        local isNext = (origIdx == ent.destinationNodeIndex)
        love.graphics.setColor(col[1], col[2], col[3], isNext and 0.45 or 0.22)
        love.graphics.rectangle('fill', nx + 2, ny + 2, TILE_SIZE - 4, TILE_SIZE - 4)
        love.graphics.setColor(col[1], col[2], col[3], 0.95)
        love.graphics.setLineWidth(1)
        love.graphics.rectangle('line', nx + 1.5, ny + 1.5, TILE_SIZE - 3, TILE_SIZE - 3)
      end

      if #nodes >= 2 then
        local pts = {}
        for _, node in ipairs(nodes) do
          table.insert(pts, (node:getX() - 0.5) * TILE_SIZE)
          table.insert(pts, (node:getY() - 0.5) * TILE_SIZE)
        end
        love.graphics.setColor(0, 0, 0, 0.85)
        love.graphics.setLineWidth(3)
        love.graphics.line(pts)
        love.graphics.setColor(col[1], col[2], col[3], 1)
        love.graphics.setLineWidth(1.5)
        love.graphics.line(pts)
      end

      for i, node in ipairs(nodes) do
        local cx = (node:getX() - 0.5) * TILE_SIZE
        local cy = (node:getY() - 0.5) * TILE_SIZE
        love.graphics.setColor(0, 0, 0, 0.9)
        love.graphics.circle('fill', cx, cy, i == #nodes and 3.5 or 2.2)
        love.graphics.setColor(
          i == #nodes and 1 or col[1],
          i == #nodes and 0.25 or col[2],
          i == #nodes and 0.25 or col[3],
          1
        )
        love.graphics.circle('fill', cx, cy, i == #nodes and 2.2 or 1.4)
      end
    end
  end
  love.graphics.setLineWidth(1)
end

function ThumbnailTools:renderColliders()
  local map = self:getCurrentMap()
  love.graphics.setLineWidth(1)

  if gPlayer then
    love.graphics.setColor(0.2, 1, 0.3, 0.95)
    love.graphics.rectangle('line', math.floor(gPlayer.x) + 0.5, math.floor(gPlayer.y) + 0.5, gPlayer.width, gPlayer.height)

    if gPlayer.footCollider then
      local fc = gPlayer.footCollider
      love.graphics.setColor(1, 0.95, 0.2, 0.95)
      love.graphics.rectangle('line', math.floor(fc.x) + 0.5, math.floor(fc.y) + 0.5, fc.width, fc.height)
    end

    -- Water spell (Aquis) circle collision radius + center crosshair
    if gPlayer.aquisCasting and gPlayer.aquisProjectile then
      local ap = gPlayer.aquisProjectile
      local rad = ap.radius or 10
      love.graphics.setColor(0.2, 0.9, 1, 0.25)
      love.graphics.circle('fill', ap.x, ap.y, rad)
      love.graphics.setColor(0.2, 0.95, 1, 0.98)
      love.graphics.circle('line', ap.x, ap.y, rad)
      love.graphics.line(ap.x - 3, ap.y, ap.x + 3, ap.y)
      love.graphics.line(ap.x, ap.y - 3, ap.x, ap.y + 3)
    end
  end

  -- Active Flamme orbiting fireballs
  if sceneView and sceneView.spellcastEntities and SPELLCAST_FADE and SPELLCAST_FADE > 10 then
    local count = (gPlayer and gPlayer.spellcastCount) or #sceneView.spellcastEntities
    for i = 1, math.min(count, #sceneView.spellcastEntities) do
      local f = sceneView.spellcastEntities[i]
      if f then
        love.graphics.setColor(1, 0.35, 0.1, 0.95)
        love.graphics.rectangle('line', math.floor(f.x) + 0.5, math.floor(f.y) + 0.5, f.width or TILE_SIZE, f.height or TILE_SIZE)
      end
    end
  end

  if not map then return end

  if map.entities then
    for _, ent in ipairs(map.entities) do
      love.graphics.setColor(1, 0.2, 0.8, 0.95)
      love.graphics.rectangle('line', math.floor(ent.x) + 0.5, math.floor(ent.y) + 0.5, ent.width or TILE_SIZE, ent.height or TILE_SIZE)
    end
  end

  if map.collidableMapObjects then
    for _, obj in ipairs(map.collidableMapObjects) do
      love.graphics.setColor(1, 0.6, 0.1, 0.95)
      love.graphics.rectangle('line', math.floor(obj.x) + 0.5, math.floor(obj.y) + 0.5, obj.width or TILE_SIZE, obj.height or TILE_SIZE)
    end
  end

  if map.pits then
    for _, pit in ipairs(map.pits) do
      love.graphics.setColor(1, 0.2, 0.2, 0.85)
      love.graphics.rectangle('line', math.floor(pit.x) + 0.5, math.floor(pit.y) + 0.5, pit.width or TILE_SIZE, pit.height or TILE_SIZE)
    end
  end

  if map.chasms then
    for _, ch in ipairs(map.chasms) do
      love.graphics.setColor(0.75, 0.3, 1, 0.9)
      love.graphics.rectangle('line', math.floor(ch.x) + 0.5, math.floor(ch.y) + 0.5, ch.width or TILE_SIZE, ch.height or TILE_SIZE)
    end
  end

  if map.warpZones then
    for _, wz in ipairs(map.warpZones) do
      love.graphics.setColor(0.2, 1, 0.65, 0.9)
      love.graphics.rectangle('line', math.floor(wz.x) + 0.5, math.floor(wz.y) + 0.5, wz.width or TILE_SIZE, wz.height or TILE_SIZE)
    end
  end
end

function ThumbnailTools:renderVectors()
  local map = self:getCurrentMap()
  if not map or not map.entities then return end

  local dirVec = {
    left = { -1, 0 },
    right = { 1, 0 },
    up = { 0, -1 },
    down = { 0, 1 },
  }

  for _, ent in ipairs(map.entities) do
    local cx = ent.x + (ent.width or TILE_SIZE) / 2
    local cy = ent.y + (ent.height or TILE_SIZE) / 2
    local dv = dirVec[ent.direction]
    if dv then
      local ex = cx + dv[1] * 12
      local ey = cy + dv[2] * 12
      love.graphics.setColor(0, 0, 0, 0.85)
      love.graphics.setLineWidth(3)
      love.graphics.line(cx, cy, ex, ey)
      love.graphics.setColor(1, 0.95, 0.2, 1)
      love.graphics.setLineWidth(1.5)
      love.graphics.line(cx, cy, ex, ey)
    end
  end
  love.graphics.setLineWidth(1)
end

function ThumbnailTools:renderEntityInspector()
  local ent = self.selectedEntity
  if not ent then return end

  local x = math.floor(ent.x)
  local y = math.floor(ent.y)
  local w = ent.width or TILE_SIZE
  local h = ent.height or TILE_SIZE

  love.graphics.setLineWidth(1)
  love.graphics.setColor(0, 0, 0, 0.9)
  love.graphics.rectangle('line', x - 1.5, y - 1.5, w + 3, h + 3)
  love.graphics.setColor(0.22, 0.9, 1, 1)
  love.graphics.rectangle('line', x - 0.5, y - 0.5, w + 1, h + 1)

  local lines = {}
  local tileX = math.floor((ent.x + w / 2) / TILE_SIZE) + 1
  local tileY = math.floor((ent.y + h / 2) / TILE_SIZE) + 1
  table.insert(lines, string.upper(tostring(ent.type or 'OBJ')) .. ' [' .. tileX .. ',' .. tileY .. ']')

  if ent.direction then
    table.insert(lines, 'dir: ' .. tostring(ent.direction))
  end
  if ent.axisAligned ~= nil then
    table.insert(lines, 'aligned: ' .. tostring(ent.axisAligned))
  end
  if ent.pathNodes and #ent.pathNodes > 0 then
    table.insert(lines, 'path: ' .. tostring(ent.destinationNodeIndex or 1) .. '/' .. tostring(#ent.pathNodes))
  end
  if ent.walkSpeed then
    table.insert(lines, 'spd: ' .. tostring(ent.walkSpeed))
  end
  if ent.health ~= nil then
    table.insert(lines, 'hp: ' .. tostring(ent.health))
  end
  if ent.resonanceState then
    table.insert(lines, 'res: ' .. tostring(ent.resonanceState))
  end

  local boxW = 84
  local boxH = #lines * 9 + 6
  local bx = (ent.x < VIRTUAL_WIDTH / 2) and (VIRTUAL_WIDTH - boxW - 4) or 4
  local by = 4

  love.graphics.setColor(0.03, 0.06, 0.1, 0.86)
  love.graphics.rectangle('fill', bx, by, boxW, boxH)
  love.graphics.setColor(0.22, 0.78, 0.88, 0.95)
  love.graphics.rectangle('line', bx + 0.5, by + 0.5, boxW - 1, boxH - 1)

  love.graphics.setFont(pixelFont)
  for i, line in ipairs(lines) do
    love.graphics.setColor(i == 1 and {0.22, 0.92, 1, 1} or {1, 1, 1, 1})
    love.graphics.print(line, bx + 3, by + 3 + (i - 1) * 9)
  end
end

function ThumbnailTools:renderHelp()
  local lines = {
    'THUMB TOOLS (F1)',
    'F2 PATHS  F3 GRID',
    'F4 SELECT F5 BOXES',
    'F6 TILES  F7 FREEZE',
    'F8 HUD    F9 MAP',
    'F10 VEC   F12 SNAP',
  }
  local bx, by, bw, bh = 4, 4, 152, #lines * 10 + 6
  love.graphics.setColor(0.03, 0.06, 0.1, 0.88)
  love.graphics.rectangle('fill', bx, by, bw, bh)
  love.graphics.setColor(0.22, 0.78, 0.88, 0.95)
  love.graphics.rectangle('line', bx + 0.5, by + 0.5, bw - 1, bh - 1)

  love.graphics.setFont(pixelFont)
  for i, line in ipairs(lines) do
    love.graphics.setColor(i == 1 and {0.22, 0.92, 1, 1} or {0.9, 0.95, 1, 1})
    love.graphics.print(line, bx + 4, by + 3 + (i - 1) * 10)
  end
end

function ThumbnailTools:renderToast()
  if self.toastTimer <= 0 or self.toastText == '' or self.cliActive then return end
  love.graphics.setFont(pixelFont)
  local w = math.min(VIRTUAL_WIDTH - 8, #self.toastText * 6 + 10)
  local x = math.floor((VIRTUAL_WIDTH - w) / 2)
  local y = VIRTUAL_HEIGHT - 28
  love.graphics.setColor(0.03, 0.06, 0.1, 0.86)
  love.graphics.rectangle('fill', x, y, w, 12)
  love.graphics.setColor(0.22, 0.9, 1, 1)
  love.graphics.rectangle('line', x + 0.5, y + 0.5, w - 1, 11)
  love.graphics.setColor(1, 1, 1, 1)
  love.graphics.print(self.toastText, x + 4, y + 2)
end

function ThumbnailTools:renderAxisOverlay()
  if not gPlayer then return end
  local px = gPlayer.x + (gPlayer.width or TILE_SIZE) / 2
  local py = gPlayer.y + (gPlayer.height or TILE_SIZE) / 2

  -- Subtle vertical Y-axis guide through player
  love.graphics.setLineWidth(1)
  love.graphics.setColor(0.22, 0.9, 1, 0.45)
  for y = 0, VIRTUAL_HEIGHT - 16, 6 do
    love.graphics.line(px, y, px, math.min(VIRTUAL_HEIGHT - 16, y + 3))
  end

  -- Highlighted horizontal X-axis lock-on band through player
  love.graphics.setColor(1, 0.2, 0.2, 0.18)
  love.graphics.rectangle('fill', 0, gPlayer.y, VIRTUAL_WIDTH, TILE_SIZE)
  love.graphics.setColor(1, 0.3, 0.2, 0.95)
  love.graphics.line(0, py, VIRTUAL_WIDTH, py)

  -- Highlight lock-on beam between aligned enemy and player
  local map = self:getCurrentMap()
  if map and map.entities then
    for _, ent in ipairs(map.entities) do
      local ey = ent.y + (ent.height or TILE_SIZE) / 2
      if math.abs(ey - py) <= 6 then
        local ex = ent.x + (ent.width or TILE_SIZE) / 2
        love.graphics.setColor(0, 0, 0, 0.75)
        love.graphics.setLineWidth(3)
        love.graphics.line(ex, ey, px, py)
        love.graphics.setColor(1, 0.92, 0.2, 1)
        love.graphics.setLineWidth(1.5)
        love.graphics.line(ex, ey, px, py)
      end
    end
  end
  love.graphics.setLineWidth(1)
end

function ThumbnailTools:renderForegroundSprites()
  local map = self:getCurrentMap()
  love.graphics.push('all')
  love.graphics.setColor(1, 1, 1, 1)

  -- Re-draw pushables / crates on top of ground overlays
  if map and map.collidableMapObjects then
    for _, obj in ipairs(map.collidableMapObjects) do
      if obj.render then
        obj:render()
      end
    end
  end

  -- Re-draw enemies / entities on top of ground overlays
  if map and map.entities then
    for _, ent in ipairs(map.entities) do
      if ent.render then
        ent:render(0, 0)
      end
    end
  end

  -- Re-draw Tashio on top of ground overlays
  if gPlayer and gPlayer.render then
    gPlayer:render(0, 0)
  end

  -- Re-draw active Flamme fireballs on top
  if sceneView and sceneView.spellcastEntities and SPELLCAST_FADE and SPELLCAST_FADE > 10 then
    love.graphics.setColor(1, 1, 1, SPELLCAST_FADE / 225)
    local count = (gPlayer and gPlayer.spellcastCount) or #sceneView.spellcastEntities
    for i = 1, math.min(count, #sceneView.spellcastEntities) do
      local f = sceneView.spellcastEntities[i]
      if f and f.render then
        f:render()
      end
    end
  end

  love.graphics.pop()
end

function ThumbnailTools:render()
  love.graphics.push('all')
  local hasUnderlay = self.flags.showTileGrid or self.flags.showJumperGrid or self.flags.showAxis or self.flags.showPaths or self.flags.showRedNodes or self.flags.showColliders or self.flags.showVectors

  -- 1. World-space debug overlays (drawn beneath sprites so Tashio & entities are never obscured)
  if self.flags.showTileGrid then
    self:renderTileGrid()
  end
  if self.flags.showJumperGrid then
    self:renderJumperGrid()
  end
  if self.flags.showAxis then
    self:renderAxisOverlay()
  end
  if self.flags.showRedNodes then
    self:renderRedNodes()
  end
  if self.flags.showPaths then
    self:renderPaths()
  end
  if self.flags.showColliders then
    self:renderColliders()
  end
  if self.flags.showVectors then
    self:renderVectors()
  end

  -- 2. Re-draw foreground characters, enemies, crates, and spells cleanly on top
  if hasUnderlay and gStateMachine and gStateMachine.current and gStateMachine.current.stateName == 'PlayState' then
    self:renderForegroundSprites()
  end

  -- 3. Corner/HUD-space UI overlays (never overlap sprites)
  if self.flags.entitySelector then
    self:renderEntityInspector()
  end
  if self.flags.showHelp then
    self:renderHelp()
  end
  self:renderToast()
  love.graphics.pop()
end
