(() => {
  const WIDTH = 1280;
  const HEIGHT = 720;
  const STORAGE_KEY = "yt_thumbnail_studio_v2";

  const FONT_MAP = {
    oswald: { family: "'Oswald Heavy', 'Oswald', Impact, sans-serif", weight: 700 },
    anton: { family: "'Anton', Impact, sans-serif", weight: 400 },
    lilita: { family: "'Lilita One', Impact, sans-serif", weight: 400 },
    montserrat: { family: "'Montserrat', sans-serif", weight: 900 },
    bebas: { family: "'Bebas Neue', Impact, sans-serif", weight: 400 },
  };

  const DEFAULT_STATE = {
    titleText: "WATER SPELL PART 4\nRENDERING",
    titleUppercase: true,
    titleSize: 116,
    letterSpacing: 5,
    textScaleY: 86,
    textScaleX: 106,
    titleColor: "#FFF22B",
    titleGradientEnabled: false,
    titleColor2: "#FFAE00",
    fontFamily: "oswald",
    titleStroke: 18,
    titleLineHeight: 1.06,
    titleX: 40,
    titleY: 42,
    titleShadow: false,
    titleGlow: false,
    titleGlowStrength: 45,

    devlogShow: true,
    devlogText: "DEVLOG",
    devlogColor: "#2BFF2B",
    devlogSize: 122,
    devlogX: 32,
    devlogY: 12,

    tagShow: true,
    tagText: "Lua",
    tagColor: "#FF9429",
    tagSize: 120,
    tagX: 38,
    tagY: 148,

    bgZoom: 100,
    bgOffsetX: 0,
    bgOffsetY: 0,
    pixelCrisp: true,
    bgScrim: 0,
    bgBrightness: 100,
    bgContrast: 100,
    bgSaturation: 100,

    showSafeZone: true,
    callouts: [],
    calloutDefaults: {},
  };

  let state = loadState();
  if (!Array.isArray(state.callouts)) state.callouts = [];
  if (!state.calloutDefaults || typeof state.calloutDefaults !== "object") {
    state.calloutDefaults = {};
  }
  let selectedCalloutId = null;
  let bgImage = null;
  let overlayImage = null;
  let customFontName = null;

  // DOM refs
  const canvas = document.getElementById("thumbCanvas");
  const ctx = canvas.getContext("2d");
  const previewDesktopCanvas = document.getElementById("previewDesktopCanvas");
  const previewDesktopCtx = previewDesktopCanvas.getContext("2d");
  const previewMobileCanvas = document.getElementById("previewMobileCanvas");
  const previewMobileCtx = previewMobileCanvas.getContext("2d");
  const previewDesktopTitle = document.getElementById("previewDesktopTitle");
  const previewMobileTitle = document.getElementById("previewMobileTitle");
  const canvasShell = document.getElementById("canvasShell");
  const dropZone = document.getElementById("dropZone");
  const fileInput = document.getElementById("fileInput");
  const overlayInput = document.getElementById("overlayInput");
  const btnClearOverlay = document.getElementById("btnClearOverlay");
  const customFontInput = document.getElementById("customFontInput");
  const fileInfo = document.getElementById("fileInfo");
  const toastEl = document.getElementById("toast");

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && typeof saved === "object") {
        // Migrate untouched old default devlogY (28) to the new balanced default (12)
        if (saved.devlogY === 28) saved.devlogY = DEFAULT_STATE.devlogY;
        return { ...DEFAULT_STATE, ...saved };
      }
    } catch {
      // ignore storage errors
    }
    return { ...DEFAULT_STATE };
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  // Build a pixel-art style placeholder background so the first load looks great immediately
  const placeholderCanvas = createPlaceholderBg();
  function createPlaceholderBg() {
    const c = document.createElement("canvas");
    c.width = 160;
    c.height = 90;
    const p = c.getContext("2d");
    const colors = ["#0a3c4a", "#0d4c5c", "#0f596b", "#08313d", "#184f5e"];
    for (let y = 0; y < 90; y += 3) {
      for (let x = 0; x < 160; x += 3) {
        const hash = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453);
        const idx = Math.floor((hash % 1) * colors.length);
        p.fillStyle = colors[idx];
        p.fillRect(x, y, 3, 3);
        if ((x + y) % 18 === 0) {
          p.fillStyle = "#5f7a58";
          p.fillRect(x, y, 2, 2);
        }
      }
    }
    // Subtle dark vignette
    const grad = p.createRadialGradient(80, 45, 25, 80, 45, 95);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(0,0,0,0.45)");
    p.fillStyle = grad;
    p.fillRect(0, 0, 160, 90);
    return c;
  }

  function getActiveFont(sizePx) {
    if (state.fontFamily === "custom" && customFontName) {
      return `700 ${sizePx}px "${customFontName}", Impact, sans-serif`;
    }
    const f = FONT_MAP[state.fontFamily] || FONT_MAP.oswald;
    return `${f.weight} ${sizePx}px ${f.family}`;
  }

  function drawStrokedText(targetCtx, text, x, y, options) {
    const {
      size,
      color,
      color2,
      useGradient,
      strokeWidth,
      align = "left",
      baseline = "top",
      shadow = false,
      glow = false,
      glowStrength = 45,
      tracking = 0,
      scaleX = 1,
      scaleY = 1,
    } = options;

    targetCtx.save();
    targetCtx.translate(x, y);
    targetCtx.scale(scaleX, scaleY);
    targetCtx.font = getActiveFont(size);
    targetCtx.textAlign = "left";
    targetCtx.textBaseline = baseline;
    targetCtx.lineJoin = "round";
    targetCtx.miterLimit = 2;

    // Pre-compute glyph positions with custom tracking (works identically in all browsers)
    const chars = Array.from(text);
    const widths = chars.map((ch) => targetCtx.measureText(ch).width);
    const totalWidth =
      widths.reduce((sum, w) => sum + w, 0) +
      Math.max(0, chars.length - 1) * tracking;

    let startX = 0;
    if (align === "right") startX = -totalWidth;
    else if (align === "center") startX = -totalWidth / 2;

    const positions = [];
    let cursor = startX;
    for (let i = 0; i < chars.length; i++) {
      positions.push(cursor);
      cursor += widths[i] + tracking;
    }

    // Optional subtle white outer glow behind the black border
    if (glow) {
      targetCtx.save();
      const alpha = Math.min(1, Math.max(0.1, glowStrength / 100));
      targetCtx.shadowColor = `rgba(255, 255, 255, ${alpha})`;
      targetCtx.shadowBlur = Math.max(12, size * 0.16);
      targetCtx.shadowOffsetX = 0;
      targetCtx.shadowOffsetY = 0;
      targetCtx.lineWidth = Math.max(2, strokeWidth);
      targetCtx.strokeStyle = "#000000";
      for (let i = 0; i < chars.length; i++) {
        targetCtx.strokeText(chars[i], positions[i], 0);
      }
      targetCtx.restore();
    }

    if (shadow) {
      targetCtx.shadowColor = "rgba(0, 0, 0, 0.72)";
      targetCtx.shadowBlur = Math.max(8, size * 0.12);
      targetCtx.shadowOffsetX = 0;
      targetCtx.shadowOffsetY = Math.max(4, size * 0.05);
    }

    // Pass 1: Draw all outer strokes first so adjacent outlines never cover letter fills
    if (strokeWidth > 0) {
      targetCtx.lineWidth = strokeWidth;
      targetCtx.strokeStyle = "#000000";
      for (let i = 0; i < chars.length; i++) {
        targetCtx.strokeText(chars[i], positions[i], 0);
      }
    }

    // Clear shadow for crisp fill on top of stroke
    targetCtx.shadowColor = "transparent";
    targetCtx.shadowBlur = 0;
    targetCtx.shadowOffsetX = 0;
    targetCtx.shadowOffsetY = 0;

    if (useGradient && color2) {
      const topY = baseline === "bottom" ? -size : baseline === "middle" ? -size / 2 : 0;
      const grad = targetCtx.createLinearGradient(0, topY, 0, topY + size);
      grad.addColorStop(0.15, color);
      grad.addColorStop(0.95, color2);
      targetCtx.fillStyle = grad;
    } else {
      targetCtx.fillStyle = color;
    }

    // Pass 2: Draw all fills
    for (let i = 0; i < chars.length; i++) {
      targetCtx.fillText(chars[i], positions[i], 0);
    }
    targetCtx.restore();
  }

  function getArrowControlPoint(co) {
    const mx = (co.x1 + co.x2) / 2;
    const my = (co.y1 + co.y2) / 2;
    const dx = co.x2 - co.x1;
    const dy = co.y2 - co.y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    return { cx: mx + nx * (co.curve || 0), cy: my + ny * (co.curve || 0) };
  }

  function drawCallout(targetCtx, co, isSelected, includeGuides) {
    targetCtx.save();

    if (co.type === "arrow") {
      const { cx, cy } = getArrowControlPoint(co);
      const angle = Math.atan2(co.y2 - cy, co.x2 - cx);
      const headLen = co.headSize || 38;
      const headSpread = Math.PI / 6.2;

      // End shaft slightly inside the arrowhead base so tip stays sharp
      const shaftEndX = co.x2 - Math.cos(angle) * (headLen * 0.55);
      const shaftEndY = co.y2 - Math.sin(angle) * (headLen * 0.55);

      const pLeftX = co.x2 - Math.cos(angle - headSpread) * headLen;
      const pLeftY = co.y2 - Math.sin(angle - headSpread) * headLen;
      const pRightX = co.x2 - Math.cos(angle + headSpread) * headLen;
      const pRightY = co.y2 - Math.sin(angle + headSpread) * headLen;

      const drawArrowShape = (strokeColor, width, isBorder) => {
        targetCtx.lineCap = "round";
        targetCtx.lineJoin = "round";

        // Shaft
        targetCtx.beginPath();
        targetCtx.moveTo(co.x1, co.y1);
        targetCtx.quadraticCurveTo(cx, cy, shaftEndX, shaftEndY);
        targetCtx.strokeStyle = strokeColor;
        targetCtx.lineWidth = width;
        targetCtx.stroke();

        // Arrowhead
        targetCtx.beginPath();
        targetCtx.moveTo(co.x2, co.y2);
        targetCtx.lineTo(pLeftX, pLeftY);
        targetCtx.lineTo(pRightX, pRightY);
        targetCtx.closePath();

        if (isBorder) {
          targetCtx.strokeStyle = strokeColor;
          targetCtx.lineWidth = co.outline * 2;
          targetCtx.stroke();
        } else {
          targetCtx.fillStyle = strokeColor;
          targetCtx.fill();
        }
      };

      if (co.outline > 0) {
        drawArrowShape("#000000", co.thickness + co.outline * 2, true);
      }
      drawArrowShape(co.color, co.thickness, false);

      if (includeGuides && isSelected) {
        // Draw endpoint handles
        [
          { x: co.x1, y: co.y1 },
          { x: co.x2, y: co.y2 },
        ].forEach((pt) => {
          targetCtx.beginPath();
          targetCtx.arc(pt.x, pt.y, 10, 0, Math.PI * 2);
          targetCtx.fillStyle = "#FFFFFF";
          targetCtx.fill();
          targetCtx.lineWidth = 3;
          targetCtx.strokeStyle = "#38C6E0";
          targetCtx.stroke();
        });
      }
    } else if (co.type === "circle") {
      const r = co.r ?? co.rx ?? 110;
      targetCtx.translate(co.x, co.y);

      if (co.outline > 0) {
        targetCtx.beginPath();
        targetCtx.arc(0, 0, r, 0, Math.PI * 2);
        targetCtx.strokeStyle = "#000000";
        targetCtx.lineWidth = co.thickness + co.outline * 2;
        targetCtx.stroke();
      }

      targetCtx.beginPath();
      targetCtx.arc(0, 0, r, 0, Math.PI * 2);
      targetCtx.strokeStyle = co.color;
      targetCtx.lineWidth = co.thickness;
      targetCtx.stroke();

      if (includeGuides && isSelected) {
        targetCtx.strokeStyle = "#38C6E0";
        targetCtx.lineWidth = 2;
        targetCtx.setLineDash([6, 4]);
        const box = r + co.thickness / 2 + 8;
        targetCtx.strokeRect(-box, -box, box * 2, box * 2);
      }
    } else if (co.type === "label") {
      targetCtx.translate(co.x, co.y);
      targetCtx.rotate(((co.rotation || 0) * Math.PI) / 180);

      drawStrokedText(targetCtx, co.text || "LABEL", 0, 0, {
        size: co.size,
        color: co.color,
        strokeWidth: co.outline * 2,
        align: "center",
        baseline: "middle",
        shadow: state.titleShadow,
        glow: state.titleGlow,
        glowStrength: state.titleGlowStrength,
        tracking: Math.max(0, state.letterSpacing * 0.6),
        scaleX: state.textScaleX / 100,
        scaleY: state.textScaleY / 100,
      });

      if (includeGuides && isSelected) {
        targetCtx.font = getActiveFont(co.size);
        const w = targetCtx.measureText(co.text || "LABEL").width * (state.textScaleX / 100) + 28;
        const h = co.size * (state.textScaleY / 100) + 22;
        targetCtx.strokeStyle = "#38C6E0";
        targetCtx.lineWidth = 2;
        targetCtx.setLineDash([6, 4]);
        targetCtx.strokeRect(-w / 2, -h / 2, w, h);
      }
    }

    targetCtx.restore();
  }

  function renderThumbnail(targetCtx, includeGuides = false) {
    targetCtx.clearRect(0, 0, WIDTH, HEIGHT);

    // 1. Background Screenshot (or placeholder)
    targetCtx.save();
    targetCtx.fillStyle = "#08141c";
    targetCtx.fillRect(0, 0, WIDTH, HEIGHT);

    const filterStr = `brightness(${state.bgBrightness}%) contrast(${state.bgContrast}%) saturate(${state.bgSaturation}%)`;
    targetCtx.filter = filterStr;
    targetCtx.imageSmoothingEnabled = !state.pixelCrisp;
    targetCtx.imageSmoothingQuality = "high";

    if (bgImage) {
      const baseScale = Math.max(WIDTH / bgImage.width, HEIGHT / bgImage.height);
      const scale = baseScale * (state.bgZoom / 100);
      const drawW = bgImage.width * scale;
      const drawH = bgImage.height * scale;
      const drawX = (WIDTH - drawW) / 2 + state.bgOffsetX;
      const drawY = (HEIGHT - drawH) / 2 + state.bgOffsetY;
      targetCtx.drawImage(bgImage, drawX, drawY, drawW, drawH);
    } else {
      targetCtx.drawImage(placeholderCanvas, 0, 0, WIDTH, HEIGHT);
    }
    targetCtx.restore();

    // 2. Optional Top-Left Dark Scrim
    if (state.bgScrim > 0) {
      targetCtx.save();
      const alpha = state.bgScrim / 100;
      const scrim = targetCtx.createLinearGradient(0, 0, 0, HEIGHT * 0.65);
      scrim.addColorStop(0, `rgba(0, 0, 0, ${alpha})`);
      scrim.addColorStop(1, "rgba(0, 0, 0, 0)");
      targetCtx.fillStyle = scrim;
      targetCtx.fillRect(0, 0, WIDTH, HEIGHT * 0.65);
      targetCtx.restore();
    }

    // 3. Optional Custom Transparent PNG Overlay
    if (overlayImage) {
      targetCtx.save();
      targetCtx.imageSmoothingEnabled = true;
      targetCtx.drawImage(overlayImage, 0, 0, WIDTH, HEIGHT);
      targetCtx.restore();
    }

    // 4. Main Title (Top-Left)
    const rawTitle = state.titleText || "";
    const displayTitle = state.titleUppercase ? rawTitle.toUpperCase() : rawTitle;
    const lines = displayTitle.split("\n");
    const scaleX = state.textScaleX / 100;
    const scaleY = state.textScaleY / 100;
    const lineStep = state.titleSize * scaleY * state.titleLineHeight;

    lines.forEach((line, idx) => {
      if (!line.trim()) return;
      drawStrokedText(targetCtx, line, state.titleX, state.titleY + idx * lineStep, {
        size: state.titleSize,
        color: state.titleColor,
        color2: state.titleColor2,
        useGradient: state.titleGradientEnabled,
        strokeWidth: state.titleStroke,
        align: "left",
        baseline: "top",
        shadow: state.titleShadow,
        glow: state.titleGlow,
        glowStrength: state.titleGlowStrength,
        tracking: state.letterSpacing,
        scaleX,
        scaleY,
      });
    });

    // 5. Bottom-Left Badge (DEVLOG)
    if (state.devlogShow && state.devlogText.trim()) {
      drawStrokedText(targetCtx, state.devlogText, state.devlogX, HEIGHT - state.devlogY, {
        size: state.devlogSize,
        color: state.devlogColor,
        strokeWidth: state.titleStroke,
        align: "left",
        baseline: "bottom",
        shadow: state.titleShadow,
        glow: state.titleGlow,
        glowStrength: state.titleGlowStrength,
        tracking: state.letterSpacing,
        scaleX,
        scaleY,
      });
    }

    // 6. Bottom-Right Badge (Lua)
    if (state.tagShow && state.tagText.trim()) {
      drawStrokedText(targetCtx, state.tagText, WIDTH - state.tagX, HEIGHT - state.tagY, {
        size: state.tagSize,
        color: state.tagColor,
        strokeWidth: state.titleStroke,
        align: "right",
        baseline: "bottom",
        shadow: state.titleShadow,
        glow: state.titleGlow,
        glowStrength: state.titleGlowStrength,
        tracking: state.letterSpacing,
        scaleX,
        scaleY,
      });
    }

    // 6.5 Callouts (Arrows, Circles, Labels)
    for (const co of state.callouts) {
      drawCallout(targetCtx, co, co.id === selectedCalloutId, includeGuides);
    }

    // 7. YouTube Timestamp Safe-Zone Guide (Preview only)
    if (includeGuides && state.showSafeZone) {
      targetCtx.save();
      const boxW = 148;
      const boxH = 54;
      const boxX = WIDTH - boxW - 22;
      const boxY = HEIGHT - boxH - 22;

      targetCtx.fillStyle = "rgba(0, 0, 0, 0.78)";
      roundRect(targetCtx, boxX, boxY, boxW, boxH, 10);
      targetCtx.fill();

      targetCtx.strokeStyle = "rgba(255, 255, 255, 0.35)";
      targetCtx.lineWidth = 2;
      targetCtx.setLineDash([6, 4]);
      roundRect(targetCtx, boxX - 6, boxY - 6, boxW + 12, boxH + 12, 13);
      targetCtx.stroke();

      targetCtx.fillStyle = "#FFFFFF";
      targetCtx.font = "700 32px -apple-system, BlinkMacSystemFont, Roboto, sans-serif";
      targetCtx.textAlign = "center";
      targetCtx.textBaseline = "middle";
      targetCtx.fillText("14:22", boxX + boxW / 2, boxY + boxH / 2 + 1);
      targetCtx.restore();
    }
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function render() {
    renderThumbnail(ctx, true);

    // Update YouTube actual-size previews (without editor guides)
    const offscreen = document.createElement("canvas");
    offscreen.width = WIDTH;
    offscreen.height = HEIGHT;
    renderThumbnail(offscreen.getContext("2d"), false);

    previewDesktopCtx.clearRect(0, 0, previewDesktopCanvas.width, previewDesktopCanvas.height);
    previewDesktopCtx.drawImage(offscreen, 0, 0, previewDesktopCanvas.width, previewDesktopCanvas.height);

    previewMobileCtx.clearRect(0, 0, previewMobileCanvas.width, previewMobileCanvas.height);
    previewMobileCtx.drawImage(offscreen, 0, 0, previewMobileCanvas.width, previewMobileCanvas.height);

    const previewTitle = (state.titleText || "Untitled Devlog")
      .replace(/\s+/g, " ")
      .trim();
    previewDesktopTitle.textContent = previewTitle;
    previewMobileTitle.textContent = previewTitle;
  }

  // Bind UI controls to state
  function syncUIFromState() {
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (el.type === "checkbox") el.checked = Boolean(val);
      else el.value = val;
    };

    setVal("titleText", state.titleText);
    setVal("titleUppercase", state.titleUppercase);
    setVal("titleSize", state.titleSize);
    setVal("letterSpacing", state.letterSpacing);
    setVal("textScaleY", state.textScaleY);
    setVal("textScaleX", state.textScaleX);
    setVal("titleColor", state.titleColor);
    setVal("titleColorHex", state.titleColor);
    setVal("titleGradientEnabled", state.titleGradientEnabled);
    setVal("titleColor2", state.titleColor2);
    setVal("titleColor2Hex", state.titleColor2);
    setVal("fontFamily", state.fontFamily);
    setVal("titleStroke", state.titleStroke);
    setVal("titleLineHeight", state.titleLineHeight);
    setVal("titleX", state.titleX);
    setVal("titleY", state.titleY);
    setVal("titleShadow", state.titleShadow);
    setVal("titleGlow", state.titleGlow);
    setVal("titleGlowStrength", state.titleGlowStrength);
    const glowRow = document.getElementById("titleGlowRow");
    if (glowRow) glowRow.style.display = state.titleGlow ? "flex" : "none";

    setVal("devlogShow", state.devlogShow);
    setVal("devlogText", state.devlogText);
    setVal("devlogColor", state.devlogColor);
    setVal("devlogColorHex", state.devlogColor);
    setVal("devlogSize", state.devlogSize);
    setVal("devlogX", state.devlogX);
    setVal("devlogY", state.devlogY);

    setVal("tagShow", state.tagShow);
    setVal("tagText", state.tagText);
    setVal("tagColor", state.tagColor);
    setVal("tagColorHex", state.tagColor);
    setVal("tagSize", state.tagSize);
    setVal("tagX", state.tagX);
    setVal("tagY", state.tagY);

    setVal("bgZoom", state.bgZoom);
    setVal("bgOffsetX", state.bgOffsetX);
    setVal("bgOffsetY", state.bgOffsetY);
    setVal("pixelCrisp", state.pixelCrisp);
    setVal("bgScrim", state.bgScrim);
    setVal("bgBrightness", state.bgBrightness);
    setVal("bgContrast", state.bgContrast);
    setVal("bgSaturation", state.bgSaturation);
    setVal("showSafeZone", state.showSafeZone);
    syncPreviewDrawer();

    updateValueLabels();
    highlightActiveSwatch();
  }

  function syncPreviewDrawer() {
    const drawer = document.getElementById("ytPreviewDrawer");
    if (!drawer) return;
    drawer.hidden = !state.showSafeZone;
    drawer.open = Boolean(state.showSafeZone);
  }

  function updateValueLabels() {
    const setText = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    setText("bgZoomVal", `${state.bgZoom}%`);
    setText("bgOffsetXVal", `${state.bgOffsetX}px`);
    setText("bgOffsetYVal", `${state.bgOffsetY}px`);
    setText("bgScrimVal", `${state.bgScrim}%`);
    setText("bgBrightnessVal", `${state.bgBrightness}%`);
    setText("bgContrastVal", `${state.bgContrast}%`);
    setText("bgSaturationVal", `${state.bgSaturation}%`);
    setText("titleSizeVal", `${state.titleSize}px`);
    setText("letterSpacingVal", `${state.letterSpacing}px`);
    setText("textScaleYVal", `${state.textScaleY}%`);
    setText("textScaleXVal", `${state.textScaleX}%`);
    setText("titleStrokeVal", `${state.titleStroke}px`);
    setText("titleLineHeightVal", Number(state.titleLineHeight).toFixed(2));
    setText("titleXVal", `${state.titleX}px`);
    setText("titleYVal", `${state.titleY}px`);
    setText("titleGlowStrengthVal", `${state.titleGlowStrength}%`);
    const glowRow = document.getElementById("titleGlowRow");
    if (glowRow) glowRow.style.display = state.titleGlow ? "flex" : "none";
    setText("devlogSizeVal", `${state.devlogSize}px`);
    setText("devlogXVal", `${state.devlogX}`);
    setText("devlogYVal", `${state.devlogY}`);
    setText("tagSizeVal", `${state.tagSize}px`);
    setText("tagXVal", `${state.tagX}`);
    setText("tagYVal", `${state.tagY}`);
  }

  function highlightActiveSwatch() {
    const cur = state.titleColor.toUpperCase();
    document.querySelectorAll("#colorSwatches .swatch").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.color.toUpperCase() === cur);
    });
  }

  function bindInput(id, key, parser = (v) => v) {
    const el = document.getElementById(id);
    if (!el) return;
    const ev = el.type === "checkbox" || el.tagName === "SELECT" ? "change" : "input";
    el.addEventListener(ev, () => {
      state[key] = el.type === "checkbox" ? el.checked : parser(el.value);
      updateValueLabels();
      saveState();
      render();
    });
    if (el.type === "range") {
      el.title = "Double-click to reset to default";
      el.addEventListener("dblclick", () => {
        if (key in DEFAULT_STATE) {
          state[key] = DEFAULT_STATE[key];
          el.value = DEFAULT_STATE[key];
          updateValueLabels();
          saveState();
          render();
        }
      });
    }
  }

  function bindColorPair(pickerId, hexId, key, onUpdate) {
    const picker = document.getElementById(pickerId);
    const hex = document.getElementById(hexId);
    picker.addEventListener("input", () => {
      state[key] = picker.value.toUpperCase();
      hex.value = state[key];
      if (onUpdate) onUpdate();
      saveState();
      render();
    });
    hex.addEventListener("input", () => {
      const val = hex.value.trim();
      if (/^#[0-9a-fA-F]{6}$/.test(val)) {
        state[key] = val.toUpperCase();
        picker.value = state[key];
        if (onUpdate) onUpdate();
        saveState();
        render();
      }
    });
  }

  // Wire all inputs
  bindInput("titleText", "titleText");
  bindInput("titleUppercase", "titleUppercase");
  bindInput("titleSize", "titleSize", Number);
  bindInput("letterSpacing", "letterSpacing", Number);
  bindInput("textScaleY", "textScaleY", Number);
  bindInput("textScaleX", "textScaleX", Number);
  bindInput("titleGradientEnabled", "titleGradientEnabled");
  bindInput("fontFamily", "fontFamily");
  bindInput("titleStroke", "titleStroke", Number);
  bindInput("titleLineHeight", "titleLineHeight", Number);
  bindInput("titleX", "titleX", Number);
  bindInput("titleY", "titleY", Number);
  bindInput("titleShadow", "titleShadow");
  bindInput("titleGlow", "titleGlow");
  bindInput("titleGlowStrength", "titleGlowStrength", Number);

  bindInput("devlogShow", "devlogShow");
  bindInput("devlogText", "devlogText");
  bindInput("devlogSize", "devlogSize", Number);
  bindInput("devlogX", "devlogX", Number);
  bindInput("devlogY", "devlogY", Number);

  bindInput("tagShow", "tagShow");
  bindInput("tagText", "tagText");
  bindInput("tagSize", "tagSize", Number);
  bindInput("tagX", "tagX", Number);
  bindInput("tagY", "tagY", Number);

  bindInput("bgZoom", "bgZoom", Number);
  bindInput("bgOffsetX", "bgOffsetX", Number);
  bindInput("bgOffsetY", "bgOffsetY", Number);
  bindInput("pixelCrisp", "pixelCrisp");
  bindInput("bgScrim", "bgScrim", Number);
  bindInput("bgBrightness", "bgBrightness", Number);
  bindInput("bgContrast", "bgContrast", Number);
  bindInput("bgSaturation", "bgSaturation", Number);
  bindInput("showSafeZone", "showSafeZone");
  document.getElementById("showSafeZone").addEventListener("change", syncPreviewDrawer);

  bindColorPair("titleColor", "titleColorHex", "titleColor", highlightActiveSwatch);
  bindColorPair("titleColor2", "titleColor2Hex", "titleColor2");
  bindColorPair("devlogColor", "devlogColorHex", "devlogColor");
  bindColorPair("tagColor", "tagColorHex", "tagColor");

  // Swatch buttons
  document.querySelectorAll("#colorSwatches .swatch").forEach((btn) => {
    btn.addEventListener("click", () => {
      const color = btn.dataset.color.toUpperCase();
      state.titleColor = color;
      document.getElementById("titleColor").value = color;
      document.getElementById("titleColorHex").value = color;
      highlightActiveSwatch();
      saveState();
      render();
    });
  });

  // Image loading (file picker, drag & drop, paste)
  function loadBgFile(file) {
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        bgImage = img;
        state.bgZoom = 100;
        state.bgOffsetX = 0;
        state.bgOffsetY = 0;
        syncUIFromState();
        saveState();
        render();
        document.getElementById("dropLabel").textContent = file.name || "Screenshot loaded";
        fileInfo.textContent = `${file.name || "Pasted image"} (${img.width}×${img.height})`;
        showToast("Screenshot loaded");
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  dropZone.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", (e) => {
    if (e.target.files[0]) loadBgFile(e.target.files[0]);
    fileInput.value = "";
  });

  // Drag & drop on dropZone and canvasShell
  [dropZone, canvasShell].forEach((target) => {
    target.addEventListener("dragover", (e) => {
      e.preventDefault();
      target.classList.add("drag-over");
    });
    target.addEventListener("dragleave", () => target.classList.remove("drag-over"));
    target.addEventListener("drop", (e) => {
      e.preventDefault();
      target.classList.remove("drag-over");
      const file = e.dataTransfer.files[0];
      if (file) loadBgFile(file);
    });
  });

  // Paste from clipboard (Cmd+V)
  window.addEventListener("paste", (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith("image/")) {
        loadBgFile(item.getAsFile());
        break;
      }
    }
  });

  // Custom transparent PNG overlay
  overlayInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        overlayImage = img;
        btnClearOverlay.disabled = false;
        render();
        showToast("PNG overlay applied");
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
    overlayInput.value = "";
  });

  btnClearOverlay.addEventListener("click", () => {
    overlayImage = null;
    btnClearOverlay.disabled = true;
    render();
    showToast("PNG overlay removed");
  });

  // Load custom local font file (.ttf/.otf/.woff)
  customFontInput.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const fontName = "CustomUserFont_" + Date.now();
      const face = new FontFace(fontName, buf);
      await face.load();
      document.fonts.add(face);
      customFontName = fontName;

      const select = document.getElementById("fontFamily");
      let opt = select.querySelector('option[value="custom"]');
      if (!opt) {
        opt = document.createElement("option");
        opt.value = "custom";
        select.appendChild(opt);
      }
      opt.textContent = `Custom: ${file.name}`;
      state.fontFamily = "custom";
      select.value = "custom";
      render();
      showToast(`Loaded font: ${file.name}`);
    } catch {
      showToast("Failed to load font file");
    }
    customFontInput.value = "";
  });

  // Fit / Center buttons
  document.getElementById("btnFitCover").addEventListener("click", () => {
    state.bgZoom = 100;
    state.bgOffsetX = 0;
    state.bgOffsetY = 0;
    syncUIFromState();
    saveState();
    render();
  });

  document.getElementById("btnFitContain").addEventListener("click", () => {
    if (!bgImage) return;
    const coverScale = Math.max(WIDTH / bgImage.width, HEIGHT / bgImage.height);
    const containScale = Math.min(WIDTH / bgImage.width, HEIGHT / bgImage.height);
    state.bgZoom = Math.max(25, Math.round((containScale / coverScale) * 100));
    state.bgOffsetX = 0;
    state.bgOffsetY = 0;
    syncUIFromState();
    saveState();
    render();
  });

  document.getElementById("btnCenterBg").addEventListener("click", () => {
    state.bgOffsetX = 0;
    state.bgOffsetY = 0;
    saveState();
    render();
  });

  // Sidebar Tabs
  function switchTab(tabName) {
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll(".tab-pane").forEach((pane) => {
      pane.classList.toggle("active", pane.id === `tab-${tabName}`);
    });
  }

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  // Callouts Management (Arrows, Circles, Labels)
  function uid() {
    return "co_" + Math.random().toString(36).slice(2, 9);
  }

  function getSelectedCallout() {
    return state.callouts.find((c) => c.id === selectedCalloutId) || null;
  }

  function selectCallout(id, autoSwitchTab = false) {
    selectedCalloutId = id;
    if (id && autoSwitchTab) switchTab("callouts");
    renderCalloutUI();
    render();
  }

  const CALLOUT_DEFAULTS = {
    arrow: {
      curve: 0,
      color: "#FF3333",
      outline: 6,
      thickness: 12,
      headSize: 38,
    },
    circle: {
      r: 110,
      color: "#FF3333",
      outline: 6,
      thickness: 10,
    },
    label: {
      text: "NEW!",
      size: 56,
      rotation: -12,
      color: "#FFF22B",
      outline: 7,
    },
  };

  function getCalloutDefaults(type) {
    return { ...CALLOUT_DEFAULTS[type], ...(state.calloutDefaults[type] || {}) };
  }

  function addCallout(type) {
    const offset = (state.callouts.length % 5) * 26;
    const defaults = getCalloutDefaults(type);
    let item;
    if (type === "arrow") {
      item = {
        id: uid(),
        type: "arrow",
        x1: 560 + offset,
        y1: 270 + offset,
        x2: 430 + offset,
        y2: 390 + offset,
        ...defaults,
      };
    } else if (type === "circle") {
      item = {
        id: uid(),
        type: "circle",
        x: 420 + offset,
        y: 410 + offset,
        ...defaults,
      };
    } else {
      item = {
        id: uid(),
        type: "label",
        x: 640 + offset,
        y: 260 + offset,
        ...defaults,
      };
    }
    state.callouts.push(item);
    saveState();
    selectCallout(item.id, true);
  }

  function deleteCallout(id) {
    state.callouts = state.callouts.filter((c) => c.id !== id);
    if (selectedCalloutId === id) {
      selectedCalloutId = state.callouts.length ? state.callouts[state.callouts.length - 1].id : null;
    }
    saveState();
    renderCalloutUI();
    render();
  }

  function renderCalloutUI() {
    const countEl = document.getElementById("calloutCount");
    const listEl = document.getElementById("calloutList");
    const clearBtn = document.getElementById("btnClearCallouts");
    const inspector = document.getElementById("calloutInspector");

    countEl.textContent = String(state.callouts.length);
    clearBtn.disabled = state.callouts.length === 0;

    if (state.callouts.length === 0) {
      listEl.innerHTML = `<div class="empty-state">No callouts yet. Add an arrow, circle, or label above.</div>`;
    } else {
      listEl.innerHTML = "";
      state.callouts.forEach((co, idx) => {
        const row = document.createElement("div");
        row.className = "callout-item" + (co.id === selectedCalloutId ? " selected" : "");
        const title =
          co.type === "arrow"
            ? `Arrow #${idx + 1}`
            : co.type === "circle"
            ? `Circle #${idx + 1}`
            : `Label: "${co.text || "LABEL"}"`;

        row.innerHTML = `
          <div class="callout-item-left">
            <span class="callout-dot" style="background:${co.color}"></span>
            <span class="callout-name"></span>
          </div>
          <button class="callout-del-mini" title="Remove">×</button>
        `;
        row.querySelector(".callout-name").textContent = title;
        row.addEventListener("click", () => selectCallout(co.id));
        row.querySelector(".callout-del-mini").addEventListener("click", (e) => {
          e.stopPropagation();
          deleteCallout(co.id);
        });
        listEl.appendChild(row);
      });
    }

    const sel = getSelectedCallout();
    if (!sel) {
      inspector.hidden = true;
      return;
    }

    inspector.hidden = false;
    document.getElementById("inspectorTitle").textContent =
      sel.type === "arrow" ? "Edit Arrow" : sel.type === "circle" ? "Edit Circle" : "Edit Label";

    document.getElementById("coColor").value = sel.color;
    document.getElementById("coColorHex").value = sel.color;
    document.getElementById("coOutline").value = sel.outline;
    document.getElementById("coOutlineVal").textContent = `${sel.outline}px`;

    document.querySelectorAll("#calloutSwatches .swatch").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.color.toUpperCase() === sel.color.toUpperCase());
    });

    document.getElementById("coArrowProps").hidden = sel.type !== "arrow";
    document.getElementById("coCircleProps").hidden = sel.type !== "circle";
    document.getElementById("coLabelProps").hidden = sel.type !== "label";

    if (sel.type === "arrow") {
      document.getElementById("coArrowThickness").value = sel.thickness;
      document.getElementById("coArrowThicknessVal").textContent = `${sel.thickness}px`;
      document.getElementById("coArrowHead").value = sel.headSize;
      document.getElementById("coArrowHeadVal").textContent = `${sel.headSize}px`;
      document.getElementById("coArrowCurve").value = sel.curve;
      document.getElementById("coArrowCurveVal").textContent = `${sel.curve}`;
    } else if (sel.type === "circle") {
      const r = sel.r ?? sel.rx ?? 110;
      sel.r = r;
      document.getElementById("coCircleRadius").value = r;
      document.getElementById("coCircleRadiusVal").textContent = `${r}px`;
      document.getElementById("coCircleThickness").value = sel.thickness;
      document.getElementById("coCircleThicknessVal").textContent = `${sel.thickness}px`;
    } else if (sel.type === "label") {
      document.getElementById("coLabelText").value = sel.text;
      document.getElementById("coLabelSize").value = sel.size;
      document.getElementById("coLabelSizeVal").textContent = `${sel.size}px`;
      document.getElementById("coLabelRot").value = sel.rotation;
      document.getElementById("coLabelRotVal").textContent = `${sel.rotation}°`;
    }
  }

  document.getElementById("btnAddArrow").addEventListener("click", () => addCallout("arrow"));
  document.getElementById("btnAddCircle").addEventListener("click", () => addCallout("circle"));
  document.getElementById("btnAddLabel").addEventListener("click", () => addCallout("label"));

  document.getElementById("btnClearCallouts").addEventListener("click", () => {
    state.callouts = [];
    selectedCalloutId = null;
    saveState();
    renderCalloutUI();
    render();
    showToast("Cleared all callouts");
  });

  document.getElementById("btnSetCalloutDefault").addEventListener("click", () => {
    const sel = getSelectedCallout();
    if (!sel) return;
    const keys = Object.keys(CALLOUT_DEFAULTS[sel.type] || {});
    const saved = {};
    keys.forEach((k) => {
      if (k in sel) saved[k] = sel[k];
    });
    state.calloutDefaults[sel.type] = saved;
    saveState();
    const label = sel.type.charAt(0).toUpperCase() + sel.type.slice(1);
    showToast(`Saved current ${label} style as default`);
  });

  document.getElementById("btnDelCallout").addEventListener("click", () => {
    if (selectedCalloutId) deleteCallout(selectedCalloutId);
  });

  document.getElementById("btnDupCallout").addEventListener("click", () => {
    const sel = getSelectedCallout();
    if (!sel) return;
    const clone = { ...sel, id: uid() };
    if (clone.type === "arrow") {
      clone.x1 += 30;
      clone.y1 += 30;
      clone.x2 += 30;
      clone.y2 += 30;
    } else {
      clone.x += 30;
      clone.y += 30;
    }
    state.callouts.push(clone);
    saveState();
    selectCallout(clone.id);
  });

  function bindCalloutProp(id, prop, parser = Number) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", () => {
      const sel = getSelectedCallout();
      if (!sel) return;
      sel[prop] = parser(el.value);
      saveState();
      renderCalloutUI();
      render();
    });
    if (el.type === "range") {
      el.title = "Double-click to reset to default";
      el.addEventListener("dblclick", () => {
        const sel = getSelectedCallout();
        if (!sel) return;
        const defaults = getCalloutDefaults(sel.type);
        if (defaults && prop in defaults) {
          sel[prop] = defaults[prop];
          el.value = defaults[prop];
          saveState();
          renderCalloutUI();
          render();
        }
      });
    }
  }

  bindCalloutProp("coOutline", "outline", Number);
  bindCalloutProp("coArrowThickness", "thickness", Number);
  bindCalloutProp("coArrowHead", "headSize", Number);
  bindCalloutProp("coArrowCurve", "curve", Number);
  bindCalloutProp("coCircleRadius", "r", Number);
  bindCalloutProp("coCircleThickness", "thickness", Number);
  bindCalloutProp("coLabelText", "text", (v) => v);
  bindCalloutProp("coLabelSize", "size", Number);
  bindCalloutProp("coLabelRot", "rotation", Number);

  document.getElementById("coColor").addEventListener("input", (e) => {
    const sel = getSelectedCallout();
    if (!sel) return;
    sel.color = e.target.value.toUpperCase();
    saveState();
    renderCalloutUI();
    render();
  });

  document.getElementById("coColorHex").addEventListener("input", (e) => {
    const sel = getSelectedCallout();
    const val = e.target.value.trim();
    if (!sel || !/^#[0-9a-fA-F]{6}$/.test(val)) return;
    sel.color = val.toUpperCase();
    saveState();
    renderCalloutUI();
    render();
  });

  document.querySelectorAll("#calloutSwatches .swatch").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sel = getSelectedCallout();
      if (!sel) return;
      sel.color = btn.dataset.color.toUpperCase();
      saveState();
      renderCalloutUI();
      render();
    });
  });

  // Delete selected callout with Backspace / Delete key
  window.addEventListener("keydown", (e) => {
    if (!selectedCalloutId) return;
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      deleteCallout(selectedCalloutId);
    }
  });

  // Canvas Hit-Testing for Callouts
  function clientToCanvas(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * WIDTH,
      y: ((e.clientY - rect.top) / rect.height) * HEIGHT,
    };
  }

  function hitTestCallout(px, py) {
    // First check endpoint handles of currently selected arrow
    const sel = getSelectedCallout();
    if (sel && sel.type === "arrow") {
      if (Math.hypot(px - sel.x1, py - sel.y1) <= 22) return { co: sel, mode: "arrow-start" };
      if (Math.hypot(px - sel.x2, py - sel.y2) <= 22) return { co: sel, mode: "arrow-end" };
    }

    // Check all callouts topmost-first
    for (let i = state.callouts.length - 1; i >= 0; i--) {
      const co = state.callouts[i];
      if (co.type === "arrow") {
        if (Math.hypot(px - co.x1, py - co.y1) <= 22) return { co, mode: "arrow-start" };
        if (Math.hypot(px - co.x2, py - co.y2) <= 22) return { co, mode: "arrow-end" };
        const { cx, cy } = getArrowControlPoint(co);
        for (let t = 0; t <= 1; t += 0.05) {
          const mt = 1 - t;
          const qx = mt * mt * co.x1 + 2 * mt * t * cx + t * t * co.x2;
          const qy = mt * mt * co.y1 + 2 * mt * t * cy + t * t * co.y2;
          if (Math.hypot(px - qx, py - qy) <= Math.max(22, co.thickness + 10)) {
            return { co, mode: "move" };
          }
        }
      } else if (co.type === "circle") {
        const r = co.r ?? co.rx ?? 110;
        if (Math.hypot(px - co.x, py - co.y) <= r + Math.max(14, co.thickness)) {
          return { co, mode: "move" };
        }
      } else if (co.type === "label") {
        const rad = -((co.rotation || 0) * Math.PI) / 180;
        const dx = px - co.x;
        const dy = py - co.y;
        const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
        const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
        ctx.save();
        ctx.font = getActiveFont(co.size);
        const halfW = (ctx.measureText(co.text || "LABEL").width * (state.textScaleX / 100)) / 2 + 18;
        ctx.restore();
        const halfH = (co.size * (state.textScaleY / 100)) / 2 + 14;
        if (Math.abs(lx) <= halfW && Math.abs(ly) <= halfH) return { co, mode: "move" };
      }
    }
    return null;
  }

  // Interactive Canvas Pan, Callout Dragging & Wheel Zoom
  let dragMode = null; // null | "bg" | "move" | "arrow-start" | "arrow-end"
  let dragTarget = null;
  let dragStartCanvas = { x: 0, y: 0 };
  let dragStartSnapshot = null;

  canvasShell.addEventListener("mousedown", (e) => {
    const pt = clientToCanvas(e);
    const hit = hitTestCallout(pt.x, pt.y);

    if (hit) {
      selectCallout(hit.co.id, true);
      dragMode = hit.mode;
      dragTarget = hit.co;
      dragStartCanvas = pt;
      dragStartSnapshot = { ...hit.co };
      canvasShell.classList.add("dragging");
      return;
    }

    // Clicked empty background: deselect callout and pan screenshot if loaded
    if (selectedCalloutId) {
      selectCallout(null);
    }
    if (!bgImage) return;
    dragMode = "bg";
    dragStartCanvas = pt;
    dragStartSnapshot = { bgOffsetX: state.bgOffsetX, bgOffsetY: state.bgOffsetY };
    canvasShell.classList.add("dragging");
  });

  window.addEventListener("mousemove", (e) => {
    if (!dragMode) return;
    const pt = clientToCanvas(e);
    const dx = pt.x - dragStartCanvas.x;
    const dy = pt.y - dragStartCanvas.y;

    if (dragMode === "bg") {
      state.bgOffsetX = Math.round(dragStartSnapshot.bgOffsetX + dx);
      state.bgOffsetY = Math.round(dragStartSnapshot.bgOffsetY + dy);
      const ox = document.getElementById("bgOffsetX");
      const oy = document.getElementById("bgOffsetY");
      if (ox) ox.value = state.bgOffsetX;
      if (oy) oy.value = state.bgOffsetY;
      updateValueLabels();
    } else if (dragTarget) {
      if (dragMode === "arrow-start") {
        dragTarget.x1 = Math.round(dragStartSnapshot.x1 + dx);
        dragTarget.y1 = Math.round(dragStartSnapshot.y1 + dy);
      } else if (dragMode === "arrow-end") {
        dragTarget.x2 = Math.round(dragStartSnapshot.x2 + dx);
        dragTarget.y2 = Math.round(dragStartSnapshot.y2 + dy);
      } else if (dragMode === "move") {
        if (dragTarget.type === "arrow") {
          dragTarget.x1 = Math.round(dragStartSnapshot.x1 + dx);
          dragTarget.y1 = Math.round(dragStartSnapshot.y1 + dy);
          dragTarget.x2 = Math.round(dragStartSnapshot.x2 + dx);
          dragTarget.y2 = Math.round(dragStartSnapshot.y2 + dy);
        } else {
          dragTarget.x = Math.round(dragStartSnapshot.x + dx);
          dragTarget.y = Math.round(dragStartSnapshot.y + dy);
        }
      }
    }
    render();
  });

  window.addEventListener("mouseup", () => {
    if (!dragMode) return;
    dragMode = null;
    dragTarget = null;
    canvasShell.classList.remove("dragging");
    saveState();
  });

  // Reset Defaults
  document.getElementById("btnResetAll").addEventListener("click", () => {
    state = { ...DEFAULT_STATE, callouts: [], calloutDefaults: {} };
    selectedCalloutId = null;
    syncUIFromState();
    renderCalloutUI();
    saveState();
    render();
    showToast("Reset to example.png defaults");
  });

  // Export Helpers
  function getActiveDraft() {
    if (!batchDrafts.length || activeDraftIndex < 0 || activeDraftIndex >= batchDrafts.length) {
      return null;
    }
    return batchDrafts[activeDraftIndex];
  }

  function buildFilename(ext) {
    const slug = (state.titleText || "thumbnail")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60);
    const active = getActiveDraft();
    const prefix = active && active.videoId ? `${active.videoId}_` : "";
    return `${prefix}${slug || "thumbnail"}.${ext}`;
  }

  function createCleanExportCanvas() {
    const out = document.createElement("canvas");
    out.width = WIDTH;
    out.height = HEIGHT;
    renderThumbnail(out.getContext("2d"), false);
    return out;
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function markActiveDraftExported() {
    const active = getActiveDraft();
    if (!active || !active.id) return;
    exportedDraftIds.add(String(active.id));
    try {
      localStorage.setItem(EXPORTED_DRAFTS_KEY, JSON.stringify([...exportedDraftIds]));
    } catch {
      // ignore
    }
    refreshDraftSelectLabels();
  }

  document.getElementById("btnExport").addEventListener("click", async () => {
    const out = createCleanExportCanvas();
    const maxBytes = 2 * 1024 * 1024; // YouTube 2MB limit

    // Prefer lossless PNG (crispest for pixel art & stroked text) if under YouTube's 2MB limit
    const pngBlob = await new Promise((resolve) => out.toBlob(resolve, "image/png"));
    if (pngBlob && pngBlob.size <= maxBytes) {
      downloadBlob(pngBlob, buildFilename("png"));
      markActiveDraftExported();
      const kb = Math.round(pngBlob.size / 1024);
      showToast(`Exported YouTube PNG (${kb} KB)`);
      return;
    }

    // Fallback to high-quality JPG only if PNG exceeds 2MB
    let quality = 0.95;
    let jpgBlob = null;
    while (quality >= 0.5) {
      jpgBlob = await new Promise((resolve) => out.toBlob(resolve, "image/jpeg", quality));
      if (jpgBlob && jpgBlob.size <= maxBytes) break;
      quality -= 0.05;
    }

    if (jpgBlob) {
      downloadBlob(jpgBlob, buildFilename("jpg"));
      markActiveDraftExported();
      const kb = Math.round(jpgBlob.size / 1024);
      showToast(`PNG > 2MB — exported YouTube JPG (${kb} KB)`);
    }
  });

  // Draft & Batch loader (supports single window.THUMB_DRAFT or array window.THUMB_DRAFTS)
  const DRAFT_BATCH_KEY = "yt_thumbnail_studio_last_batch_sig";
  const EXPORTED_DRAFTS_KEY = "yt_thumbnail_studio_exported_drafts";
  const batchDrafts = Array.isArray(window.THUMB_DRAFTS) && window.THUMB_DRAFTS.length
    ? window.THUMB_DRAFTS
    : window.THUMB_DRAFT
      ? [window.THUMB_DRAFT]
      : [];
  let activeDraftIndex = -1;
  const draftEdits = new Map();
  let exportedDraftIds = new Set();
  try {
    const raw = localStorage.getItem(EXPORTED_DRAFTS_KEY);
    if (raw) exportedDraftIds = new Set(JSON.parse(raw));
  } catch {
    // ignore
  }

  const draftBatchBar = document.getElementById("draftBatchBar");
  const draftSelect = document.getElementById("draftSelect");
  const btnPrevDraft = document.getElementById("btnPrevDraft");
  const btnNextDraft = document.getElementById("btnNextDraft");
  const btnLoadDraft = document.getElementById("btnLoadDraft");

  function refreshDraftSelectLabels() {
    if (!draftSelect || !batchDrafts.length) return;
    draftSelect.innerHTML = "";
    batchDrafts.forEach((d, idx) => {
      const opt = document.createElement("option");
      opt.value = String(idx);
      const done = d.id && exportedDraftIds.has(String(d.id)) ? "✓ " : "";
      const prefix = batchDrafts.length > 1 ? `${idx + 1}/${batchDrafts.length} · ` : "";
      opt.textContent = `${prefix}${done}${d.name || "Untitled Draft"}`;
      draftSelect.appendChild(opt);
    });
    if (activeDraftIndex >= 0) {
      draftSelect.value = String(activeDraftIndex);
    }
    btnPrevDraft.hidden = batchDrafts.length <= 1;
    btnNextDraft.hidden = batchDrafts.length <= 1;
    btnPrevDraft.disabled = activeDraftIndex <= 0;
    btnNextDraft.disabled = activeDraftIndex >= batchDrafts.length - 1;
  }

  function snapshotCurrentDraftEdits() {
    const active = getActiveDraft();
    if (!active || !active.id) return;
    draftEdits.set(String(active.id), JSON.parse(JSON.stringify(state)));
  }

  function applyDraftByIndex(index, { resetEdits = false, silent = false } = {}) {
    if (index < 0 || index >= batchDrafts.length) return;
    if (activeDraftIndex >= 0 && activeDraftIndex !== index) {
      snapshotCurrentDraftEdits();
    }
    activeDraftIndex = index;
    const draft = batchDrafts[index];
    if (!draft || typeof draft !== "object") return;

    if (resetEdits && draft.id) {
      draftEdits.delete(String(draft.id));
    }

    const savedEdit = draft.id ? draftEdits.get(String(draft.id)) : null;
    const sourceState = savedEdit || draft.state;
    if (sourceState && typeof sourceState === "object") {
      state = {
        ...DEFAULT_STATE,
        ...sourceState,
        calloutDefaults: state.calloutDefaults || {},
        callouts: Array.isArray(sourceState.callouts)
          ? sourceState.callouts.map((c) => ({ ...c, id: c.id || uid() }))
          : [],
      };
      selectedCalloutId = null;
      syncUIFromState();
      renderCalloutUI();
      saveState();
    }

    refreshDraftSelectLabels();

    if (draft.imageDataUrl) {
      const img = new Image();
      img.onload = () => {
        bgImage = img;
        render();
        const label = draft.name || "Draft screenshot";
        document.getElementById("dropLabel").textContent = label;
        fileInfo.textContent = `${label} (${img.width}×${img.height})`;
        if (!silent) showToast(`Loaded draft ${index + 1}/${batchDrafts.length}: ${label}`);
      };
      img.src = draft.imageDataUrl;
    } else {
      render();
      if (!silent) showToast(`Loaded draft ${index + 1}/${batchDrafts.length}: ${draft.name || "Untitled"}`);
    }
  }

  if (batchDrafts.length) {
    draftBatchBar.hidden = false;
    refreshDraftSelectLabels();
    draftSelect.addEventListener("change", () => {
      applyDraftByIndex(Number(draftSelect.value), { silent: false });
    });
    btnPrevDraft.addEventListener("click", () => {
      if (activeDraftIndex > 0) applyDraftByIndex(activeDraftIndex - 1);
    });
    btnNextDraft.addEventListener("click", () => {
      if (activeDraftIndex < batchDrafts.length - 1) applyDraftByIndex(activeDraftIndex + 1);
    });
    btnLoadDraft.addEventListener("click", () => {
      const idx = activeDraftIndex >= 0 ? activeDraftIndex : 0;
      applyDraftByIndex(idx, { resetEdits: true, silent: false });
    });
  }

  // Init
  syncUIFromState();
  renderCalloutUI();
  render();

  // Auto-load a newly staged current-draft.js batch once (and keep the Batch Picker always ready)
  if (batchDrafts.length) {
    const batchSig = batchDrafts.map((d) => String(d.id || d.name || "")).join("|");
    let lastBatchSig = null;
    try {
      lastBatchSig = localStorage.getItem(DRAFT_BATCH_KEY);
    } catch {
      // ignore
    }
    if (!lastBatchSig || batchSig !== lastBatchSig) {
      try {
        localStorage.setItem(DRAFT_BATCH_KEY, batchSig);
      } catch {
        // ignore
      }
      applyDraftByIndex(0, { silent: false });
    } else {
      activeDraftIndex = 0;
      refreshDraftSelectLabels();
    }
  }

  // Re-render once web fonts finish loading so Oswald renders crisply on initial paint
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => render());
  }
})();
