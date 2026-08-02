(() => {
  'use strict';

  // APIs exposées via preload — fonctionne en iframe via window.parent
  const acidfw = window.acidfw   || window.parent?.acidfw   || null;
  const fs     = window.nodeFs   || window.parent?.nodeFs   || null;
  const path   = window.nodePath || window.parent?.nodePath || null;

  const childProcess = window.nodeChild  || window.parent?.nodeChild  || null;
  const urlTools     = window.nodeUrl    || window.parent?.nodeUrl    || null;

  console.log('ARCHIVE STAMP acidfw:', !!acidfw, 'fs:', !!fs, 'path:', !!path, 'childProcess:', !!childProcess);

  const STORAGE_KEYS = {
    launcherOutputFolder: 'acidfw_output_folder_path',
    sourceFolder: 'acidfw_archive_source_folder',
    exportFolder: 'acidfw_archive_export_folder',
    position: 'acidfw_archive_position',
    scale: 'acidfw_archive_scale',
    opacity: 'acidfw_archive_opacity',
    offsetX: 'acidfw_archive_offset_x',
    offsetY: 'acidfw_archive_offset_y',
    watermarkMode: 'acidfw_archive_watermark_mode',
    watermarkPath: 'acidfw_archive_watermark_path',
    presets: 'acidfw_archive_presets'
  };

  const ALLOWED_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.bmp', '.tif', '.tiff']);
  const STAMP_SUFFIX = '_archive-stamped';

  function isUsableNativePath(candidatePath) {
    if (!candidatePath || !fs || !path) return false;

    const normalized = path.normalize(candidatePath);

    if (normalized.includes('.asar') && !normalized.includes('.asar.unpacked')) {
      return false;
    }

    return fs.existsSync(normalized);
  }

  function resolveDefaultWatermarkPath() {
    if (!path || !fs) return '';

    const candidates = [];

    if (typeof process !== 'undefined' && process.resourcesPath) {
      candidates.push(path.join(process.resourcesPath, 'assets', 'acid-fw-watermark.png'));
      candidates.push(path.join(process.resourcesPath, 'app.asar.unpacked', 'assets', 'acid-fw-watermark.png'));
    }

    if (typeof __dirname !== 'undefined') {
      candidates.push(path.resolve(__dirname, '../../../assets/acid-fw-watermark.png'));
    }

    if (urlTools?.fileURLToPath) {
      try {
        try { candidates.push(urlTools.fileURLToPath(new URL('../../../assets/acid-fw-watermark.png', window.location.href))); } catch(_) {}
      } catch (_) {}
    }

    const valid = candidates.find(isUsableNativePath);
    return valid || '';
  }

  const DEFAULT_WATERMARK_PATH = resolveDefaultWatermarkPath();

  console.log('DEFAULT_WATERMARK_PATH:', DEFAULT_WATERMARK_PATH);

  let ambientAudio = null;
  let clickAudio = null;
  let isAudioInitialized = false;
  let audioEnabled = true;

  const state = {
    sourceFolder: '',
    exportFolder: '',
    watermarkPath: '',
    watermarkMode: 'default',
    position: 'bottom-right',
    scale: 25,
    opacity: 43,
    offsetX: 0,
    offsetY: 0,
    images: [],
    selected: new Set(),
    imageStampOptions: {},
    presets: {
      slot1: null,
      slot2: null,
      slot3: null
    },
    activeBatchPresetSlot: '',
    currentView: 'registry',
    labCurrentIndex: 0,
    previewCache: {
      baseSrc: '',
      baseImg: null,
      wmSrc: '',
      wmImg: null
    },
    labPreviewBox: null,
    labPreviewMetrics: {
      fit: 1,
      drawX: 0,
      drawY: 0,
      drawW: 0,
      drawH: 0,
      zoom: 1,
      zoomedW: 0,
      zoomedH: 0,
      canvasWidth: 0,
      canvasHeight: 0,
      baseWidth: 0,
      baseHeight: 0
    },
    previewViewport: {
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      dragging: false,
      dragMode: null,
      startX: 0,
      startY: 0,
      startOffsetX: 0,
      startOffsetY: 0
    },
    dragState: {
      active: false,
      pointerStartX: 0,
      pointerStartY: 0,
      startOffsetX: 0,
      startOffsetY: 0
    }
  };

  const els = {};

  function $(id) {
    return document.getElementById(id);
  }

    function getAssetsBaseUrl() {
  try {
    if (fs && path && typeof process !== 'undefined' && process?.resourcesPath) {
      const candidate = path.join(process.resourcesPath, 'assets');
      if (fs.existsSync(candidate)) {
        return `file:///${String(candidate).replace(/\\/g, '/')}/`;
      }
    }
  } catch (_) {}

  return new URL('../../../assets/', document.baseURI).href;
}

  function loadAudioPreference() {
    try {
      const saved = localStorage.getItem('acidfw_audio_enabled');
      if (saved === null) {
        audioEnabled = true;
      } else {
        audioEnabled = saved === 'true';
      }
    } catch (_) {
      audioEnabled = true;
    }
  }

  function initAudio() {
    if (isAudioInitialized) return;

    try {
      const audioPath = getAssetsBaseUrl();

      ambientAudio = new Audio(audioPath + 'static.mp3');
      ambientAudio.loop = true;
      ambientAudio.volume = 0.10;

      clickAudio = new Audio(audioPath + 'crt_click.mp3');
      clickAudio.volume = 0.30;

      isAudioInitialized = true;
      console.log('✅ Archive Stamp audio initialized');
    } catch (error) {
      console.warn('❌ Archive Stamp audio init failed:', error);
    }
  }

  function applyAudioState() {
    if (!isAudioInitialized) initAudio();

    if (!audioEnabled) {
      if (ambientAudio) {
        ambientAudio.pause();
        ambientAudio.currentTime = 0;
      }
      return;
    }

    if (ambientAudio) {
      ambientAudio.currentTime = 0;
      ambientAudio.play().catch(() => {});
    }
  }

  function playClickSound() {
    if (!audioEnabled || !clickAudio) return;

    try {
      const click = clickAudio.cloneNode();
      click.volume = clickAudio.volume;
      click.play().catch(() => {});
    } catch (_) {}
  }

  function enableAudio() {
    if (!isAudioInitialized) initAudio();
    applyAudioState();

    document.removeEventListener('click', enableAudio);
    document.removeEventListener('keydown', enableAudio);
    document.removeEventListener('touchstart', enableAudio);
  }

  window.addEventListener('message', (event) => {
    const data = event?.data;
    if (!data || data.type !== 'ACID_AUDIO_STATE') return;

    audioEnabled = !!data.enabled;

    try {
      localStorage.setItem('acidfw_audio_enabled', String(audioEnabled));
    } catch (_) {}

    applyAudioState();

    console.log('🎛️ Archive Stamp audio state received:', audioEnabled);
  });
  
  function saveSetting(key, value) {
    try {
      localStorage.setItem(key, String(value));
    } catch (_) {}
  }

  function loadSetting(key, fallback = '') {
    try {
      const value = localStorage.getItem(key);
      return value === null ? fallback : value;
    } catch (_) {
      return fallback;
    }
  }

  function loadJsonSetting(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function saveJsonSetting(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function signed(value) {
    return value >= 0 ? `+${value}` : `${value}`;
  }

  function isCompactLabLayout() {
    return window.innerWidth <= 1700;
  }

  function resetPreviewViewport() {
    state.previewViewport.zoom = 1;
    state.previewViewport.offsetX = 0;
    state.previewViewport.offsetY = 0;
    state.previewViewport.dragging = false;
    state.previewViewport.dragMode = null;
    state.previewViewport.startX = 0;
    state.previewViewport.startY = 0;
    state.previewViewport.startOffsetX = 0;
    state.previewViewport.startOffsetY = 0;
  }

  function clampPreviewViewport() {
    const metrics = state.labPreviewMetrics;
    const vp = state.previewViewport;

    if (!metrics || !metrics.baseWidth || !metrics.baseHeight) return;

    const overflowX = Math.max(0, metrics.zoomedW - metrics.canvasWidth);
    const overflowY = Math.max(0, metrics.zoomedH - metrics.canvasHeight);

    vp.offsetX = clamp(vp.offsetX, -overflowX, 0);
    vp.offsetY = clamp(vp.offsetY, -overflowY, 0);
  }

  function log(message) {
    const now = new Date();
    const time = now.toLocaleTimeString('fr-FR', { hour12: false });
    els.terminalLog.textContent += `[${time}] ${message}\n`;
    els.terminalLog.scrollTop = els.terminalLog.scrollHeight;
  }

  function setStatus(text) {
    els.statusText.textContent = text;
  }

  function setProgress(current, total) {
    const ratio = total > 0 ? Math.max(0, Math.min(1, current / total)) : 0;
    els.progressBar.style.width = `${ratio * 100}%`;
  }

  function filePathToHref(filePath) {
    return urlTools?.pathToFileURL ? urlTools.pathToFileURL(filePath).href : filePath;
  }

  function getWatermarkPath() {
    return state.watermarkMode === 'custom' && state.watermarkPath
      ? state.watermarkPath
      : DEFAULT_WATERMARK_PATH;
  }

  function getSelectedImages() {
    return state.images.filter((filePath) => state.selected.has(filePath));
  }

  function ensureLabIndexInBounds() {
    const selected = getSelectedImages();
    if (!selected.length) {
      state.labCurrentIndex = 0;
      return;
    }

    if (state.labCurrentIndex < 0) {
      state.labCurrentIndex = 0;
    }

    if (state.labCurrentIndex >= selected.length) {
      state.labCurrentIndex = selected.length - 1;
    }
  }

  function getCurrentLabImagePath() {
    const selected = getSelectedImages();
    ensureLabIndexInBounds();
    return selected[state.labCurrentIndex] || '';
  }

  function getDefaultStampOptions() {
    return {
      position: state.position,
      scale: state.scale,
      opacity: state.opacity,
      offsetX: state.offsetX,
      offsetY: state.offsetY
    };
  }

  function getStampOptionsForImage(filePath) {
    return {
      ...getDefaultStampOptions(),
      ...(state.imageStampOptions[filePath] || {})
    };
  }

  function setStampOptionsForImage(filePath, patch) {
    if (!filePath) return;

    const merged = {
      ...getStampOptionsForImage(filePath),
      ...patch
    };

    state.imageStampOptions[filePath] = merged;

    state.position = merged.position;
    state.scale = merged.scale;
    state.opacity = merged.opacity;
    state.offsetX = merged.offsetX;
    state.offsetY = merged.offsetY;

    saveSetting(STORAGE_KEYS.position, state.position);
    saveSetting(STORAGE_KEYS.scale, state.scale);
    saveSetting(STORAGE_KEYS.opacity, state.opacity);
    saveSetting(STORAGE_KEYS.offsetX, state.offsetX);
    saveSetting(STORAGE_KEYS.offsetY, state.offsetY);
  }

  function updateFolderUi() {
    els.sourceFolderPath.textContent = state.sourceFolder || 'Not set';
    els.exportFolderPath.textContent = state.exportFolder || 'Not set';
  }

  function updateWatermarkUi() {
    if (state.watermarkMode === 'custom' && state.watermarkPath) {
      els.watermarkModeText.textContent = 'CUSTOM // USER ASSET';
      els.watermarkPathText.textContent = state.watermarkPath;
    } else {
      els.watermarkModeText.textContent = 'DEFAULT // acid-fw-watermark.png';
      els.watermarkPathText.textContent = DEFAULT_WATERMARK_PATH
        ? DEFAULT_WATERMARK_PATH
        : 'Using bundled default watermark';
    }
  }

  function updateSelectionUi() {
    els.galleryCountText.textContent = `${state.images.length} IMAGE(S) READY`;
    els.selectionCountText.textContent = `${state.selected.size} SELECTED`;
    els.labSelectedCountText.textContent = `${state.selected.size} SELECTED`;
  }

  function updateBatchPresetUi() {
    if (!els.batchPresetStatusText) return;

    if (!state.activeBatchPresetSlot) {
      els.batchPresetStatusText.textContent = 'NO PRESET LOADED';
      return;
    }

    const label = state.activeBatchPresetSlot.replace('slot', 'P');
    els.batchPresetStatusText.textContent = `ACTIVE PRESET: ${label}`;
  }

  function updateLabControlsFromCurrentImage() {
    const filePath = getCurrentLabImagePath();

    if (!filePath) {
      document.querySelectorAll('.lab-pos-btn').forEach((btn) => btn.classList.remove('active'));

      els.labScaleSlider.value = String(state.scale);
      els.labOpacitySlider.value = String(state.opacity);
      els.labOffsetXSlider.value = String(state.offsetX);
      els.labOffsetYSlider.value = String(state.offsetY);

      els.labScaleValue.textContent = `${state.scale}%`;
      els.labOpacityValue.textContent = `${state.opacity}%`;
      els.labOffsetXValue.textContent = `${state.offsetX}`;
      els.labOffsetYValue.textContent = `${state.offsetY}`;

      els.labCurrentFileText.textContent = 'NO IMAGE';
      els.labImageIndexText.textContent = 'IMAGE 0 / 0';
      els.labImageNameText.textContent = 'NO IMAGE SELECTED';

      els.labHudResText.textContent = 'NO DATA';
      els.labHudStampText.textContent = 'SCALE 0% // OPACITY 0%';
      els.labHudOffsetText.textContent = 'OFFSET X 0 // OFFSET Y 0';
      els.labHudPositionText.textContent = 'POSITION UNKNOWN';
      return;
    }

    const options = getStampOptionsForImage(filePath);

    document.querySelectorAll('.lab-pos-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.position === options.position);
    });

    els.labScaleSlider.value = String(options.scale);
    els.labOpacitySlider.value = String(options.opacity);
    els.labOffsetXSlider.value = String(options.offsetX);
    els.labOffsetYSlider.value = String(options.offsetY);

    els.labScaleValue.textContent = `${options.scale}%`;
    els.labOpacityValue.textContent = `${options.opacity}%`;
    els.labOffsetXValue.textContent = `${options.offsetX}`;
    els.labOffsetYValue.textContent = `${options.offsetY}`;

    const selected = getSelectedImages();
    els.labCurrentFileText.textContent = path.basename(filePath);
    els.labImageIndexText.textContent = `IMAGE ${state.labCurrentIndex + 1} / ${selected.length}`;
    els.labImageNameText.textContent = path.basename(filePath);

    els.labHudStampText.textContent = `SCALE ${options.scale}% // OPACITY ${options.opacity}%`;
    els.labHudOffsetText.textContent = `OFFSET X ${options.offsetX} // OFFSET Y ${options.offsetY}`;
    els.labHudPositionText.textContent = `POSITION ${String(options.position).replace('-', ' ').toUpperCase()}`;
  }

  function syncLabOffsetUiFromCurrentImage() {
    const filePath = getCurrentLabImagePath();
    if (!filePath) return;

    const options = getStampOptionsForImage(filePath);

    els.labOffsetXSlider.value = String(options.offsetX);
    els.labOffsetYSlider.value = String(options.offsetY);
    els.labOffsetXValue.textContent = `${options.offsetX}`;
    els.labOffsetYValue.textContent = `${options.offsetY}`;
  }

  function updateLabCompactModeUi() {
    const compact = isCompactLabLayout();

    if (els.labThumbStrip) {
      els.labThumbStrip.classList.toggle('hidden', compact);
    }

    if (els.labMainPanel) {
      els.labMainPanel.classList.toggle('compact-no-thumbs', compact);
    }
  }

  function isImageFile(filePath) {
    return ALLOWED_EXT.has(path.extname(filePath).toLowerCase());
  }

  function isStampedBasename(filePath) {
    return path.basename(filePath, path.extname(filePath)).toLowerCase().includes(STAMP_SUFFIX);
  }

  function buildStampedOutputPath(sourcePath) {
    const relative = path.relative(state.sourceFolder, sourcePath);
    const ext = path.extname(relative);
    const dir = path.dirname(relative);
    const base = path.basename(relative, ext);
    const stampedName = `${base}${STAMP_SUFFIX}${ext}`;
    return path.join(state.exportFolder, dir === '.' ? '' : dir, stampedName);
  }

  async function pickFolder() {
    try {
      log('Opening folder picker...');
      const folderPath = await acidfw.pickOutputFolder();

      if (!folderPath) {
        log('Folder picker cancelled.');
        return '';
      }

      log(`Folder selected: ${folderPath}`);
      return folderPath;
    } catch (error) {
      console.warn('Folder picker failed:', error);
      log(`Folder picker failed: ${error.message}`);
      setStatus('PICKER ERROR');
      return '';
    }
  }

  async function pickWatermarkFile() {
    try {
      log('Opening watermark file picker...');
      const filePath = await acidfw.pickWatermarkFile();

      if (!filePath) {
        log('Watermark picker cancelled.');
        return '';
      }

      log(`Watermark file selected: ${filePath}`);
      return filePath;
    } catch (error) {
      console.warn('Watermark picker failed:', error);
      log(`Watermark picker failed: ${error.message}`);
      setStatus('PICKER ERROR');
      return '';
    }
  }

  async function chooseSourceFolder() {
    const folderPath = await pickFolder();
    if (!folderPath) return;

    state.sourceFolder = folderPath;
    saveSetting(STORAGE_KEYS.sourceFolder, folderPath);
    updateFolderUi();
    log(`Source folder set: ${folderPath}`);
  }

  async function chooseExportFolder() {
    const folderPath = await pickFolder();
    if (!folderPath) return;

    state.exportFolder = folderPath;
    saveSetting(STORAGE_KEYS.exportFolder, folderPath);
    updateFolderUi();
    log(`Export folder set: ${folderPath}`);
  }

  function clearGallery() {
    state.images = [];
    state.selected.clear();
    state.imageStampOptions = {};
    state.labPreviewBox = null;
    resetPreviewViewport();
    els.galleryGrid.innerHTML = `
      <div class="empty-gallery">
        Configure folders in SETTINGS, then run a scan.
      </div>
    `;
    updateSelectionUi();
    renderLabThumbStrip();
    renderLabPreview();
  }

  function renderGallery() {
    els.galleryGrid.innerHTML = '';

    if (!state.images.length) {
      els.galleryGrid.innerHTML = `
        <div class="empty-gallery">
          No pending images found for the current folders.
        </div>
      `;
      updateSelectionUi();
      renderLabThumbStrip();
      renderLabPreview();
      return;
    }

    const fragment = document.createDocumentFragment();

    for (const filePath of state.images) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'gallery-card';
      card.dataset.path = filePath;

      const relative = state.sourceFolder
        ? path.relative(state.sourceFolder, filePath)
        : path.basename(filePath);

      card.innerHTML = `
  <div class="gallery-thumb-wrap">
    <img class="gallery-thumb" src="${filePathToHref(filePath)}" alt="" loading="lazy">
  </div>
  <div class="gallery-meta">
    <div class="gallery-name">${path.basename(filePath)}</div>
    <div class="gallery-submeta">${relative}</div>
  </div>
`;

const thumb = card.querySelector('.gallery-thumb');

thumb.addEventListener('load', () => {
  const isPortrait = thumb.naturalHeight >= thumb.naturalWidth;
  card.classList.toggle('is-portrait', isPortrait);
  card.classList.toggle('is-landscape', !isPortrait);
});

if (thumb.complete && thumb.naturalWidth > 0) {
  const isPortrait = thumb.naturalHeight >= thumb.naturalWidth;
  card.classList.toggle('is-portrait', isPortrait);
  card.classList.toggle('is-landscape', !isPortrait);
}

      if (state.selected.has(filePath)) {
        card.classList.add('selected');
      }

      card.addEventListener('click', () => {
        toggleSelection(filePath, card);
      });

      fragment.appendChild(card);
    }

    els.galleryGrid.appendChild(fragment);
    updateSelectionUi();
    renderLabThumbStrip();
    renderLabPreview();
  }

  async function walkDirRecursive(dirPath, results = []) {
    const entries = fs.readdir(dirPath);

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);

      if (entry.isDirectory) {
        await walkDirRecursive(fullPath, results);
      } else if (entry.isFile && isImageFile(fullPath)) {
        results.push(fullPath);
      }
    }

    return results;
  }

  async function scanSourceFolder() {
    if (!fs || !path) {
      setStatus('FS UNAVAILABLE');
      log('Filesystem access unavailable in Archive Stamp module.');
      return;
    }

    setProgress(0, 1);
    state.selected.clear();
    state.imageStampOptions = {};
    state.labCurrentIndex = 0;
    state.labPreviewBox = null;
    resetPreviewViewport();

    if (!state.sourceFolder) {
      setStatus('SOURCE FOLDER REQUIRED');
      log('No source folder configured.');
      return;
    }

    if (!fs.existsSync(state.sourceFolder)) {
      setStatus('SOURCE FOLDER NOT FOUND');
      log(`Source folder not found: ${state.sourceFolder}`);
      return;
    }

    if (!state.exportFolder) {
      log('Export folder not configured yet. Scan will only ignore already suffixed files.');
    } else {
      fs.mkdir(state.exportFolder);
    }

    setStatus('SCANNING SOURCE');
    log('Scanning source folder...');

    let files = [];
    try {
      files = await walkDirRecursive(state.sourceFolder, []);
    } catch (error) {
      console.error(error);
      setStatus('SCAN ERROR');
      log(`Scan failed: ${error.message}`);
      return;
    }

    if (!files.length) {
      state.images = [];
      renderGallery();
      setStatus('NO IMAGES FOUND');
      log('No compatible images found.');
      return;
    }

    const pending = [];
    let index = 0;

    for (const filePath of files) {
      index += 1;
      setProgress(index, files.length);

      if (isStampedBasename(filePath)) {
        continue;
      }

      if (state.exportFolder) {
        const expectedOutput = buildStampedOutputPath(filePath);
        if (fs.existsSync(expectedOutput)) {
          continue;
        }
      }

      pending.push(filePath);
    }

    state.images = pending;
    renderGallery();

    if (!pending.length) {
      setStatus('ALL FILES ALREADY STAMPED');
      log('Everything is already watermarked or already suffixed.');
      return;
    }

    setStatus(`${pending.length} IMAGE(S) READY`);
    log(`${files.length} image(s) scanned.`);
    log(`${pending.length} image(s) pending archive stamp.`);
    setProgress(0, 1);
  }

  function toggleSelection(filePath, card) {
    if (state.selected.has(filePath)) {
      state.selected.delete(filePath);
      card.classList.remove('selected');
      delete state.imageStampOptions[filePath];
    } else {
      state.selected.add(filePath);
      card.classList.add('selected');
      state.imageStampOptions[filePath] = {
        ...getDefaultStampOptions()
      };
    }

    ensureLabIndexInBounds();
    resetPreviewViewport();
    updateSelectionUi();
    renderLabThumbStrip();
    renderLabPreview();
  }

  function syncCardSelectionUi() {
    document.querySelectorAll('.gallery-card').forEach((card) => {
      card.classList.toggle('selected', state.selected.has(card.dataset.path));
    });
  }

  function selectAll() {
    state.selected = new Set(state.images);

    state.images.forEach((filePath) => {
      if (!state.imageStampOptions[filePath]) {
        state.imageStampOptions[filePath] = {
          ...getDefaultStampOptions()
        };
      }
    });

    syncCardSelectionUi();
    ensureLabIndexInBounds();
    resetPreviewViewport();
    updateSelectionUi();
    renderLabThumbStrip();
    renderLabPreview();
    setStatus(`${state.selected.size} SELECTED`);
    log('All visible images selected.');
  }

  function clearSelection() {
    state.selected.clear();
    state.imageStampOptions = {};
    state.labCurrentIndex = 0;
    state.labPreviewBox = null;
    resetPreviewViewport();
    syncCardSelectionUi();
    updateSelectionUi();
    renderLabThumbStrip();
    renderLabPreview();
    setStatus('SELECTION CLEARED');
    log('Selection cleared.');
  }

  function removeCurrentImageFromSelection() {
    const filePath = getCurrentLabImagePath();
    if (!filePath) return;

    state.selected.delete(filePath);
    delete state.imageStampOptions[filePath];

    syncCardSelectionUi();
    ensureLabIndexInBounds();
    resetPreviewViewport();
    updateSelectionUi();
    renderLabThumbStrip();
    renderLabPreview();

    setStatus('IMAGE REMOVED');
    log(`Removed from selection: ${path.basename(filePath)}`);
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  async function getCachedPreviewImages(targetPath, watermarkPath) {
    const baseSrc = filePathToHref(targetPath);
    const wmSrc = filePathToHref(watermarkPath);

    if (state.previewCache.baseSrc !== baseSrc || !state.previewCache.baseImg) {
      state.previewCache.baseImg = await loadImage(baseSrc);
      state.previewCache.baseSrc = baseSrc;
    }

    if (state.previewCache.wmSrc !== wmSrc || !state.previewCache.wmImg) {
      state.previewCache.wmImg = await loadImage(wmSrc);
      state.previewCache.wmSrc = wmSrc;
    }

    return {
      baseImg: state.previewCache.baseImg,
      wmImg: state.previewCache.wmImg
    };
  }

  function getCanvasPointerPosition(canvas, event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY
    };
  }

  function isPointerInsideLabWatermark(x, y) {
    const box = state.labPreviewBox;
    if (!box) return false;

    return (
      x >= box.x &&
      x <= box.x + box.w &&
      y >= box.y &&
      y <= box.y + box.h
    );
  }

  function getWatermarkSourceSize(wmImg, scalePercent) {
    const w = Math.max(1, Math.round(wmImg.width * (scalePercent / 100)));
    const h = Math.max(1, Math.round(wmImg.height * (scalePercent / 100)));
    return { w, h };
  }

  function getStampRect(baseWidth, baseHeight, wmWidth, wmHeight, options) {
    const pad = 0;
    let x = 0;
    let y = 0;

    switch (options.position) {
      case 'top-left':
        x = pad;
        y = pad;
        break;

      case 'top-right':
        x = baseWidth - wmWidth - pad;
        y = pad;
        break;

      case 'bottom-left':
        x = pad;
        y = baseHeight - wmHeight - pad;
        break;

      case 'center':
        x = Math.round((baseWidth - wmWidth) / 2);
        y = Math.round((baseHeight - wmHeight) / 2);
        break;

      case 'bottom-right':
      default:
        x = baseWidth - wmWidth - pad;
        y = baseHeight - wmHeight - pad;
        break;
    }

    x += Number(options.offsetX || 0);
    y += Number(options.offsetY || 0);

    const overflowX = Math.round(wmWidth * 0.4);
    const overflowY = Math.round(wmHeight * 0.4);

    x = clamp(Math.round(x), -overflowX, baseWidth - wmWidth + overflowX);
    y = clamp(Math.round(y), -overflowY, baseHeight - wmHeight + overflowY);

    return { x, y, w: wmWidth, h: wmHeight };
  }

  function resizeLabCanvasToContainer() {
    const canvas = els.labPreviewCanvas;
    const wrap = canvas?.parentElement;
    if (!canvas || !wrap) return;

    const rect = wrap.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const padding = isCompactLabLayout() ? 6 : 12;
    const cssWidth = Math.max(360, Math.floor(rect.width - padding));
    const cssHeight = Math.max(260, Math.floor(rect.height - padding));

    const dpr = window.devicePixelRatio || 1;

    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${cssHeight}px`;
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
  }

  function savePreset(slot) {
    const filePath = getCurrentLabImagePath();
    if (!filePath) return;

    const options = getStampOptionsForImage(filePath);

    state.presets[slot] = {
      position: options.position,
      scale: options.scale,
      opacity: options.opacity,
      offsetX: options.offsetX,
      offsetY: options.offsetY
    };

    saveJsonSetting(STORAGE_KEYS.presets, state.presets);
    setStatus(`PRESET ${slot.toUpperCase()} SAVED`);
    log(`Preset saved: ${slot}`);
    updateBatchPresetUi();
  }

  function applyPreset(slot) {
    const filePath = getCurrentLabImagePath();
    if (!filePath) return;

    const preset = state.presets[slot];
    if (!preset) {
      log(`Preset ${slot} is empty.`);
      setStatus(`PRESET ${slot.toUpperCase()} EMPTY`);
      return;
    }

    setStampOptionsForImage(filePath, { ...preset });
    updateLabControlsFromCurrentImage();
    renderLabPreview();

    setStatus(`PRESET ${slot.toUpperCase()} APPLIED`);
    log(`Preset applied: ${slot}`);
  }

  function loadBatchPreset(slot) {
    const preset = state.presets[slot];

    if (!preset) {
      setStatus(`PRESET ${slot.toUpperCase()} EMPTY`);
      log(`Batch preset load failed: ${slot} is empty.`);
      return;
    }

    state.activeBatchPresetSlot = slot;
    state.position = preset.position;
    state.scale = preset.scale;
    state.opacity = preset.opacity;
    state.offsetX = preset.offsetX;
    state.offsetY = preset.offsetY;

    saveSetting(STORAGE_KEYS.position, state.position);
    saveSetting(STORAGE_KEYS.scale, state.scale);
    saveSetting(STORAGE_KEYS.opacity, state.opacity);
    saveSetting(STORAGE_KEYS.offsetX, state.offsetX);
    saveSetting(STORAGE_KEYS.offsetY, state.offsetY);

    if (state.selected.size) {
      state.selected.forEach((filePath) => {
        state.imageStampOptions[filePath] = {
          ...preset
        };
      });

      if (state.currentView === 'lab') {
        updateLabControlsFromCurrentImage();
        renderLabPreview();
      }
    }

    updateBatchPresetUi();

    const label = slot.replace('slot', 'P');
    if (state.selected.size) {
      setStatus(`${label} APPLIED TO SELECTION`);
      log(`Batch preset ${label} applied to ${state.selected.size} selected image(s).`);
    } else {
      setStatus(`${label} SET AS DEFAULT`);
      log(`Batch preset ${label} loaded as default for future selections.`);
    }
  }

  async function renderLabThumbStrip() {
    const selected = getSelectedImages();
    els.labThumbStrip.innerHTML = '';

    updateLabCompactModeUi();

    if (!selected.length) {
      els.labThumbStrip.innerHTML = `
        <div class="empty-lab">
          Select one or more images in the registry to use Watermark Lab.
        </div>
      `;
      updateLabControlsFromCurrentImage();
      return;
    }

    if (isCompactLabLayout()) {
      updateLabControlsFromCurrentImage();
      return;
    }

    ensureLabIndexInBounds();

    const fragment = document.createDocumentFragment();

    selected.forEach((filePath, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `lab-thumb-btn ${index === state.labCurrentIndex ? 'active' : ''}`;
      btn.dataset.path = filePath;
      btn.innerHTML = `
        <span class="lab-thumb-index">#${String(index + 1).padStart(2, '0')}</span>
        <img src="${filePathToHref(filePath)}" alt="">
      `;

      btn.addEventListener('click', () => {
        state.labCurrentIndex = index;
        resetPreviewViewport();
        renderLabThumbStrip();
        renderLabPreview();
      });

      fragment.appendChild(btn);
    });

    els.labThumbStrip.appendChild(fragment);
    updateLabControlsFromCurrentImage();
  }

  async function renderLabPreview() {
    const canvas = els.labPreviewCanvas;
    const ctx = canvas.getContext('2d');
    const targetPath = getCurrentLabImagePath();
    const watermarkPath = getWatermarkPath();

    updateLabCompactModeUi();
    updateLabControlsFromCurrentImage();

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0c1514';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (!targetPath || !watermarkPath || !fs.existsSync(targetPath) || !fs.existsSync(watermarkPath)) {
      ctx.fillStyle = '#d4f0f0';
      ctx.font = '20px "Share Tech Mono"';
      ctx.fillText('Preview unavailable', 30, 50);
      state.labPreviewBox = null;
      return;
    }

    try {
      const { baseImg, wmImg } = await getCachedPreviewImages(targetPath, watermarkPath);
      const options = getStampOptionsForImage(targetPath);

      els.labHudResText.textContent = `${baseImg.width}x${baseImg.height}`;
      els.labHudStampText.textContent = `SCALE ${options.scale}% // OPACITY ${options.opacity}%`;
      els.labHudOffsetText.textContent = `OFFSET X ${options.offsetX} // OFFSET Y ${options.offsetY}`;
      els.labHudPositionText.textContent = `POSITION ${String(options.position).replace('-', ' ').toUpperCase()}`;

      const compact = isCompactLabLayout();

      const baseFit = compact
        ? (canvas.width / baseImg.width)
        : Math.min(canvas.width / baseImg.width, canvas.height / baseImg.height);

      const fit = baseFit;
      const drawW = Math.round(baseImg.width * fit);
      const drawH = Math.round(baseImg.height * fit);

      const zoom = compact ? state.previewViewport.zoom : 1;

      const zoomedW = Math.round(drawW * zoom);
      const zoomedH = Math.round(drawH * zoom);

      let drawX = Math.round((canvas.width - zoomedW) / 2);
      let drawY = compact ? 0 : Math.round((canvas.height - zoomedH) / 2);

      if (compact) {
        drawX += Math.round(state.previewViewport.offsetX);
        drawY += Math.round(state.previewViewport.offsetY);
      }

      state.labPreviewMetrics = {
        fit,
        drawX,
        drawY,
        drawW,
        drawH,
        zoom,
        zoomedW,
        zoomedH,
        canvasWidth: canvas.width,
        canvasHeight: canvas.height,
        baseWidth: baseImg.width,
        baseHeight: baseImg.height
      };

      if (compact) {
        clampPreviewViewport();
        drawX = Math.round((canvas.width - zoomedW) / 2 + state.previewViewport.offsetX);
        drawY = Math.round(state.previewViewport.offsetY);
        state.labPreviewMetrics.drawX = drawX;
        state.labPreviewMetrics.drawY = drawY;
      }

      ctx.drawImage(baseImg, drawX, drawY, zoomedW, zoomedH);

      const wmSourceSize = getWatermarkSourceSize(wmImg, options.scale);
      const rect = getStampRect(
        baseImg.width,
        baseImg.height,
        wmSourceSize.w,
        wmSourceSize.h,
        options
      );

      const previewScale = fit * (state.labPreviewMetrics.zoom || 1);

      const previewX = Math.round(drawX + rect.x * previewScale);
      const previewY = Math.round(drawY + rect.y * previewScale);
      const previewW = Math.max(1, Math.round(rect.w * previewScale));
      const previewH = Math.max(1, Math.round(rect.h * previewScale));

      state.labPreviewBox = {
        x: previewX,
        y: previewY,
        w: previewW,
        h: previewH
      };

      ctx.save();
      ctx.globalAlpha = options.opacity / 100;
      ctx.drawImage(wmImg, previewX, previewY, previewW, previewH);
      ctx.restore();
    } catch (error) {
      console.warn('Lab preview failed:', error);
      state.labPreviewBox = null;
    }
  }

  function testMagickAvailable() {
    try {
      const result = childProcess.spawnSync('magick', ['-version'], { encoding: 'utf8' });
      return !result.error && result.status === 0;
    } catch (_) {
      return false;
    }
  }

  async function applyStamp() {
    const watermarkPath = getWatermarkPath();

    if (!state.sourceFolder) {
      setStatus('SOURCE FOLDER REQUIRED');
      log('Cannot start: source folder is missing.');
      return;
    }

    if (!state.exportFolder) {
      setStatus('EXPORT FOLDER REQUIRED');
      log('Cannot start: export folder is missing.');
      return;
    }

    if (!watermarkPath || !fs.existsSync(watermarkPath)) {
      setStatus('WATERMARK NOT FOUND');
      log('Cannot start: watermark file not found.');
      return;
    }

    if (!state.selected.size) {
      setStatus('NO IMAGES SELECTED');
      log('No images selected.');
      return;
    }

    if (!testMagickAvailable()) {
      setStatus('MAGICK NOT FOUND');
      log("ImageMagick command 'magick' was not found.");
      return;
    }

    fs.mkdir(state.exportFolder);

    const images = [...state.selected];
    setStatus('STAMPING');
    log(`Starting archive stamp on ${images.length} image(s)...`);
    setProgress(0, images.length);

    els.applyStampBtn.disabled = true;
    els.labApplyStampBtn.disabled = true;
    els.scanBtn.disabled = true;
    els.selectAllBtn.disabled = true;
    els.clearSelectionBtn.disabled = true;

    if (els.batchPresetLoadBtns) {
      els.batchPresetLoadBtns.forEach((btn) => {
        btn.disabled = true;
      });
    }

    try {
      let done = 0;

      for (const sourcePath of images) {
        const outputPath = buildStampedOutputPath(sourcePath);
        const outputDir = path.dirname(outputPath);

        fs.mkdir(outputDir);

        if (fs.existsSync(outputPath)) {
          log(`SKIP existing: ${path.basename(sourcePath)}`);
          done += 1;
          setProgress(done, images.length);
          setStatus(`STAMPING ${done}/${images.length}`);
          continue;
        }

        const stampOptions = getStampOptionsForImage(sourcePath);
        const opacityFactor = Math.max(0.01, Math.min(1, stampOptions.opacity / 100));

        let baseImg;
        let wmImg;

        try {
          ({ baseImg, wmImg } = await getCachedPreviewImages(sourcePath, watermarkPath));
        } catch (error) {
          log(`ERROR: ${path.basename(sourcePath)} (preview cache failed: ${error.message})`);
          done += 1;
          setProgress(done, images.length);
          setStatus(`STAMPING ${done}/${images.length}`);
          continue;
        }

        const wmSourceSize = getWatermarkSourceSize(wmImg, stampOptions.scale);
        const rect = getStampRect(
          baseImg.width,
          baseImg.height,
          wmSourceSize.w,
          wmSourceSize.h,
          stampOptions
        );

        const args = [
          sourcePath,
          '(',
          watermarkPath,
          '-resize', `${wmSourceSize.w}x${wmSourceSize.h}!`,
          '-alpha', 'on',
          '-channel', 'A',
          '-evaluate', 'Multiply', opacityFactor.toFixed(4),
          '+channel',
          ')',
          '-gravity', 'NorthWest',
          '-geometry', `${signed(rect.x)}${signed(rect.y)}`,
          '-composite',
          outputPath
        ];

        try {
          const result = childProcess.spawnSync('magick', args, { encoding: 'utf8' });

          if (result.error || result.status !== 0) {
            log(`ERROR: ${path.basename(sourcePath)}`);
            if (result.stderr) {
              log(result.stderr.trim());
            }
          } else {
            log(`OK: ${path.basename(sourcePath)} -> ${path.basename(outputPath)}`);
          }
        } catch (error) {
          log(`ERROR: ${path.basename(sourcePath)} (${error.message})`);
        }

        done += 1;
        setProgress(done, images.length);
        setStatus(`STAMPING ${done}/${images.length}`);
      }

      log('Archive stamp complete.');
      setStatus('DONE');
      await scanSourceFolder();
      setProgress(0, 1);
      switchRightPanel('registry');
    } finally {
      els.applyStampBtn.disabled = false;
      els.labApplyStampBtn.disabled = false;
      els.scanBtn.disabled = false;
      els.selectAllBtn.disabled = false;
      els.clearSelectionBtn.disabled = false;

      if (els.batchPresetLoadBtns) {
        els.batchPresetLoadBtns.forEach((btn) => {
          btn.disabled = false;
        });
      }
    }
  }

  function switchRightPanel(view) {
    state.currentView = view;

    els.registryPanel.classList.toggle('hidden', view !== 'registry');
    els.settingsPanel.classList.toggle('hidden', view !== 'settings');
    els.stampLabPanel.classList.toggle('hidden', view !== 'lab');

    if (els.controlDeck) {
      els.controlDeck.classList.toggle('hidden', view === 'lab');
    }

    els.settingsBtn.textContent = view === 'settings' ? 'BACK' : 'SETTINGS';
    els.watermarkLabBtn.textContent = view === 'lab' ? 'BACK' : 'WATERMARK LAB';

    els.settingsBtn.classList.toggle('is-active', view === 'settings');
    els.watermarkLabBtn.classList.toggle('is-active', view === 'lab');

    if (view === 'lab') {
      if (els.archiveLayout) {
        els.archiveLayout.classList.add('lab-mode');
      }
      updateLabCompactModeUi();
      resizeLabCanvasToContainer();
      renderLabThumbStrip();
      renderLabPreview();
    } else {
      if (els.archiveLayout) {
        els.archiveLayout.classList.remove('lab-mode');
      }
    }
  }

  function initStateFromStorage() {
    const launcherFolder = loadSetting(STORAGE_KEYS.launcherOutputFolder, '');

    state.sourceFolder = loadSetting(STORAGE_KEYS.sourceFolder, launcherFolder || '');
    state.exportFolder = loadSetting(STORAGE_KEYS.exportFolder, '');

    state.scale = Number(loadSetting(STORAGE_KEYS.scale, '25')) || 25;
    state.opacity = Number(loadSetting(STORAGE_KEYS.opacity, '43')) || 43;
    state.position = loadSetting(STORAGE_KEYS.position, 'bottom-right');
    state.offsetX = Number(loadSetting(STORAGE_KEYS.offsetX, '0')) || 0;
    state.offsetY = Number(loadSetting(STORAGE_KEYS.offsetY, '0')) || 0;

    state.watermarkMode = loadSetting(STORAGE_KEYS.watermarkMode, 'default');
    state.watermarkPath = loadSetting(STORAGE_KEYS.watermarkPath, '');
    state.presets = loadJsonSetting(STORAGE_KEYS.presets, {
      slot1: null,
      slot2: null,
      slot3: null
    });

    if (state.watermarkMode === 'custom') {
      if (!state.watermarkPath || !fs?.existsSync(state.watermarkPath)) {
        state.watermarkMode = 'default';
        state.watermarkPath = '';
      }
    }
  }

  function bindElements() {
    els.statusText = $('statusText');

    els.sourceFolderPath = $('sourceFolderPath');
    els.exportFolderPath = $('exportFolderPath');
    els.watermarkModeText = $('watermarkModeText');
    els.watermarkPathText = $('watermarkPathText');

    els.scanBtn = $('scanBtn');
    els.selectAllBtn = $('selectAllBtn');
    els.clearSelectionBtn = $('clearSelectionBtn');
    els.applyStampBtn = $('applyStampBtn');

    els.batchPresetStatusText = $('batchPresetStatusText');
    els.batchPresetLoadBtns = document.querySelectorAll('.batch-preset-load');

    els.settingsBtn = $('settingsBtn');
    els.watermarkLabBtn = $('watermarkLabBtn');
    els.backToMenuBtn = $('backToMenuBtn');

    els.controlDeck = $('controlDeck');
    els.archiveLayout = document.querySelector('.archive-layout');

    els.registryPanel = $('registryPanel');
    els.settingsPanel = $('settingsPanel');
    els.stampLabPanel = $('stampLabPanel');

    els.galleryGrid = $('galleryGrid');
    els.galleryCountText = $('galleryCountText');
    els.selectionCountText = $('selectionCountText');

    els.changeSourceBtn = $('changeSourceBtn');
    els.changeExportBtn = $('changeExportBtn');
    els.chooseWatermarkBtn = $('chooseWatermarkBtn');
    els.resetWatermarkBtn = $('resetWatermarkBtn');
    els.watermarkFileInput = $('watermarkFileInput');

    els.labMainPanel = document.querySelector('.lab-main-panel');
    els.labThumbStrip = $('labThumbStrip');
    els.labPreviewCanvas = $('labPreviewCanvas');
    els.labPrevBtn = $('labPrevBtn');
    els.labNextBtn = $('labNextBtn');

    els.labScaleSlider = $('labScaleSlider');
    els.labOpacitySlider = $('labOpacitySlider');
    els.labOffsetXSlider = $('labOffsetXSlider');
    els.labOffsetYSlider = $('labOffsetYSlider');

    els.labScaleValue = $('labScaleValue');
    els.labOpacityValue = $('labOpacityValue');
    els.labOffsetXValue = $('labOffsetXValue');
    els.labOffsetYValue = $('labOffsetYValue');

    els.labSelectedCountText = $('labSelectedCountText');
    els.labCurrentFileText = $('labCurrentFileText');
    els.labImageIndexText = $('labImageIndexText');
    els.labImageNameText = $('labImageNameText');

    els.labHudResText = $('labHudResText');
    els.labHudStampText = $('labHudStampText');
    els.labHudOffsetText = $('labHudOffsetText');
    els.labHudPositionText = $('labHudPositionText');

    els.removeCurrentFromSelectionBtn = $('removeCurrentFromSelectionBtn');
    els.labApplyStampBtn = $('labApplyStampBtn');

    els.presetSaveBtns = document.querySelectorAll('.lab-preset-save');
    els.presetLoadBtns = document.querySelectorAll('.lab-preset-load');

    els.progressBar = $('progressBar');
    els.terminalLog = $('terminalLog');
  }

  function bindEvents() {
    els.backToMenuBtn.addEventListener('click', () => {
      window.parent.postMessage({ type: 'ACID_BACK_TO_MENU' }, '*');
    });

    els.scanBtn.addEventListener('click', scanSourceFolder);
    els.selectAllBtn.addEventListener('click', selectAll);
    els.clearSelectionBtn.addEventListener('click', clearSelection);
    els.applyStampBtn.addEventListener('click', applyStamp);
    els.labApplyStampBtn.addEventListener('click', applyStamp);

    els.batchPresetLoadBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        loadBatchPreset(btn.dataset.slot);
      });
    });

    els.settingsBtn.addEventListener('click', () => {
      if (state.currentView === 'settings') {
        switchRightPanel('registry');
      } else {
        switchRightPanel('settings');
      }
    });

    els.watermarkLabBtn.addEventListener('click', () => {
      if (state.currentView === 'lab') {
        switchRightPanel('registry');
      } else {
        switchRightPanel('lab');
      }
    });

    els.changeSourceBtn.addEventListener('click', chooseSourceFolder);
    els.changeExportBtn.addEventListener('click', chooseExportFolder);

    els.chooseWatermarkBtn.addEventListener('click', async () => {
      const filePath = await pickWatermarkFile();
      if (!filePath) return;

      state.watermarkMode = 'custom';
      state.watermarkPath = filePath;

      saveSetting(STORAGE_KEYS.watermarkMode, state.watermarkMode);
      saveSetting(STORAGE_KEYS.watermarkPath, state.watermarkPath);

      updateWatermarkUi();
      renderLabPreview();
      log(`Custom watermark selected: ${filePath}`);
    });

    els.resetWatermarkBtn.addEventListener('click', () => {
      state.watermarkMode = 'default';
      state.watermarkPath = '';

      saveSetting(STORAGE_KEYS.watermarkMode, state.watermarkMode);
      saveSetting(STORAGE_KEYS.watermarkPath, state.watermarkPath);

      if (els.watermarkFileInput) {
        els.watermarkFileInput.value = '';
      }

      updateWatermarkUi();
      renderLabPreview();
      log('Default watermark restored.');
    });

    document.querySelectorAll('.lab-pos-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const filePath = getCurrentLabImagePath();
        if (!filePath) return;

        setStampOptionsForImage(filePath, {
          position: btn.dataset.position,
          offsetX: 0,
          offsetY: 0
        });

        updateLabControlsFromCurrentImage();
        renderLabPreview();
      });
    });

    els.labScaleSlider.addEventListener('input', () => {
      const filePath = getCurrentLabImagePath();
      if (!filePath) return;

      const value = Number(els.labScaleSlider.value);
      setStampOptionsForImage(filePath, { scale: value });
      els.labScaleValue.textContent = `${value}%`;
      renderLabPreview();
    });

    els.labOpacitySlider.addEventListener('input', () => {
      const filePath = getCurrentLabImagePath();
      if (!filePath) return;

      const value = Number(els.labOpacitySlider.value);
      setStampOptionsForImage(filePath, { opacity: value });
      els.labOpacityValue.textContent = `${value}%`;
      renderLabPreview();
    });

    els.labOffsetXSlider.addEventListener('input', () => {
      const filePath = getCurrentLabImagePath();
      if (!filePath) return;

      const value = Number(els.labOffsetXSlider.value);
      setStampOptionsForImage(filePath, { offsetX: value });
      els.labOffsetXValue.textContent = `${value}`;
      renderLabPreview();
    });

    els.labOffsetYSlider.addEventListener('input', () => {
      const filePath = getCurrentLabImagePath();
      if (!filePath) return;

      const value = Number(els.labOffsetYSlider.value);
      setStampOptionsForImage(filePath, { offsetY: value });
      els.labOffsetYValue.textContent = `${value}`;
      renderLabPreview();
    });

    els.labPrevBtn.addEventListener('click', () => {
      const selected = getSelectedImages();
      if (!selected.length) return;

      state.labCurrentIndex = (state.labCurrentIndex - 1 + selected.length) % selected.length;
      resetPreviewViewport();
      renderLabThumbStrip();
      renderLabPreview();
    });

    els.labNextBtn.addEventListener('click', () => {
      const selected = getSelectedImages();
      if (!selected.length) return;

      state.labCurrentIndex = (state.labCurrentIndex + 1) % selected.length;
      resetPreviewViewport();
      renderLabThumbStrip();
      renderLabPreview();
    });

    els.removeCurrentFromSelectionBtn.addEventListener('click', removeCurrentImageFromSelection);

    els.presetSaveBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        savePreset(btn.dataset.slot);
      });
    });

    els.presetLoadBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        applyPreset(btn.dataset.slot);
      });
    });

    els.labPreviewCanvas.addEventListener('mousedown', (event) => {
      const filePath = getCurrentLabImagePath();
      if (!filePath) return;

      const pointer = getCanvasPointerPosition(els.labPreviewCanvas, event);

      if (isPointerInsideLabWatermark(pointer.x, pointer.y)) {
        const options = getStampOptionsForImage(filePath);

        state.dragState.active = true;
        state.dragState.pointerStartX = pointer.x;
        state.dragState.pointerStartY = pointer.y;
        state.dragState.startOffsetX = Number(options.offsetX || 0);
        state.dragState.startOffsetY = Number(options.offsetY || 0);

        state.previewViewport.dragMode = 'watermark';
        els.labPreviewCanvas.style.cursor = 'grabbing';
        return;
      }

      if (isCompactLabLayout()) {
        state.previewViewport.dragging = true;
        state.previewViewport.dragMode = 'pan';
        state.previewViewport.startX = pointer.x;
        state.previewViewport.startY = pointer.y;
        state.previewViewport.startOffsetX = state.previewViewport.offsetX;
        state.previewViewport.startOffsetY = state.previewViewport.offsetY;
        els.labPreviewCanvas.style.cursor = 'grabbing';
      }
    });

    els.labPreviewCanvas.addEventListener('mousemove', (event) => {
      if (state.dragState.active || state.previewViewport.dragging) return;

      const pointer = getCanvasPointerPosition(els.labPreviewCanvas, event);

      if (isPointerInsideLabWatermark(pointer.x, pointer.y)) {
        els.labPreviewCanvas.style.cursor = 'grab';
      } else if (isCompactLabLayout()) {
        els.labPreviewCanvas.style.cursor = 'move';
      } else {
        els.labPreviewCanvas.style.cursor = 'default';
      }
    });

    els.labPreviewCanvas.addEventListener('mouseleave', () => {
      if (!state.dragState.active && !state.previewViewport.dragging) {
        els.labPreviewCanvas.style.cursor = 'default';
      }
    });

    els.labPreviewCanvas.addEventListener('wheel', (event) => {
      if (!isCompactLabLayout()) return;

      event.preventDefault();

      const delta = event.deltaY < 0 ? 0.12 : -0.12;
      state.previewViewport.zoom = clamp(
        Number((state.previewViewport.zoom + delta).toFixed(2)),
        1,
        3
      );

      clampPreviewViewport();
      renderLabPreview();
    }, { passive: false });

    window.addEventListener('mousemove', (event) => {
      const filePath = getCurrentLabImagePath();
      if (!filePath) return;

      const pointer = getCanvasPointerPosition(els.labPreviewCanvas, event);

      if (state.dragState.active && state.previewViewport.dragMode === 'watermark') {
        const fit = state.labPreviewMetrics?.fit || 1;
        const zoom = state.labPreviewMetrics?.zoom || 1;
        const previewScale = fit * zoom || 1;

        const dx = Math.round((pointer.x - state.dragState.pointerStartX) / previewScale);
        const dy = Math.round((pointer.y - state.dragState.pointerStartY) / previewScale);

        const nextOffsetX = state.dragState.startOffsetX + dx;
        const nextOffsetY = state.dragState.startOffsetY + dy;

        setStampOptionsForImage(filePath, {
          offsetX: nextOffsetX,
          offsetY: nextOffsetY
        });

        syncLabOffsetUiFromCurrentImage();
        renderLabPreview();
        return;
      }

      if (state.previewViewport.dragging && state.previewViewport.dragMode === 'pan') {
        const dx = Math.round(pointer.x - state.previewViewport.startX);
        const dy = Math.round(pointer.y - state.previewViewport.startY);

        state.previewViewport.offsetX = state.previewViewport.startOffsetX + dx;
        state.previewViewport.offsetY = state.previewViewport.startOffsetY + dy;

        clampPreviewViewport();
        renderLabPreview();
      }
    });

    window.addEventListener('mouseup', () => {
      state.dragState.active = false;
      state.previewViewport.dragging = false;
      state.previewViewport.dragMode = null;
      els.labPreviewCanvas.style.cursor = 'default';
    });

    document.addEventListener('click', (e) => {
      const target = e.target.closest(
        'button, .gallery-card, .lab-thumb-btn, .lab-pos-btn, .batch-preset-load, .lab-preset-save, .lab-preset-load'
      );
      if (!target) return;
      playClickSound();
    });
  }

    async function init() {
    loadAudioPreference();
    bindElements();

    initAudio();
    applyAudioState();

    document.addEventListener('click', enableAudio, { once: true });
    document.addEventListener('keydown', enableAudio, { once: true });
    document.addEventListener('touchstart', enableAudio, { once: true });

    log(`acidfw: ${acidfw ? 'OK' : 'MISSING'} | fs: ${fs ? 'OK' : 'MISSING'} | path: ${path ? 'OK' : 'MISSING'}`);
    log(`fs/path: ${fs && path ? 'OK' : 'MISSING'}`);

    initStateFromStorage();
    bindEvents();

    updateLabCompactModeUi();
    resizeLabCanvasToContainer();

    window.addEventListener('resize', () => {
      updateLabCompactModeUi();
      resizeLabCanvasToContainer();
      clampPreviewViewport();
      if (state.currentView === 'lab') {
        renderLabThumbStrip();
        renderLabPreview();
      }
    });

    updateFolderUi();
    updateWatermarkUi();
    updateSelectionUi();
    updateBatchPresetUi();
    renderLabThumbStrip();
    renderLabPreview();

    log('ARCHIVE STAMP module ready.');
    log('Only non-watermarked images will be shown.');

    if (DEFAULT_WATERMARK_PATH) {
      log(`Default watermark asset: ${DEFAULT_WATERMARK_PATH}`);
    } else {
      log('Default watermark asset not found on disk.');
    }

    if (state.sourceFolder) {
      log(`Source folder loaded from storage: ${state.sourceFolder}`);
    }

    if (state.exportFolder) {
      log(`Export folder loaded from storage: ${state.exportFolder}`);
    }

    if (state.watermarkMode === 'custom' && state.watermarkPath) {
      log(`Custom watermark restored from storage: ${state.watermarkPath}`);
    }

    setStatus('READY');

    if (state.sourceFolder) {
      log('Source folder ready. Click SCAN to load pending images.');
    }

    switchRightPanel('registry');
  }

  init();
})();