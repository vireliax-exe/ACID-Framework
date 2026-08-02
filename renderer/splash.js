/* ACID Framework - Menu principal avec séquence audio */
/* assets est à la racine du projet (../assets/ depuis renderer/) */

(() => {
  'use strict';

  function getAssetsBaseUrl() {
    return new URL('../assets/', document.baseURI).href;
  }

  const assetsBase = getAssetsBaseUrl();
  const audioPath = assetsBase;

  const STORAGE_KEYS = {
    audioEnabled: 'acidfw_audio_enabled',
    wallpaperDataUrl: 'acidfw_wallpaper_dataurl',
    outputFolderPath: 'acidfw_output_folder_path',
    skipBootIntro: 'acidfw_skip_boot_intro'
  };

  // ===== CONFIGURATION AUDIO =====
  let bootSound = null;
  let bipSound = null;
  let clickSound = null;
  let poweredSound = null;
  let ambientLoop = null;

  let isAudioInitialized = false;
  let bootStarted = false;
  let ambientStarted = false;
  let bootFadeOutTimer = null;

  // ===== UI / STATE =====
  let selectedModule = 'characterbuilder';
  let transitionLock = false;
  let moduleIsOpen = false;
  let archiveRefreshTimer = null;
  let archiveRefreshInProgress = false;

  let moduleDetailsOpen = false;
  let systemPanelOpen = false;
  let toolsMenuOpen = false;

  let audioEnabled = true;
  let outputFolderPath = '';
  let outputImageCount = 0;

  // ===== MODULES =====
    const modules = [
    {
      id: 'monstergirl',
      name: 'MONSTER GIRL',
      icon: assetsBase + 'module-monstergirl-icon.png',
      description: 'Hybrid Female DNA Graft Module',
      badges: ['GENE SPLICE', 'HYBRID STRAIN', 'MUTATION', 'BIOFORM'],
      path: 'modules/monstergirl/index.html'
    },
    {
      id: 'characterbuilder',
      name: 'CHARACTER BUILDER',
      icon: assetsBase + 'module-charabuilder.png',
      description: 'Predefined Entity Synthesis Module',
      badges: ['ENTITY', 'STYLESET', 'OUTFIT SYS', 'GENETIC PROFILE'],
      path: 'modules/Character Builder/index.html'
    },
    {
      id: 'arcaneforge',
      name: 'ARCANE FORGE',
      icon: assetsBase + 'module-arcaneforge.png',
      description: 'Fantasy character synthesis module for races, appearance, classes, alignment, outfits and scenes.',
      badges: ['FANTASY', 'RACE MIX', 'CLASS CORE', 'ARCANE BUILD'],
      path: 'modules/Arcane Forge/index.html'
    }
  ];

  // ===== AUDIO =====
  function initAudio() {
    if (isAudioInitialized) return;

    try {
      console.log('🎵 Initializing audio...');

      bootSound = new Audio(audioPath + 'acid-boot.wav');
      bipSound = new Audio(audioPath + 'acid-menu-bip.wav');
      clickSound = new Audio(audioPath + 'crt_click.mp3');
      poweredSound = new Audio(audioPath + 'acid-powered.wav');
      ambientLoop = new Audio(audioPath + 'static.mp3');

      ambientLoop.loop = true;
      ambientLoop.volume = 0.15;

      bootSound.volume = 0.8;
      bipSound.volume = 0.5;
      clickSound.volume = 0.4;
      poweredSound.volume = 0.9;

      bootSound.load();
      bipSound.load();
      clickSound.load();
      poweredSound.load();
      ambientLoop.load();

      isAudioInitialized = true;
      console.log('✅ Audio system initialized');
    } catch (error) {
      console.warn('❌ Failed to initialize audio:', error);
    }
  }

  function playTextBip() {
    if (!audioEnabled || !bipSound) return;
    try {
      const bip = bipSound.cloneNode();
      bip.volume = 0.4;
      bip.play().catch((e) => console.log('Bip play error:', e));
    } catch (e) {
      console.warn('Error playing bip:', e);
    }
  }

  function playBootSound() {
    if (!audioEnabled || !bootSound) return;
    try {
      bootSound.currentTime = 0;
      bootSound.play().catch((e) => console.log('Boot play error:', e));
      console.log('▶️ Boot sound started');
    } catch (e) {
      console.warn('Error playing boot sound:', e);
    }
  }

  function playPoweredSound() {
    if (!audioEnabled || !poweredSound) return;
    try {
      poweredSound.currentTime = 0;
      poweredSound.play().catch((e) => console.log('Powered play error:', e));
      console.log('⚡ Powered sound played');
    } catch (e) {
      console.warn('Error playing powered sound:', e);
    }
  }

  function startAmbientLoop() {
    if (!audioEnabled || !ambientLoop || ambientStarted) return;
    try {
      ambientLoop.currentTime = 0;
      ambientLoop.play().catch((e) => console.log('Ambient play error:', e));
      ambientStarted = true;
      console.log('🌫️ Ambient loop started');
    } catch (e) {
      console.warn('Error starting ambient:', e);
    }
  }

  function stopAmbientLoop() {
    if (!ambientLoop) return;
    ambientLoop.pause();
    ambientLoop.currentTime = 0;
    ambientStarted = false;
  }

  function fadeOutBootSound(duration = 1500) {
    if (!audioEnabled || !bootSound) return;

    const startVolume = bootSound.volume;
    const steps = 20;
    const stepTime = duration / steps;
    let currentStep = 0;

    if (bootFadeOutTimer) {
      clearInterval(bootFadeOutTimer);
    }

    bootFadeOutTimer = setInterval(() => {
      currentStep++;
      const newVolume = startVolume * (1 - currentStep / steps);
      bootSound.volume = Math.max(0, newVolume);

      if (currentStep >= steps) {
        clearInterval(bootFadeOutTimer);
        bootSound.pause();
        bootSound.currentTime = 0;
        bootSound.volume = startVolume;
      }
    }, stepTime);
  }

  function playClickSound() {
    if (!audioEnabled || !clickSound) return;
    try {
      const click = clickSound.cloneNode();
      click.volume = 0.4;
      click.play().catch(() => {});
    } catch (_) {}
  }

  function loadAudioPreference() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.audioEnabled);
      audioEnabled = saved === null ? true : saved === 'true';
    } catch (_) {
      audioEnabled = true;
    }
  }

  function saveAudioPreference() {
    try {
      localStorage.setItem(STORAGE_KEYS.audioEnabled, String(audioEnabled));
    } catch (_) {}
  }

  function applyAudioState() {
    if (!audioEnabled) {
      if (bootSound) {
        bootSound.pause();
        bootSound.currentTime = 0;
      }

      if (poweredSound) {
        poweredSound.pause();
        poweredSound.currentTime = 0;
      }

      if (ambientLoop) {
        ambientLoop.pause();
        ambientLoop.currentTime = 0;
        ambientStarted = false;
      }

      return;
    }

    if (!moduleIsOpen) {
      startAmbientLoop();
    }
  }

  function updateAudioUi() {
    const taskbarAudioIcon = document.getElementById('taskbarAudioIcon');
    const taskbarAudioBtn = document.getElementById('taskbarAudioBtn');

    if (taskbarAudioIcon) {
      taskbarAudioIcon.textContent = audioEnabled ? '🔊' : '🔇';
    }

    if (taskbarAudioBtn) {
      taskbarAudioBtn.setAttribute(
        'aria-label',
        audioEnabled ? 'Mute ambient audio' : 'Enable ambient audio'
      );
      taskbarAudioBtn.setAttribute(
        'title',
        audioEnabled ? 'AUDIO ON' : 'AUDIO OFF'
      );
    }
  }

  function broadcastAudioStateToModule() {
    const moduleFrame = document.getElementById('moduleFrame');
    const targetWindow = moduleFrame?.contentWindow;

    if (!targetWindow) return;

    targetWindow.postMessage(
      {
        type: 'ACID_AUDIO_STATE',
        enabled: audioEnabled
      },
    );
  }

  function setAudioEnabled(value) {
    audioEnabled = !!value;
    saveAudioPreference();
    applyAudioState();
    updateAudioUi();
    broadcastAudioStateToModule();
  }

  function toggleAudio() {
    setAudioEnabled(!audioEnabled);
  }

  // ===== SKIP BOOT =====
  function getSkipBootPreference() {
    try {
      return localStorage.getItem(STORAGE_KEYS.skipBootIntro) === 'true';
    } catch (_) {
      return false;
    }
  }

  function saveSkipBootPreference(enabled) {
    try {
      localStorage.setItem(STORAGE_KEYS.skipBootIntro, String(!!enabled));
    } catch (_) {}
  }

  function updateSkipBootUi() {
    const skipBootToggle = document.getElementById('skipBootToggle');
    if (!skipBootToggle) return;
    skipBootToggle.checked = getSkipBootPreference();
  }

  function showMainMenuImmediate() {
    const bootScreen = document.querySelector('.crt-boot');
    const mainMenu = document.querySelector('.main-menu');

    if (bootScreen) {
      bootScreen.classList.remove('fade-out');
      bootScreen.style.display = 'none';
    }

    if (mainMenu) {
      mainMenu.classList.remove('hidden');
      mainMenu.classList.add('visible');
    }

    initAudio();
    applyAudioState();
    setSystemStatus('READY');
    updateTicker();
  }

  // ===== WALLPAPER =====
  function loadWallpaperPreference() {
    try {
      return localStorage.getItem(STORAGE_KEYS.wallpaperDataUrl) || '';
    } catch (_) {
      return '';
    }
  }

  function saveWallpaperPreference(dataUrl) {
    try {
      if (dataUrl) {
        localStorage.setItem(STORAGE_KEYS.wallpaperDataUrl, dataUrl);
      } else {
        localStorage.removeItem(STORAGE_KEYS.wallpaperDataUrl);
      }
    } catch (error) {
      console.warn('Wallpaper save failed:', error);
    }
  }

  function applyWallpaper(dataUrl) {
    const wallpaperLayer = document.getElementById('wallpaperLayer');
    if (!wallpaperLayer) return;

    if (dataUrl) {
      wallpaperLayer.style.backgroundImage = `
        linear-gradient(180deg, rgba(14,32,32,0.42), rgba(6,16,16,0.62)),
        url("${dataUrl}")
      `;
    } else {
      wallpaperLayer.style.backgroundImage = '';
    }
  }

  function onWallpaperFileSelected(file) {
    if (!file || !file.type.startsWith('image/')) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      saveWallpaperPreference(dataUrl);
      applyWallpaper(dataUrl);
    };
    reader.readAsDataURL(file);
  }

  function restoreSavedWallpaper() {
    const saved = loadWallpaperPreference();
    if (saved) applyWallpaper(saved);
  }

  function resetWallpaper() {
    saveWallpaperPreference('');
    applyWallpaper('');
    const input = document.getElementById('wallpaperFileInput');
    if (input) input.value = '';
  }

  // ===== OUTPUT FOLDER / IMAGE COUNT =====
  function loadOutputFolderPreference() {
  try {
    outputFolderPath = localStorage.getItem(STORAGE_KEYS.outputFolderPath) || '';
    if (outputFolderPath && window.acidfw?.setOutputFolder) {
      setTimeout(() => window.acidfw.setOutputFolder(outputFolderPath), 500);
    }
  } catch (_) {
    outputFolderPath = '';
  }
}

  function saveOutputFolderPreference(folderPath) {
    try {
      if (folderPath) {
        localStorage.setItem(STORAGE_KEYS.outputFolderPath, folderPath);
      } else {
        localStorage.removeItem(STORAGE_KEYS.outputFolderPath);
      }
    } catch (_) {}
  }

  function isImageFile(filename) {
    return /\.(png|jpe?g|webp|bmp|gif)$/i.test(String(filename || ''));
  }

  async function refreshOutputImageCount() {
  outputImageCount = 0;

  if (!outputFolderPath) {
    updateTicker();
    return;
  }

  try {
    const result = await window.acidfw.getOutputFolderCount();
    outputImageCount = result?.count || 0;
  } catch (error) {
    console.warn('Failed to get output folder count:', error);
    outputImageCount = 0;
  }

  updateTicker();
}

  async function pickOutputFolder() {
  try {
    const folderPath = await window.acidfw.pickOutputFolder();
    if (!folderPath) return;

    outputFolderPath = folderPath;
    saveOutputFolderPreference(outputFolderPath);
    await refreshOutputImageCount();
  } catch (error) {
    console.warn('Failed to pick output folder:', error);
  }
}

  function updateTicker() {
    const ticker = document.getElementById('taskbarInfoTicker');
    const installedModulesCount = document.getElementById('installedModulesCount');

    if (ticker) {
      const countText = String(outputImageCount).padStart(3, '0');
      ticker.textContent = `SUBJECT ARCHIVE // ${countText} \\\\`;
    }

    if (installedModulesCount) {
      installedModulesCount.textContent = `${String(modules.length).padStart(2, '0')} MODULES INSTALLED`;
    }
  }

  function setSystemStatus(text) {
    const panelStatusText = document.getElementById('panelStatusText');
    const taskbarSystemState = document.getElementById('taskbarSystemState');

    if (panelStatusText) panelStatusText.textContent = text;
    if (taskbarSystemState) taskbarSystemState.textContent = text;
  }

  // ===== LANCER LA SÉQUENCE DE BOOT =====
  function startBootSequence() {
    if (bootStarted) return;
    bootStarted = true;

    initAudio();

    setTimeout(() => playBootSound(), 100);

    const bootLines = document.querySelectorAll('.boot-line');
    bootLines.forEach((_, index) => {
      const delay = 1000 + (index * 800);
      setTimeout(() => playTextBip(), delay);
    });

    setTimeout(() => {
      fadeOutBootSound(1500);
      setTimeout(() => playPoweredSound(), 500);
      setTimeout(() => startAmbientLoop(), 1800);
    }, 7000);
  }

  // ===== SÉQUENCE D'ALLUMAGE =====
  function bootSequence() {
    const bootScreen = document.querySelector('.crt-boot');
    const mainMenu = document.querySelector('.main-menu');

    startBootSequence();

    setTimeout(() => {
      if (bootScreen) {
        bootScreen.classList.add('fade-out');
      }

      setTimeout(() => {
        if (bootScreen) {
          bootScreen.style.display = 'none';
        }

        if (mainMenu) {
          mainMenu.classList.remove('hidden');

          setTimeout(() => {
            mainMenu.classList.add('visible');
            setSystemStatus('READY');
            updateTicker();
          }, 50);
        }
      }, 1500);
    }, 7000);
  }

  // ===== PANELS =====
  function closeToolsMenu() {
    const toolsMenu = document.getElementById('toolsMenu');
    const toolsBtn = document.getElementById('taskbarToolsBtn');

    if (!toolsMenu) return;

    toolsMenu.classList.remove('is-open');
    toolsMenu.classList.add('hidden');
    toolsMenu.setAttribute('aria-hidden', 'true');

    if (toolsBtn) {
      toolsBtn.classList.remove('is-open');
      toolsBtn.setAttribute('aria-expanded', 'false');
    }

    toolsMenuOpen = false;

    if (!moduleDetailsOpen && !systemPanelOpen) {
      setSystemStatus('READY');
    }
  }

  function openToolsMenu() {
    const toolsMenu = document.getElementById('toolsMenu');
    const toolsBtn = document.getElementById('taskbarToolsBtn');

    if (!toolsMenu || !toolsBtn) return;

    closeModuleDetails();
    closeSystemPanel();

    toolsMenu.classList.remove('hidden');

    requestAnimationFrame(() => {
      toolsMenu.classList.add('is-open');
    });

    toolsMenu.setAttribute('aria-hidden', 'false');
    toolsBtn.classList.add('is-open');
    toolsBtn.setAttribute('aria-expanded', 'true');

    toolsMenuOpen = true;
    setSystemStatus('SUBSYSTEM UTILITIES');
  }

  function toggleToolsMenu() {
    if (toolsMenuOpen) {
      closeToolsMenu();
    } else {
      openToolsMenu();
    }
  }

  function setOverlayVisible(visible) {
    const overlay = document.getElementById('menuOverlay');
    if (!overlay) return;

    overlay.classList.toggle('hidden', !visible);
    overlay.setAttribute('aria-hidden', visible ? 'false' : 'true');
  }

  function closeModuleDetails() {
    const panel = document.getElementById('moduleDetailsPanel');
    if (!panel) return;

    panel.classList.add('hidden');
    moduleDetailsOpen = false;
    setSystemStatus('READY');

    if (!systemPanelOpen) {
      setOverlayVisible(false);
    }
  }

  function closeSystemPanel() {
    const panel = document.getElementById('systemPanel');
    if (!panel) return;

    panel.classList.add('hidden');
    systemPanelOpen = false;
    setSystemStatus('READY');

    if (!moduleDetailsOpen) {
      setOverlayVisible(false);
    }

    const btn = document.getElementById('systemPanelBtn');
    if (btn) btn.classList.remove('is-open');
  }

  function closeAllPanels() {
    closeModuleDetails();
    closeSystemPanel();
    closeToolsMenu();
    setOverlayVisible(false);
  }

  function openSystemPanel() {
    const panel = document.getElementById('systemPanel');
    if (!panel) return;

    closeModuleDetails();
    closeToolsMenu();
    panel.classList.remove('hidden');
    systemPanelOpen = true;
    setOverlayVisible(true);
    setSystemStatus('SYSTEM MENU');

    const btn = document.getElementById('systemPanelBtn');
    if (btn) btn.classList.add('is-open');
  }

  function renderModuleDetails(mod) {
    if (!mod) return;

    const title = document.getElementById('moduleDetailsTitle');
    const icon = document.getElementById('moduleDetailsIcon');
    const desc = document.getElementById('moduleDetailsDescription');
    const badges = document.getElementById('moduleDetailsBadges');
    const launchBtn = document.getElementById('launchModuleFromPanelBtn');

    if (title) title.textContent = mod.name;
    if (icon) {
      icon.src = mod.icon;
      icon.alt = mod.name;
    }
    if (desc) desc.textContent = mod.description || '';

    if (badges) {
      badges.innerHTML = (mod.badges || [])
        .map((b) => `<span class="module-badge">${b}</span>`)
        .join('');
    }

    if (launchBtn) {
      launchBtn.dataset.module = mod.id;
    }
  }

  function openModuleDetails(moduleId) {
    const panel = document.getElementById('moduleDetailsPanel');
    const mod = modules.find((m) => m.id === moduleId);
    if (!panel || !mod) return;

    closeToolsMenu();

    selectedModule = mod.id;
    renderModuleDetails(mod);

    document.querySelectorAll('.module-card').forEach((c) => {
      c.classList.toggle('active', c.dataset.module === mod.id);
    });

    closeSystemPanel();
    panel.classList.remove('hidden');
    moduleDetailsOpen = true;
    setOverlayVisible(true);
    setSystemStatus('MODULE SELECTED');
  }

  // ===== RENDU DES MODULES =====
  function renderModules() {
    const grid = document.getElementById('modulesGrid');
    if (!grid) return;

    grid.innerHTML = '';

    modules.forEach((mod) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `module-card ${mod.id === selectedModule ? 'active' : ''}`;
      card.dataset.module = mod.id;
      card.dataset.path = mod.path;
      card.setAttribute('aria-label', `Open ${mod.name}`);

      const iconHtml = `<img src="${mod.icon}" alt="${mod.name}" class="module-icon-img">`;

      card.innerHTML = `
        <div class="module-icon">${iconHtml}</div>
        <div class="module-info">
          <h3>${mod.name}</h3>
          <div class="module-description">${mod.description}</div>
          <div class="module-badges">
            ${(mod.badges || []).map((b) => `<span class="module-badge">${b}</span>`).join('')}
          </div>
        </div>
      `;

      card.addEventListener('click', () => {
        selectedModule = mod.id;
        playClickSound();
        openModuleDetails(mod.id);
      });

      card.addEventListener('dblclick', () => {
        selectedModule = mod.id;
        playClickSound();
        closeAllPanels();
        launchModule();
      });

      grid.appendChild(card);
    });

    updateTicker();
  }

  // ===== LANCER LE MODULE =====
  function launchModulePath(modulePath) {
    if (transitionLock || moduleIsOpen) return;
    if (!modulePath) return;

    closeAllPanels();

    transitionLock = true;
    playClickSound();
    setSystemStatus('LOADING');

    if (ambientLoop) {
      ambientLoop.pause();
      ambientLoop.currentTime = 0;
      ambientStarted = false;
    }

    const mainMenu = document.querySelector('.main-menu');
    const moduleContainer = document.getElementById('moduleContainer');
    const moduleFrame = document.getElementById('moduleFrame');

    if (!moduleContainer || !moduleFrame || !mainMenu) {
      transitionLock = false;
      return;
    }

    const transitionScreen = document.createElement('div');
    transitionScreen.className = 'transition-screen';
    transitionScreen.innerHTML = `
      <div class="transition-content">
        <div class="transition-logo">
          <img src="${assetsBase + 'acid-logo-small.png'}" alt="ACID">
        </div>
        <div class="transition-text">LOADING MODULE...</div>
        <div class="transition-progress">
          <div class="transition-progress-bar"></div>
        </div>
      </div>
    `;
    document.body.appendChild(transitionScreen);

    requestAnimationFrame(() => transitionScreen.classList.add('visible'));

    let progress = 0;
    const progressBar = transitionScreen.querySelector('.transition-progress-bar');
    const interval = setInterval(() => {
      progress += Math.random() * 12;
      if (progress >= 92) progress = 92;
      if (progressBar) progressBar.style.width = progress + '%';
    }, 90);

    moduleContainer.classList.remove('hidden');
    moduleContainer.classList.remove('fade-out');
    moduleContainer.classList.add('fade-in');

    const onFrameLoad = () => {
      clearInterval(interval);
      if (progressBar) progressBar.style.width = '100%';

      mainMenu.classList.add('fade-out');
      moduleContainer.classList.add('visible');

      broadcastAudioStateToModule();

      setTimeout(() => {
        transitionScreen.classList.remove('visible');
        setTimeout(() => transitionScreen.remove(), 350);
      }, 250);

      setTimeout(() => {
        mainMenu.classList.add('hidden');
        mainMenu.classList.remove('fade-out');
        moduleIsOpen = true;
        transitionLock = false;
      }, 350);
    };

    moduleFrame.addEventListener('load', onFrameLoad, { once: true });

    const resolvedModuleUrl = new URL(modulePath, document.baseURI).href;
    console.log('Loading module URL:', resolvedModuleUrl);

    moduleFrame.src = resolvedModuleUrl;
  }

  function launchModule() {
    if (!selectedModule) return;

    const selectedCard = document.querySelector(`.module-card[data-module="${selectedModule}"]`);
    if (!selectedCard) return;

    launchModulePath(selectedCard.dataset.path);
  }

  function unloadModule() {
    playClickSound();

    const mainMenu = document.querySelector('.main-menu');
    const moduleContainer = document.getElementById('moduleContainer');
    const moduleFrame = document.getElementById('moduleFrame');

    if (!moduleContainer || !moduleFrame || !mainMenu) return;

    mainMenu.classList.remove('hidden');
    requestAnimationFrame(() => mainMenu.classList.add('visible'));

    moduleContainer.classList.remove('visible');
    moduleContainer.classList.add('fade-out');

    setTimeout(() => {
      moduleFrame.src = 'about:blank';
      moduleContainer.classList.add('hidden');
      moduleContainer.classList.remove('fade-out');
      moduleContainer.classList.remove('fade-in');
      moduleIsOpen = false;
      setSystemStatus('READY');
    }, 350);

    setTimeout(() => startAmbientLoop(), 200);
  }

  window.addEventListener('message', (e) => {
    if (e?.data?.type === 'ACID_BACK_TO_MENU') {
      unloadModule();
      return;
    }

    // Un module a bascule l'audio depuis son propre bouton.
    // On aligne l'etat du shell : preference, ambiance et icone taskbar.
    // On ne repasse PAS par setAudioEnabled() pour eviter de rediffuser
    // le message vers le module qui vient de nous l'envoyer.
    if (e?.data?.type === 'ACID_AUDIO_STATE') {
      audioEnabled = !!e.data.enabled;
      saveAudioPreference();
      applyAudioState();
      updateAudioUi();
    }
  });

  function startArchiveAutoRefresh() {
    if (archiveRefreshTimer) {
      clearInterval(archiveRefreshTimer);
      archiveRefreshTimer = null;
    }

    archiveRefreshTimer = setInterval(async () => {
      if (!outputFolderPath) return;

      if (moduleIsOpen) return;

      if (archiveRefreshInProgress) return;

      archiveRefreshInProgress = true;

      try {
        await refreshOutputImageCount();
      } catch (error) {
        console.warn('Archive auto-refresh failed:', error);
      } finally {
        archiveRefreshInProgress = false;
      }
    }, 60000);
  }

  // ===== INITIALISATION =====
 function init() {
  loadAudioPreference();
  restoreSavedWallpaper();
  renderModules();
  updateAudioUi();
  updateSkipBootUi();

  if (window.acidfw?.onOutputFolderUpdate) {
    window.acidfw.onOutputFolderUpdate((data) => {
      outputImageCount = data?.count || 0;
      outputFolderPath = data?.path || outputFolderPath;
      updateTicker();
    });
  }

  loadOutputFolderPreference(); // ← déplacé après onOutputFolderUpdate


    const systemPanelBtn = document.getElementById('systemPanelBtn');
    const closeSystemPanelBtn = document.getElementById('closeSystemPanelBtn');
    const closeModuleDetailsBtn = document.getElementById('closeModuleDetailsBtn');
    const launchModuleFromPanelBtn = document.getElementById('launchModuleFromPanelBtn');
    const menuOverlay = document.getElementById('menuOverlay');

    const taskbarToolsBtn = document.getElementById('taskbarToolsBtn');
    const toolsMenu = document.getElementById('toolsMenu');
    const archiveStampToolBtn = document.getElementById('archiveStampToolBtn');

    const taskbarAudioBtn = document.getElementById('taskbarAudioBtn');

    const setOutputFolderBtn = document.getElementById('setOutputFolderBtn');
    const changeWallpaperBtn = document.getElementById('changeWallpaperBtn');
    const resetWallpaperBtn = document.getElementById('resetWallpaperBtn');
    const wallpaperFileInput = document.getElementById('wallpaperFileInput');
    const skipBootToggle = document.getElementById('skipBootToggle');

    const socialLinks = [
      document.getElementById('discordLink'),
      document.getElementById('instagramLink'),
      document.getElementById('deviantartLink'),
      document.getElementById('kofiLink')
    ];

    if (systemPanelBtn) {
      systemPanelBtn.addEventListener('click', () => {
        playClickSound();
        if (systemPanelOpen) {
          closeSystemPanel();
        } else {
          openSystemPanel();
        }
      });
    }

    if (closeSystemPanelBtn) {
      closeSystemPanelBtn.addEventListener('click', () => {
        playClickSound();
        closeSystemPanel();
      });
    }

    if (closeModuleDetailsBtn) {
      closeModuleDetailsBtn.addEventListener('click', () => {
        playClickSound();
        closeModuleDetails();
      });
    }

    if (launchModuleFromPanelBtn) {
      launchModuleFromPanelBtn.addEventListener('click', () => {
        playClickSound();
        launchModule();
      });
    }

    if (menuOverlay) {
      menuOverlay.addEventListener('click', () => {
        closeAllPanels();
      });
    }

    if (taskbarToolsBtn) {
      taskbarToolsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        playClickSound();
        toggleToolsMenu();
      });
    }

    if (toolsMenu) {
      toolsMenu.addEventListener('click', (e) => {
        e.stopPropagation();
      });
    }

    if (archiveStampToolBtn) {
      archiveStampToolBtn.addEventListener('click', () => {
        playClickSound();
        closeToolsMenu();
        launchModulePath('tools/archive-stamp/index.html');
      });
    }

    if (taskbarAudioBtn) {
      taskbarAudioBtn.addEventListener('click', () => {
        playClickSound();
        toggleAudio();
      });
    }

    if (setOutputFolderBtn) {
      setOutputFolderBtn.addEventListener('click', async () => {
        playClickSound();
        await pickOutputFolder();
      });
    }

    if (changeWallpaperBtn && wallpaperFileInput) {
      changeWallpaperBtn.addEventListener('click', () => {
        playClickSound();
        wallpaperFileInput.click();
      });
    }

    if (wallpaperFileInput) {
      wallpaperFileInput.addEventListener('change', (e) => {
        const file = e.target?.files?.[0];
        if (file) onWallpaperFileSelected(file);
      });
    }

    if (resetWallpaperBtn) {
      resetWallpaperBtn.addEventListener('click', () => {
        playClickSound();
        resetWallpaper();
      });
    }

    if (skipBootToggle) {
      skipBootToggle.addEventListener('change', () => {
        playClickSound();
        saveSkipBootPreference(skipBootToggle.checked);
      });
    }

    socialLinks.forEach((link) => {
      if (!link) return;
      link.addEventListener('click', () => {
        playClickSound();
      });
    });

    document.addEventListener('click', () => {
      if (toolsMenuOpen) {
        closeToolsMenu();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (moduleDetailsOpen || systemPanelOpen || toolsMenuOpen) {
          closeAllPanels();
        }
      }
    });

    setSystemStatus('BOOTING');
    startArchiveAutoRefresh();

    if (getSkipBootPreference()) {
      showMainMenuImmediate();

      setTimeout(() => {
        refreshOutputImageCount().catch((error) => {
          console.warn('Initial archive count failed:', error);
        });
      }, 300);
    } else {
      bootSequence();

      setTimeout(() => {
        refreshOutputImageCount().catch((error) => {
          console.warn('Initial archive count failed:', error);
        });
      }, 9000);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();