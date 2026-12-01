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

    devlogShow: true,
    devlogText: "DEVLOG",
    devlogColor: "#2BFF2B",
    devlogSize: 122,
    devlogX: 32,
    devlogY: 28,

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
  };

  let state = loadState();
  let bgImage = null;
  let overlayImage = null;
  let customFontName = null;

  // DOM refs
  const canvas = document.getElementById("thumbCanvas");
  const ctx = canvas.getContext("2d");
  const miniCanvas = document.getElementById("miniCanvas");
  const miniCtx = miniCanvas.getContext("2d");
  const canvasShell = document.getElementById("canvasShell");
  const dropZone = document.getElementById("dropZone");
  const fileInput = document.getElementById("fileInput");
  const overlayInput = document.getElementById("overlayInput");
  const btnClearOverlay = document.getElementById("btnClearOverlay");
  const customFontInput = document.getElementById("customFontInput");
  const fileInfo = document.getElementById("fileInfo");
  const miniTitlePreview = document.getElementById("miniTitlePreview");
  const toastEl = document.getElementById("toast");

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && typeof saved === "object") {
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
      const topY = baseline === "bottom" ? -size : 0;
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
        tracking: state.letterSpacing,
        scaleX,
        scaleY,
      });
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

    // Update YouTube mini-preview (without the drawn safe-zone since the mini card has a CSS pill)
    miniCtx.clearRect(0, 0, miniCanvas.width, miniCanvas.height);
    const offscreen = document.createElement("canvas");
    offscreen.width = WIDTH;
    offscreen.height = HEIGHT;
    renderThumbnail(offscreen.getContext("2d"), false);
    miniCtx.drawImage(offscreen, 0, 0, miniCanvas.width, miniCanvas.height);

    const previewTitle = (state.titleText || "Untitled Devlog")
      .replace(/\s+/g, " ")
      .trim();
    miniTitlePreview.textContent = previewTitle;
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
    setVal("pixelCrisp", state.pixelCrisp);
    setVal("bgScrim", state.bgScrim);
    setVal("bgBrightness", state.bgBrightness);
    setVal("bgContrast", state.bgContrast);
    setVal("bgSaturation", state.bgSaturation);
    setVal("showSafeZone", state.showSafeZone);

    updateValueLabels();
    highlightActiveSwatch();
  }

  function updateValueLabels() {
    const setText = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    setText("bgZoomVal", `${state.bgZoom}%`);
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
  bindInput("pixelCrisp", "pixelCrisp");
  bindInput("bgScrim", "bgScrim", Number);
  bindInput("bgBrightness", "bgBrightness", Number);
  bindInput("bgContrast", "bgContrast", Number);
  bindInput("bgSaturation", "bgSaturation", Number);
  bindInput("showSafeZone", "showSafeZone");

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

  // Interactive Canvas Pan & Wheel Zoom
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let startOffsetX = 0;
  let startOffsetY = 0;

  canvasShell.addEventListener("mousedown", (e) => {
    if (!bgImage) return;
    isDragging = true;
    canvasShell.classList.add("dragging");
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    startOffsetX = state.bgOffsetX;
    startOffsetY = state.bgOffsetY;
  });

  window.addEventListener("mousemove", (e) => {
    if (!isDragging) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = WIDTH / rect.width;
    const scaleY = HEIGHT / rect.height;
    state.bgOffsetX = Math.round(startOffsetX + (e.clientX - dragStartX) * scaleX);
    state.bgOffsetY = Math.round(startOffsetY + (e.clientY - dragStartY) * scaleY);
    render();
  });

  window.addEventListener("mouseup", () => {
    if (!isDragging) return;
    isDragging = false;
    canvasShell.classList.remove("dragging");
    saveState();
  });

  canvasShell.addEventListener(
    "wheel",
    (e) => {
      if (!bgImage) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 5 : -5;
      state.bgZoom = Math.min(400, Math.max(25, state.bgZoom + delta));
      syncUIFromState();
      saveState();
      render();
    },
    { passive: false }
  );

  // Reset Defaults
  document.getElementById("btnResetAll").addEventListener("click", () => {
    state = { ...DEFAULT_STATE };
    syncUIFromState();
    saveState();
    render();
    showToast("Reset to example.png defaults");
  });

  // Export Helpers
  function buildFilename(ext) {
    const slug = (state.titleText || "thumbnail")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60);
    return `${slug || "thumbnail"}.${ext}`;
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

  document.getElementById("btnExportPng").addEventListener("click", () => {
    const out = createCleanExportCanvas();
    out.toBlob((blob) => {
      if (!blob) return;
      downloadBlob(blob, buildFilename("png"));
      const kb = Math.round(blob.size / 1024);
      showToast(`Exported PNG (${kb} KB)`);
    }, "image/png");
  });

  document.getElementById("btnExportJpg").addEventListener("click", async () => {
    const out = createCleanExportCanvas();
    const maxBytes = 2 * 1024 * 1024; // YouTube 2MB limit
    let quality = 0.95;
    let blob = null;

    while (quality >= 0.5) {
      blob = await new Promise((resolve) => out.toBlob(resolve, "image/jpeg", quality));
      if (blob && blob.size <= maxBytes) break;
      quality -= 0.05;
    }

    if (blob) {
      downloadBlob(blob, buildFilename("jpg"));
      const kb = Math.round(blob.size / 1024);
      showToast(`Exported JPG (${kb} KB, q=${Math.round(quality * 100)}%)`);
    }
  });

  document.getElementById("btnCopy").addEventListener("click", () => {
    const out = createCleanExportCanvas();
    out.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        showToast("Copied PNG to clipboard");
      } catch {
        showToast("Clipboard copy blocked by browser — use Export PNG");
      }
    }, "image/png");
  });

  // Init
  syncUIFromState();
  render();

  // Re-render once web fonts finish loading so Oswald renders crisply on initial paint
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => render());
  }
})();
