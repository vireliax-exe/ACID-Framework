"use strict";

/* ================================================================
   ACID FRAMEWORK — MONSTER GIRL
   Prompt generation for monster girls: MGE catalogue and free chimera.
   No classes, no alignment axis, no weapons — the subject is the creature.
   ================================================================ */

// ── Audio state ──────────────────────────────────────────────────
let ambientAudio        = null;
let clickAudio          = null;
let isAudioInitialized  = false;
let audioEnabled        = true;

// ── State ────────────────────────────────────────────────────────
const state = {
  data: {
    species: [],
    traits: {},
    fashionPieces: {},
    fashionRules: null,
    outfitPresets: {},
    actions: {},
    backgrounds: {},
    bgAffords: {},
    appearanceSurface: null,
    appearanceBody: null,
    appearanceFace: null,
    appearanceHair: null,
  },
  ui: {
    // Identity
    // Mode LIST : une espece du catalogue MGE. Mode CHIMERA : une
    // composition libre a partir de slots.
    selectedSpeciesId: "",
    speciesMode: "list",
    chimera: { anthro: "monster", base: "", ears: "", horns: "", tail: "",
               wings: "", arms: "", legs: "", surface: "",
               eye_shape: "", eye_pupils: "", eye_details: [],
               color: "" },
    customSpecies: [],
    hiddenSpecies: [],
    speciesSearch: "",
    speciesCategory: "",
    gender: "female",
    ageBracket: "adult",     // "adult" | "younger" | "child"
    // Appearance
    appearanceMode: "auto",
    overrideSkinColor: "",
    overrideHairColor: "",
    overrideHairStyle: "",
    overrideEyeColor: "",
    overrideBuild: "",
    overrideHeight: "",
    overrideChestSize: "",
    overrideFacialHair: "",
    overrideFaceShape: "",
    // Surface details
    overrideSkinTexture: "",
    overrideGlowEffect: "",
    overrideFantasyMarkings: "",
    overrideFaceScar: "",
    overrideBodyScar: "",
    overrideTattooStyle: "",
    overrideTattooPlacement: "",
    generatedAppearance: null,
    // Gear
    gearMode: "fashion",
    fashionSuggestivity: 30,
    presetCategory: "",
    presetSubcategory: "",
    selectedPresetId: "",
    generatedGear: null,
    generatedWeapon: null,
    // Scene
    poseMode: "auto",
    backgroundMode: "auto",
    selectedPoseId: "",
    poseLocks: {},
    selectedBackgroundId: "",
    poseRatingFilters: { sfw: true, ecchi: false, nsfw: false, extreme: false },
    poseFamilyFilter: "",
    backgroundStyleFilter: "",
    generatedScene: null,
    // Prompt options
    includeQualityTags: true,
    includePoseTags: true,
    includeBackgroundTags: true,
    includeRaceTags: true,
    qualityPreset: "illustrious_default",
    customPresets: {},
    promptLocks: {},
    promptRolls: {},
    lastCompoTags: [],
    lastAlignTags: [],
    lastBlockCats: [],          // { id: [tags] } — persiste dans localStorage
    promptLocks: {},            // familles verrouillees pour REGENERATE
    lastCompoTags: [],          // tags de cadrage : rattaches a la pose
    lastAlignTags: [],          // effets d'alignement : rattaches a l'apparence
    lastBlockCats: [],          // categorie de chaque bloc reellement emis
    promptRolls: {},            // tirages memorises faits au build
    embedEnabled: true,
    embedInput: "",
    savedEmbeds: [],
    selectedSavedEmbeds: [],
    // Wizard
    currentStep: "species",
    maxUnlockedStepIndex: 0,
    hasGenerated: false,
    characters: [],
    pendingSaveImageDataUrl: null,
    renameTargetId: null,
    activeModuleId: "monstergirl",
  },
};

const STEP_ORDER = ["species", "appearance", "gear", "scene", "prompt", "summary", "output"];

// ── Data paths ───────────────────────────────────────────────────
const DATA_ROOT = "./data/database";

const DATA_PATHS = {
  species:          `${DATA_ROOT}/species.json`,
  traits:           `${DATA_ROOT}/traits.json`,
  fashionPieces:    `${DATA_ROOT}/fashion_pieces.json`,
  fashionRules:     `${DATA_ROOT}/fashion_rules.json`,
  outfitPresets:    `${DATA_ROOT}/outfit_presets.json`,
  actions:            `${DATA_ROOT}/actions.json`,
  scenes:             `${DATA_ROOT}/scenes.json`,
  backgrounds:      `${DATA_ROOT}/backgrounds.json`,
  bgAffords:        `${DATA_ROOT}/backgrounds_affordances.json`,
  appearanceSurface:`${DATA_ROOT}/appearance_surface.json`,
  appearanceBody:   `${DATA_ROOT}/appearance_body.json`,
  appearanceFace:   `${DATA_ROOT}/appearance_face.json`,
  appearanceHair:   `${DATA_ROOT}/appearance_hair.json`,
};

// ── Quality presets ──────────────────────────────────────────────
/* Presets integres — non supprimables par l'utilisateur. */
const QUALITY_PRESETS = {
  illustrious_anime:   ["masterpiece", "best quality", "highly detailed", "absurdres", "anime style", "RAW color", "flat lines"],
  illustrious_default: ["masterpiece", "best quality", "highly detailed", "absurdres"],
  NoobAI_default:      ["masterpiece", "best quality", "newest", "absurdres", "highres", "very_awa"],
  vireliax_anima:      ["masterpiece", "best quality", "score_9", "score_8", "score_7", "semirealistic",
                        "(anime style,2.5d, anime aesthetics, cel-shading, vibrant colors, flat lines, RAW color art:1.6)",
                        "bold brushstrokes", "newest", "highly detailed", "absurdres", "mature", "high contrast"],
  anima_default:       ["masterpiece", "best quality", "high quality", "very awa", "very aesthetic",
                        "absurdres", "score_9", "score_8", "score_7"],
  pony_default:        ["score_9", "score_8_up", "score_7_up", "score_6_up", "score_5_up", "score_4_up"],
  None:                [],
};

/* Libelles affiches dans le menu deroulant. */
const QUALITY_PRESET_LABELS = {
  illustrious_default: "Illustrious Default",
  illustrious_anime:   "Illustrious Anime",
  NoobAI_default:      "NoobAI Default",
  vireliax_anima:      "Vireliax Anima",
  anima_default:       "Anima Default",
  pony_default:        "Pony Default",
  None:                "None",
};

/* Resout un preset : integre d'abord, puis perso. */
function resolvePreset(id) {
  if (QUALITY_PRESETS[id]) return QUALITY_PRESETS[id];
  const c = state.ui.customPresets?.[id];
  return Array.isArray(c) ? c : [];
}

// ── Class → outfit category mapping ─────────────────────────────
const CLASS_OUTFIT_MAP = {
  fighter:     ["armor_realistic", "armor_realistic"],
  barbarian:   ["tribal_outfits", "tribal_outfits"],
  paladin:     ["armor_realistic", "armor_fantasy"],
  cleric:      ["ritual_outfits", "armor_fantasy"],
  ranger:      ["armor_realistic", "civilian_common"],
  rogue:       ["armor_realistic", "civilian_common"],
  monk:        ["ritual_outfits", "civilian_common"],
  bard:        ["civilian_elite", "cultural_outfits"],
  wizard:      ["ritual_outfits", "civilian_elite"],
  sorcerer:    ["ritual_outfits", "armor_fantasy"],
  warlock:     ["ritual_outfits", "gothic_outfits"],
  druid:       ["ritual_outfits", "tribal_outfits"],
  necromancer: ["ritual_outfits", "gothic_outfits"],
  bloodmage:   ["ritual_outfits", "gothic_outfits"],
  artificer:   ["armor_realistic", "steampunk_outfits"],
  alchemist:   ["steampunk_outfits", "civilian_common"],
  assassin:    ["armor_realistic", "civilian_common"],
  duelist:     ["civilian_elite", "armor_realistic"],
  knight:      ["armor_realistic", "armor_fantasy"],
  hexblade:    ["gothic_outfits", "ritual_outfits"],
  summoner:    ["ritual_outfits", "armor_fantasy"],
  shaman:      ["tribal_outfits", "ritual_outfits"],
  peasant:     ["civilian_common", "civilian_common"],
  villager:    ["civilian_common", "civilian_common"],
  cityfolk:    ["civilian_common", "civilian_elite"],
  merchant:    ["civilian_elite", "civilian_common"],
  noble:       ["civilian_elite", "civilian_elite"],
  servant:     ["civilian_common", "civilian_common"],
  innkeeper:   ["civilian_common", "civilian_common"],
  artisan:     ["civilian_common", "steampunk_outfits"],
  scholar:     ["civilian_elite", "ritual_outfits"],
  guard:       ["armor_realistic", "armor_realistic"],
};

// ── Class groups for HTML rendering ─────────────────────────────
const CLASS_GROUPS = {
  martial:  ["fighter", "barbarian", "ranger", "rogue", "monk", "assassin", "duelist", "knight"],
  arcane:   ["wizard", "sorcerer", "warlock", "necromancer", "bloodmage", "hexblade", "summoner"],
  divine:   ["paladin", "cleric", "druid", "shaman"],
  hybrid:   ["bard", "artificer", "alchemist"],
  civilian: ["peasant", "villager", "cityfolk", "merchant", "noble", "servant", "innkeeper", "artisan", "scholar", "guard"],
};

// ── DOM refs ─────────────────────────────────────────────────────
const dom = {};

function bindDom() {
  // Topbar
  dom.backToLauncherBtn  = id("backToLauncherBtn");
  dom.moduleBtn          = id("moduleBtn");
  dom.activeModuleLabel  = id("activeModuleLabel");
  dom.globalModuleMenu   = id("globalModuleMenu");
  dom.tabHistory         = id("tabHistory");
  // Step nav
  dom.wizardSteps  = document.querySelectorAll(".wizard-step");
  dom.stepPanels   = document.querySelectorAll(".workspace-step");
  dom.workspaceTitle = id("workspaceTitle");
  // Identity
  /* Pas d'axe d'alignement dans ce module : les elements n'existent pas
     et l'etat reste neutre. */
  /* Ce module utilise des boutons, pas des radios. */
  dom.genderButtons   = document.querySelectorAll('#genderGrid [data-gender]');
  // Appearance
  dom.appearanceModeRadios  = document.querySelectorAll('input[name="appearanceMode"]');
  dom.appearanceAutoPanel   = id("appearanceAutoPanel");
  dom.appearanceManualPanel = id("appearanceManualPanel");
  dom.overrideSkinColor  = id("overrideSkinColor");
  dom.overrideHairColor  = id("overrideHairColor");
  dom.overrideHairStyle  = id("overrideHairStyle");
  dom.overrideEyeColor   = id("overrideEyeColor");
  dom.overrideBuild         = id("overrideBuild");
  dom.overrideHeight        = id("overrideHeight");
  dom.overrideChestSize     = id("overrideChestSize");
  dom.overrideFacialHair    = id("overrideFacialHair");
  dom.overrideFaceShape       = id("overrideFaceShape");
  dom.overrideSkinTexture     = id("overrideSkinTexture");
  dom.overrideGlowEffect      = id("overrideGlowEffect");
  dom.overrideFantasyMarkings = id("overrideFantasyMarkings");
  dom.overrideFaceScar        = id("overrideFaceScar");
  dom.overrideBodyScar        = id("overrideBodyScar");
  dom.overrideTattooStyle     = id("overrideTattooStyle");
  dom.overrideTattooPlacement = id("overrideTattooPlacement");
  dom.chestSizeRow          = id("chestSizeRow");
  dom.facialHairRow         = id("facialHairRow");
  dom.appearancePreviewBox  = id("appearancePreviewBox");
  // Gear
  dom.gearModeRadios        = document.querySelectorAll('input[name="gearMode"]');
  dom.gearPresetPanel       = id("gearPresetPanel");
  dom.gearFashionPanel      = id("gearFashionPanel");
  dom.gearNonePanel         = id("gearNonePanel");
  dom.fashionSuggestivity      = id("fashionSuggestivity");
  dom.fashionSuggestivityValue = id("fashionSuggestivityValue");
  dom.presetCategorySelect    = id("presetCategorySelect");
  dom.presetSubcategorySelect = id("presetSubcategorySelect");
  dom.outfitPresetSelect      = id("outfitPresetSelect");
  /* Pas d'armes dans ce module. */
  dom.gearBreakdownBox      = id("gearBreakdownBox");
  // Scene
  dom.poseModeRadios    = document.querySelectorAll('input[name="poseMode"]');
  dom.backgroundModeRadios = document.querySelectorAll('input[name="backgroundMode"]');
  dom.backgroundStyleSelect = id("backgroundStyleSelect");
  dom.backgroundPickerGrid  = id("backgroundPickerGrid");
  dom.backgroundCount       = id("backgroundCount");
  dom.sceneDebugBox     = id("sceneDebugBox");
  dom.poseManualPanel   = id("poseManualPanel");
  dom.backgroundManualPanel = id("backgroundManualPanel");
  dom.poseRatingSfw     = id("poseRatingSfw");
  dom.poseRatingEcchi   = id("poseRatingEcchi");
  dom.poseRatingNsfw    = id("poseRatingNsfw");
  dom.poseRatingExtreme = id("poseRatingExtreme");
  // Prompt options
  dom.includeQualityTags    = id("includeQualityTags");
  dom.includeRaceTags       = id("includeRaceTags");
  dom.qualityPresetSelect   = id("qualityPresetSelect");
  dom.enableEmbed       = id("enableEmbed");
  dom.embedInput        = id("embedInput");
  dom.savedEmbedList    = id("savedEmbedList");
  dom.saveEmbedButton   = id("saveEmbedButton");
  dom.clearEmbedButton  = id("clearEmbedButton");
  dom.embedStatusBox    = id("embedStatusBox");
  // Summary
  dom.summaryRace      = id("summaryRace");
  dom.summaryGender    = id("summaryGender");
  dom.summaryGearMode  = id("summaryGearMode");
  dom.summaryScene     = id("summaryScene");
  dom.summaryQualityPreset = id("summaryQualityPreset");
  dom.summaryEmbeds    = id("summaryEmbeds");
  dom.summaryIncludeStyle      = id("summaryIncludeStyle");
  dom.summaryIncludeQuality    = id("summaryIncludeQuality");
  dom.summaryIncludePose       = id("summaryIncludePose");
  dom.summaryIncludeBackground = id("summaryIncludeBackground");
  dom.summaryIncludeRace       = id("summaryIncludeRace");
  dom.summaryNote     = id("summaryNote");
  // Output
  dom.promptOutput          = id("promptOutput");
  dom.promptOutputDisplay   = id("promptOutputDisplay");
  dom.primaryActionButton   = id("primaryActionButton");
  dom.generationStatus      = id("generationStatus");
  dom.randomBuildButton     = id("randomBuildButton");
  dom.darkBuildButton       = id("darkBuildButton");
  dom.rerollStepButton      = id("rerollStepButton");
  dom.regenerateButton      = id("regenerateButton");
  dom.copyButton            = id("copyButton");
  dom.saveCharacterButton   = id("saveCharacterButton");
  dom.sceneDetailToggle     = id("sceneDetailToggle");
  // Character database
  dom.chardbOverlay         = id("chardbOverlay");
  dom.chardbGrid            = id("chardbGrid");
  dom.chardbEmpty           = id("chardbEmpty");
  dom.chardbCount           = id("chardbCount");
  dom.chardbCloseButton     = id("chardbCloseButton");
  // Save dialog
  dom.saveDialogBackdrop    = id("saveDialogBackdrop");
  dom.saveCharName          = id("saveCharName");
  dom.saveImgInput          = id("saveImgInput");
  dom.saveImgPreview        = id("saveImgPreview");
  dom.saveImgClear          = id("saveImgClear");
  dom.saveDialogCancel      = id("saveDialogCancel");
  dom.saveDialogConfirm     = id("saveDialogConfirm");
  // Rename dialog
  dom.renameDialogBackdrop  = id("renameDialogBackdrop");
  dom.renameCharInput       = id("renameCharInput");
  dom.renameDialogCancel    = id("renameDialogCancel");
  dom.renameDialogConfirm   = id("renameDialogConfirm");
}

function id(n) { return document.getElementById(n); }

// ── Bootstrap ────────────────────────────────────────────────────
window.addEventListener("DOMContentLoaded", async () => {
  bindDom();
  loadEmbedsFromStorage();
  loadCharactersFromStorage();
  populateSavedEmbedsSelect();
  wireEvents();
  await loadAllData();
  state.ui.customSpecies = loadCustomSpecies();
  state.ui.hiddenSpecies = loadHidden();
  buildSpeciesCategorySelect();
  buildSpeciesGrid();
  updateSpeciesCount();
  buildChimeraSlots();
  wireChimera();
  wireAnthroTrack();
  wireSaveSpecies();
  wireEditSpecies();
  wireEyeDetails();
  wireGenderButtons();
  syncGenderButtons(state.ui.gender);
  populateManualOverrideSelects();
  updateGenderConditionalFields();
  syncToggleCards();
  buildPoseLockSelects();
  wirePoseLockSelects();
  wireAgeBracket();
  loadCustomPresets();
  loadQualityPreset();
  rebuildPresetSelect();
  syncPresetSelects();
  wireDeckPreset();
  renderCustomPresetList();
  wireQualityManager();
  wireCardTabs();
  wireEmbedEnabled();
  loadEmbedEnabled();
  updateFooterButtons("species"); // init footer state for step 01
  loadAudioPreference();
  updateAudioButton();
  document.getElementById("moduleAudioBtn")
    ?.addEventListener("click", toggleModuleAudio);
  // Defer audio init to first user interaction (browser autoplay policy)
  document.addEventListener("click",      enableAudio, { once: true });
  document.addEventListener("keydown",    enableAudio, { once: true });
  document.addEventListener("touchstart", enableAudio, { once: true });
  setStatus("READY");
});

// ── Data loading ─────────────────────────────────────────────────
async function loadAllData() {
  setStatus("LOADING DATA…");
  const keys = Object.keys(DATA_PATHS);
  const results = await Promise.allSettled(
    keys.map(k => fetch(DATA_PATHS[k]).then(r => { if (!r.ok) throw new Error(r.statusText); return r.json(); }))
  );
  results.forEach((res, i) => {
    const key = keys[i];
    if (res.status === "fulfilled") {
      const d = res.value;
      if (key === "species")          state.data.species = d.species || [];
      else if (key === "traits")      state.data.traits = d || {};
      else if (key === "fashionPieces")   state.data.fashionPieces = d.fashion_pieces || {};
      else if (key === "fashionRules")    state.data.fashionRules = d.fashion_rules || null;
      else if (key === "outfitPresets")   state.data.outfitPresets = d.outfit_presets || {};
      else if (key === "actions")           state.data.actions = d.families || {};
      else if (key === "scenes") {
        state.data.scenes = d.families || {};
        state.data.anchorGroups = d.vocabulary?.anchor_groups || {};
      }
      else if (key === "backgrounds")     state.data.backgrounds = d.backgrounds || {};
      else if (key === "bgAffords")       state.data.bgAffords = d.affordances || {};
      else if (key === "appearanceSurface") state.data.appearanceSurface = d.appearance_surface || null;
      else if (key === "appearanceBody")  state.data.appearanceBody = d.appearance_body || null;
      else if (key === "appearanceFace")  state.data.appearanceFace = d.appearance_face || null;
      else if (key === "appearanceHair")  state.data.appearanceHair = d.appearance_hair || null;

      // Debug: log loaded appearance pools so we can verify in console
      if (["appearanceHair","appearanceFace","appearanceBody"].includes(key)) {
        console.log(`[MonsterGirl] ${key} loaded:`, state.data[key] ? "OK" : "NULL");
      }
    } else {
      console.warn(`[MonsterGirl] Failed to load ${key}:`, res.reason);
    }
  });
  setStatus("DATA LOADED");
}

// ── Species catalogue ────────────────────────────────────────────
/* Deux vues a l'etape 01 : le choix du mode, puis le catalogue.
   Passer par une seule etape evite de dupliquer age et genre. */
function showSpeciesView(which) {
  const choice = id("mgChoiceView"), db = id("mgDbView");
  if (!choice || !db) return;
  choice.classList.toggle("hidden", which === "db");
  db.classList.toggle("hidden", which !== "db");
}

/* Portrait d'espece, choisi par l'utilisateur et garde entre les sessions. */
/* Especes creees par l'utilisateur, conservees entre les sessions et
   fusionnees au catalogue MGE. */
const CUSTOM_SPECIES_KEY = "mg_customSpecies";
function loadCustomSpecies() {
  try { return JSON.parse(localStorage.getItem(CUSTOM_SPECIES_KEY) || "[]"); }
  catch (_) { return []; }
}
function saveCustomSpecies(list) {
  try { localStorage.setItem(CUSTOM_SPECIES_KEY, JSON.stringify(list)); return true; }
  catch (_) { setStatus("SPECIES NOT SAVED — STORAGE FULL", true); return false; }
}
/* Le catalogue complet : MGE plus les creations. */
function allSpecies() {
  const hidden = state.ui.hiddenSpecies || [];
  return (state.data.species || [])
    .concat(state.ui.customSpecies || [])
    .filter(s => !hidden.includes(s.id));
}

const SPECIES_ART_KEY = "mg_speciesArt";
function loadSpeciesArt() {
  try { return JSON.parse(localStorage.getItem(SPECIES_ART_KEY) || "{}"); }
  catch (_) { return {}; }
}
function saveSpeciesArt(map) {
  try { localStorage.setItem(SPECIES_ART_KEY, JSON.stringify(map)); }
  catch (_) { setStatus("ART NOT SAVED — STORAGE FULL", true); }
}

function buildSpeciesGrid() {
  const el = id("speciesGrid");
  if (!el) return;
  const art = loadSpeciesArt();
  const all = allSpecies();
  const q   = (state.ui.speciesSearch || "").trim().toLowerCase();
  const cat = state.ui.speciesCategory || "";

  const list = all.filter(sp => {
    if (cat && sp.category !== cat) return false;
    if (!q) return true;
    return sp.label.toLowerCase().includes(q)
        || (sp.tags || []).some(t => t.toLowerCase().includes(q));
  });

  el.innerHTML = "";
  if (!list.length) {
    el.innerHTML = '<div class="mini-status">No species match.</div>';
    return;
  }
  list.forEach(sp => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "mg-card" + (sp.mge_tag_real ? " is-native" : "")
                   + (sp.id === state.ui.selectedSpeciesId ? " active" : "");
    card.dataset.speciesId = sp.id;

    const thumb = document.createElement("div");
    thumb.className = "mg-card-thumb";
    if (art[sp.id]) {
      const img = document.createElement("img");
      img.src = art[sp.id];
      img.alt = sp.label;
      thumb.appendChild(img);
    } else {
      thumb.textContent = "?";
      thumb.classList.add("is-empty");
    }

    const name = document.createElement("span");
    name.className = "mg-card-name";
    name.textContent = sp.label;

    card.appendChild(thumb);
    card.appendChild(name);
    card.addEventListener("click", () => selectSpecies(sp.id));
    // Clic droit : changer le portrait.
    card.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      openSpeciesArtDialog(sp.id);
    });
    // Survol : les attributs, sans quitter la grille.
    card.addEventListener("mouseenter", (e) => showSpeciesTip(sp, e));
    card.addEventListener("mousemove", (e) => moveSpeciesTip(e));
    card.addEventListener("mouseleave", hideSpeciesTip);
    el.appendChild(card);
  });
}

/* Infobulle : ce que l'espece apportera au prompt. */
function showSpeciesTip(sp, e) {
  const tip = id("speciesTip");
  if (!tip) return;
  const traits = Object.entries(sp.traits || {})
    .filter(([k]) => k !== "other")
    .map(([k, v]) => `<b>${k}</b> ${v.join(", ")}`)
    .join("<br>");
  tip.innerHTML = `<div class="mg-tip-title">${sp.label}</div>`
    + (sp.mge_tag_real ? '<div class="mg-tip-native">native Danbooru tag</div>' : '')
    + (traits || '<i>no distinctive traits</i>');
  tip.classList.add("visible");
  moveSpeciesTip(e);
}
function moveSpeciesTip(e) {
  const tip = id("speciesTip");
  if (!tip) return;
  const pad = 14;
  let x = e.clientX + pad, y = e.clientY + pad;
  const r = tip.getBoundingClientRect();
  if (x + r.width  > window.innerWidth)  x = e.clientX - r.width  - pad;
  if (y + r.height > window.innerHeight) y = e.clientY - r.height - pad;
  tip.style.left = x + "px";
  tip.style.top  = y + "px";
}
function hideSpeciesTip() {
  id("speciesTip")?.classList.remove("visible");
}

/* Changement de portrait : l'image est redimensionnee avant stockage,
   comme pour la Character Database. */
/* Clic droit : modifier la carte. Le nom des especes officielles n'est
   pas modifiable et elles ne peuvent pas etre supprimees — seulement
   masquees, pour que la liste reste personnalisable sans perte. */
let _editingSpeciesId = null;

function openSpeciesArtDialog(spId) {
  const sp = findSpecies(spId);
  if (!sp) return;
  _editingSpeciesId = spId;
  _pendingSpeciesArt = null;

  const isCustom = Boolean(sp.custom);
  const nameEl = id("editSpeciesName");
  if (nameEl) {
    nameEl.value = sp.label;
    nameEl.disabled = !isCustom;
    nameEl.title = isCustom ? "" : "Official species cannot be renamed";
  }
  const del = id("editSpeciesDelete");
  if (del) del.textContent = isCustom ? "DELETE" : "HIDE FROM LIST";

  const art = loadSpeciesArt();
  const th = id("editSpeciesThumb");
  if (th) {
    th.innerHTML = art[spId]
      ? `<img src="${art[spId]}" alt="" />`
      : '<span class="savedialog-img-placeholder">No image</span>';
  }
  const box = id("editSpeciesTags");
  if (box) box.textContent = (sp.tags || []).join(", ") || "No tags.";
  id("editSpeciesBackdrop")?.classList.remove("hidden");
}

function confirmEditSpecies() {
  const spId = _editingSpeciesId;
  if (!spId) return;
  const sp = findSpecies(spId);

  if (sp?.custom) {
    const nm = (id("editSpeciesName")?.value || "").trim();
    if (nm) {
      const list = loadCustomSpecies();
      const t = list.find(x => x.id === spId);
      if (t) { t.label = nm; saveCustomSpecies(list); state.ui.customSpecies = list; }
    }
  }
  if (_pendingSpeciesArt) {
    const art = loadSpeciesArt();
    art[spId] = _pendingSpeciesArt;
    saveSpeciesArt(art);
  }
  id("editSpeciesBackdrop")?.classList.add("hidden");
  buildSpeciesGrid();
  setStatus("SPECIES CARD UPDATED");
}

/* Especes masquees : les officielles ne sont jamais perdues, on peut les
   faire revenir en vidant la liste. */
const HIDDEN_KEY = "mg_hiddenSpecies";
function loadHidden() {
  try { return JSON.parse(localStorage.getItem(HIDDEN_KEY) || "[]"); }
  catch (_) { return []; }
}
function saveHidden(l) {
  try { localStorage.setItem(HIDDEN_KEY, JSON.stringify(l)); } catch (_) {}
}

function deleteEditedSpecies() {
  const spId = _editingSpeciesId;
  if (!spId) return;
  const sp = findSpecies(spId);

  if (sp?.custom) {
    const list = loadCustomSpecies().filter(x => x.id !== spId);
    saveCustomSpecies(list);
    state.ui.customSpecies = list;
    setStatus("SPECIES DELETED");
  } else {
    const h = loadHidden();
    if (!h.includes(spId)) h.push(spId);
    saveHidden(h);
    state.ui.hiddenSpecies = h;
    setStatus("SPECIES HIDDEN");
  }
  const art = loadSpeciesArt();
  delete art[spId];
  saveSpeciesArt(art);

  if (state.ui.selectedSpeciesId === spId) state.ui.selectedSpeciesId = "";
  id("editSpeciesBackdrop")?.classList.add("hidden");
  buildSpeciesGrid();
  updateSpeciesCount();
}

function wireEditSpecies() {
  id("editSpeciesCancel")?.addEventListener("click",
    () => id("editSpeciesBackdrop")?.classList.add("hidden"));
  id("editSpeciesConfirm")?.addEventListener("click", confirmEditSpecies);
  id("editSpeciesDelete")?.addEventListener("click", deleteEditedSpecies);
  id("editSpeciesImgInput")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    downscaleImage(file, 320, 0.82).then(url => {
      _pendingSpeciesArt = url;
      const th = id("editSpeciesThumb");
      if (th) th.innerHTML = `<img src="${url}" alt="" />`;
    }).catch(() => setStatus("IMAGE UNREADABLE", true));
  });
  id("restoreHidden")?.addEventListener("click", () => {
    saveHidden([]);
    state.ui.hiddenSpecies = [];
    buildSpeciesGrid();
    updateSpeciesCount();
    setStatus("HIDDEN SPECIES RESTORED");
  });
}

function updateSpeciesCount() {
  const el = id("speciesCount");
  if (el) el.textContent = `${allSpecies().length} currently logged`;
}

function buildSpeciesCategorySelect() {
  const sel = id("speciesCategory");
  if (!sel) return;
  const cats = [...new Set(allSpecies().map(s => s.category))].sort();
  sel.innerHTML = '<option value="">— All —</option>';
  cats.forEach(c => {
    const o = document.createElement("option");
    o.value = c;
    o.textContent = c.charAt(0).toUpperCase() + c.slice(1);
    sel.appendChild(o);
  });
}

/* Choisir une espece prerempli l'etape 02 puis y conduit. */
function selectSpecies(spId) {
  state.ui.selectedSpeciesId = spId;
  state.ui.speciesMode = "list";
  prefillTraitsFromSpecies(spId);
  updateGenderConditionalFields();
  refreshAppearancePreview();
  const sp = findSpecies(spId);
  setStatus(`SPECIES: ${(sp?.label || spId).toUpperCase()}`);
  goToStep("appearance");
}

/* Reporte les traits de l'espece dans les slots, que l'utilisateur
   pourra ensuite modifier librement. */
function prefillTraitsFromSpecies(spId) {
  const sp = findSpecies(spId);
  if (!sp) return;
  const tr = sp.traits || {};
  const first = (k) => (tr[k] && tr[k].length ? tr[k][0] : "");
  /* Les traits de l'espece peuvent contenir une couleur ("orange tail") :
     on la laisse telle quelle, le selecteur de couleur reste neutre. */
  state.ui.chimera = {
    ...state.ui.chimera,
    base:       first("type"),
    ears:       first("ears"),
    horns:      first("horns"),
    tail:       first("tail"),
    wings:      first("wings"),
    arms:       (tr.limbs || [])[0] || "",
    legs:       (tr.limbs || [])[1] || "",
    surface:    first("skin"),
    eye_shape:  first("eyes"),
    eye_pupils: "",
    eye_details: [],
    color:      "",
  };
  buildChimeraSlots();
}

// ── Chimera slots ────────────────────────────────────────────────
/* Chaque slot est alimente par ce que les 232 especes ont deja valide :
   pas de vocabulaire invente, tout a ete verifie contre Danbooru. */
/* Les listes viennent de traits.json : vocabulaire dedie, sans couleur,
   avec arms et legs distincts. Les especes servent de repli si le fichier
   manque. */
function chimeraPool(slot) {
  const T = state.data.traits || {};
  if (Array.isArray(T[slot]) && T[slot].length) return T[slot];
  const out = new Set();
  allSpecies().forEach(sp => (sp.traits?.[slot] || []).forEach(t => out.add(t)));
  return [...out].sort();
}

const CHIMERA_SLOTS = {
  base: "base", ears: "ears", horns: "horns", tail: "tail", wings: "wings",
  arms: "arms", legs: "legs", surface: "surface",
  eye_shape: "eye_shape", eye_pupils: "eye_pupils",
};


function buildChimeraSlots() {
  Object.entries(CHIMERA_SLOTS).forEach(([slot, traitKey]) => {
    const sel = document.querySelector(`[data-mg-slot="${slot}"]`);
    if (!sel) return;
    const pool = chimeraPool(traitKey);
    sel.innerHTML = '<option value="">— None —</option>';
    pool.forEach(t => {
      const o = document.createElement("option");
      o.value = t; o.textContent = t;
      sel.appendChild(o);
    });
    sel.value = state.ui.chimera[slot] || "";
  });

  // Couleur unique appliquee aux appendices
  const col = id("traitColor");
  if (col) {
    const colors = (state.data.traits || {}).colors || [];
    col.innerHTML = '<option value="">— Natural —</option>';
    colors.forEach(c => {
      const o = document.createElement("option");
      o.value = c; o.textContent = c;
      col.appendChild(o);
    });
    col.value = state.ui.chimera.color || "";
  }

  buildEyeDetails();
}

const ANTHRO_ORDER = ["kemonomimi","monster","anthro","aberration","eldritch"];
const ANTHRO_LABEL = {
  kemonomimi: "Kemonomimi", monster: "Monster girl", anthro: "Anthro",
  aberration: "Aberration", eldritch: "Eldritch horror",
};

function setAnthro(level) {
  state.ui.chimera.anthro = level;
  const i = Math.max(0, ANTHRO_ORDER.indexOf(level));
  const sl = id("anthroSlider");
  if (sl) sl.value = String(i + 1);
  const nm = id("anthroName");
  if (nm) nm.textContent = ANTHRO_LABEL[level] || level;
  // Le palier atteint est souligne dans l'echelle.
  document.querySelectorAll(".mg-anthro-scale span").forEach((el, j) => {
    el.classList.toggle("is-active", j === i);
  });
}

function wireAnthroTrack() {
  id("anthroSlider")?.addEventListener("input", (e) => {
    const i = Math.min(ANTHRO_ORDER.length - 1, Math.max(0, +e.target.value - 1));
    setAnthro(ANTHRO_ORDER[i]);
    refreshAppearancePreview();
  });
  setAnthro(state.ui.chimera.anthro || "monster");
}

/* ── Enregistrer les traits courants comme nouvelle espece ─────────── */
let _pendingSpeciesArt = null;

function openSaveSpeciesDialog() {
  const r = currentRace();
  if (!r) { setStatus("NOTHING TO SAVE", true); return; }

  const cat = id("newSpeciesCat");
  if (cat) {
    const cats = [...new Set(allSpecies().map(s => s.category))].sort();
    cat.innerHTML = "";
    cats.forEach(c => {
      const o = document.createElement("option");
      o.value = c; o.textContent = c.charAt(0).toUpperCase() + c.slice(1);
      cat.appendChild(o);
    });
    cat.value = "chimera" in cats ? "chimera" : (cats[0] || "");
  }
  const m = r.sd_morphology || {};
  const tags = [...new Set((m.emphasis_tags || []).concat(
    m.head_tags || [], m.body_tags || [], m.limb_tags || [],
    m.appendage_tags || [], m.eye_tags || []))];
  const box = id("newSpeciesTags");
  if (box) box.textContent = tags.length ? tags.join(", ") : "No traits selected.";

  _pendingSpeciesArt = null;
  const th = id("newSpeciesThumb");
  if (th) th.innerHTML = '<span class="savedialog-img-placeholder">No image</span>';
  const nameEl = id("newSpeciesName");
  if (nameEl) nameEl.value = "";
  id("speciesDialogBackdrop")?.classList.remove("hidden");
  nameEl?.focus();
}

function confirmSaveSpecies() {
  const name = (id("newSpeciesName")?.value || "").trim();
  if (!name) { setStatus("NAME REQUIRED", true); return; }

  const r = currentRace();
  const m = r?.sd_morphology || {};
  const c = state.ui.chimera || {};
  const one = (v) => (v && v !== "__none__" ? [v] : []);

  const sp = {
    id: "custom_" + Date.now().toString(36),
    label: name,
    mge_tag: null,
    mge_tag_real: false,
    category: id("newSpeciesCat")?.value || "chimera",
    custom: true,
    tags: [...new Set((m.emphasis_tags || []).concat(
      m.head_tags || [], m.body_tags || [], m.limb_tags || [],
      m.appendage_tags || [], m.eye_tags || []))],
    traits: {
      type: one(c.base), ears: one(c.ears), horns: one(c.horns),
      tail: one(c.tail), wings: one(c.wings),
      limbs: one(c.arms).concat(one(c.legs)),
      skin: one(c.surface), eyes: one(c.eyes),
    },
    anthro: c.anthro || "monster",
    note: "",
  };
  Object.keys(sp.traits).forEach(k => { if (!sp.traits[k].length) delete sp.traits[k]; });

  const list = loadCustomSpecies();
  list.push(sp);
  if (!saveCustomSpecies(list)) return;
  state.ui.customSpecies = list;

  if (_pendingSpeciesArt) {
    const art = loadSpeciesArt();
    art[sp.id] = _pendingSpeciesArt;
    saveSpeciesArt(art);
  }
  id("speciesDialogBackdrop")?.classList.add("hidden");
  buildSpeciesCategorySelect();
  buildSpeciesGrid();
  updateSpeciesCount();
  setStatus(`SPECIES SAVED: ${name.toUpperCase()}`);
}

function wireSaveSpecies() {
  id("saveSpecies")?.addEventListener("click", openSaveSpeciesDialog);
  id("newSpeciesCancel")?.addEventListener("click",
    () => id("speciesDialogBackdrop")?.classList.add("hidden"));
  id("newSpeciesConfirm")?.addEventListener("click", confirmSaveSpecies);
  id("newSpeciesImgClear")?.addEventListener("click", () => {
    _pendingSpeciesArt = null;
    const th = id("newSpeciesThumb");
    if (th) th.innerHTML = '<span class="savedialog-img-placeholder">No image</span>';
  });
  id("newSpeciesImgInput")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    downscaleImage(file, 320, 0.82).then(url => {
      _pendingSpeciesArt = url;
      const th = id("newSpeciesThumb");
      if (th) th.innerHTML = `<img src="${url}" alt="" />`;
    }).catch(() => setStatus("IMAGE UNREADABLE", true));
  });
}

/* ── Choix multiple des details d'yeux ────────────────────────────
   Le multi-select natif exige un ctrl-clic que personne ne devine, et
   son style ne suit pas le theme. On le remplace par un champ deroulant
   dont les options sont de simples bascules. */
function buildEyeDetails() {
  const grid = id("eyeDetailsGrid");
  if (!grid) return;
  const pool = chimeraPool("eye_details");
  const sel  = state.ui.chimera.eye_details || [];
  grid.innerHTML = "";
  pool.forEach(t => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "mg-multi-opt" + (sel.includes(t) ? " is-on" : "");
    b.dataset.value = t;
    b.textContent = t;
    b.addEventListener("click", () => toggleEyeDetail(t));
    grid.appendChild(b);
  });
  refreshEyeDetailsLabel();
}

function toggleEyeDetail(tag) {
  const cur = state.ui.chimera.eye_details || [];
  state.ui.chimera.eye_details = cur.includes(tag)
    ? cur.filter(t => t !== tag)
    : cur.concat(tag);
  state.ui.speciesMode = "chimera";
  document.querySelectorAll("#eyeDetailsGrid .mg-multi-opt").forEach(b => {
    b.classList.toggle("is-on", state.ui.chimera.eye_details.includes(b.dataset.value));
  });
  refreshEyeDetailsLabel();
  refreshAppearancePreview();
}

function refreshEyeDetailsLabel() {
  const sel = state.ui.chimera.eye_details || [];
  const val = id("eyeDetailsValue");
  if (val) {
    val.textContent = sel.length ? sel.join(", ") : "— None —";
    val.classList.toggle("is-empty", !sel.length);
    val.title = sel.join(", ");
  }
  const cnt = id("eyeDetailsCount");
  if (cnt) cnt.textContent = `${sel.length} selected`;
}

function wireEyeDetails() {
  const wrap = id("eyeDetailsWrap");
  id("eyeDetailsField")?.addEventListener("click", (e) => {
    e.stopPropagation();
    wrap?.classList.toggle("is-open");
  });
  id("eyeDetailsPanel")?.addEventListener("click", (e) => e.stopPropagation());
  id("eyeDetailsClear")?.addEventListener("click", () => {
    state.ui.chimera.eye_details = [];
    buildEyeDetails();
    refreshAppearancePreview();
  });
  // Un clic ailleurs referme le panneau.
  document.addEventListener("click", () => wrap?.classList.remove("is-open"));
}

function wireChimera() {
  document.querySelectorAll("[data-mg-slot]").forEach(sel => {
    sel.addEventListener("change", () => {
      state.ui.chimera[sel.dataset.mgSlot] = sel.value;
      // Modifier un trait detache le sujet du catalogue : c'est desormais
      // une composition libre.
      state.ui.speciesMode = "chimera";
      refreshAppearancePreview();
    });
  });

  id("traitColor")?.addEventListener("change", (e) => {
    state.ui.chimera.color = e.target.value;
    state.ui.speciesMode = "chimera";
    refreshAppearancePreview();
  });
  id("chimeraRandomize")?.addEventListener("click", () => {
    Object.entries(CHIMERA_SLOTS).forEach(([slot, traitKey]) => {
      const pool = chimeraPool(traitKey);
      // Un slot sur trois reste vide : une chimere entierement remplie
      // devient illisible.
      state.ui.chimera[slot] = (pool.length && Math.random() < 0.66) ? pickRandom(pool) : "";
    });
    state.ui.speciesMode = "chimera";
    buildChimeraSlots();
    refreshAppearancePreview();
    setStatus("TRAITS ROLLED");
  });
  id("chimeraClear")?.addEventListener("click", () => {
    Object.keys(CHIMERA_SLOTS).forEach(k => { state.ui.chimera[k] = ""; });
    state.ui.speciesMode = "chimera";
    buildChimeraSlots();
    setStatus("TRAITS CLEARED");
  });

  // Recherche et filtre du catalogue
  id("speciesSearch")?.addEventListener("input", (e) => {
    state.ui.speciesSearch = e.target.value;
    buildSpeciesGrid();
  });
  id("speciesCategory")?.addEventListener("change", (e) => {
    state.ui.speciesCategory = e.target.value;
    buildSpeciesGrid();
  });

  // Navigation entre les deux vues de l'etape 01
  id("openSpeciesDb")?.addEventListener("click", () => {
    showSpeciesView("db");
    buildSpeciesGrid();
  });
  id("speciesBack")?.addEventListener("click", () => {
    hideSpeciesTip();
    showSpeciesView("choice");
  });
  id("openChimera")?.addEventListener("click", () => {
    state.ui.selectedSpeciesId = "";
    state.ui.speciesMode = "chimera";
    /* En composition libre, le mode manuel est le seul qui ait du sens :
       l'utilisateur vient precisement tout choisir. */
    state.ui.appearanceMode = "manual";
    document.querySelectorAll('input[name="appearanceMode"]').forEach(r => {
      r.checked = r.value === "manual";
    });
    dom.appearanceManualPanel?.classList.add("active");
    dom.appearanceAutoPanel?.classList.remove("active");
    goToStep("appearance");
    setStatus("CHIMERA MODE");
  });

  // Le second jeu de boutons de genre, dans la vue catalogue
  document.querySelectorAll('#genderGridDb [data-gender]').forEach(b => {
    b.addEventListener("click", () => {
      state.ui.gender = b.dataset.gender;
      syncGenderButtons(state.ui.gender);
      updateGenderConditionalFields();
    });
  });
  id("ageBracketDb")?.addEventListener("change", (e) => {
    state.ui.ageBracket = e.target.value;
    const main = id("ageBracket");
    if (main) main.value = e.target.value;
  });
}

/* Pas d'archetypes : ce module n'a pas de classes. */

// ── Populate manual override selects ─────────────────────────────
function populateManualOverrideSelects() {
  const face = state.data.appearanceFace;
  const hair = state.data.appearanceHair;
  const body = state.data.appearanceBody;
  const surf = state.data.appearanceSurface;

  const addOptions = (sel, items, humanLabel = true) => {
    if (!sel) return;
    items.forEach(v => {
      const opt = document.createElement("option");
      opt.value = v;
      opt.textContent = humanLabel ? humanize(v) : v;
      sel.appendChild(opt);
    });
  };

  // Skin colors
  if (surf?.skin?.skin_colors_humanlike) {
    addOptions(dom.overrideSkinColor, [
      ...(surf.skin.skin_colors_humanlike || []),
      ...(surf.skin.skin_colors_fantasy || []),
    ]);
  }

  // Hair colors
  // Note: state.data.appearanceHair = d.appearance_hair (already the sub-object)
  // Accessing hair.appearance_hair would be one level too deep — use hair directly.
  if (hair?.hair_colors_natural) {
    addOptions(dom.overrideHairColor, [
      ...(hair.hair_colors_natural || []),
      ...(hair.hair_colors_fantasy || []),
    ]);
  }

  // Hair styles
  if (hair?.hair_styles_short) {
    addOptions(dom.overrideHairStyle, [
      ...(hair.hair_styles_short  || []),
      ...(hair.hair_styles_medium || []),
      ...(hair.hair_styles_long   || []),
      ...(hair.hair_styles_updos  || []),
      ...(hair.hair_styles_tails  || []),
      ...(hair.hair_styles_braids || []),
    ]);
  }

  // Eye colors
  // state.data.appearanceFace = d.appearance_face (already the sub-object)
  if (face?.eye_colors) {
    addOptions(dom.overrideEyeColor, face.eye_colors);
  }

  // Build
  // state.data.appearanceBody = d.appearance_body (already the sub-object)
  if (body?.build) {
    addOptions(dom.overrideBuild, body.build);
  }

  // Height
  if (body?.height) {
    addOptions(dom.overrideHeight, body.height);
  }

  // Chest size (female / androgynous only — visibility handled by JS)
  if (body?.chest_sizes) {
    addOptions(dom.overrideChestSize, body.chest_sizes);
  }

  // Facial hair (male / dwarf — visibility handled by JS)
  if (hair?.facial_hair_styles) {
    addOptions(dom.overrideFacialHair, hair.facial_hair_styles);
  }

  // Face shape — filter out multi-word SD strings, keep only short human-readable entries
  if (face?.face_shapes) {
    const humanFaceShapes = face.face_shapes.filter(
      s => !s.includes(",") && s.split(" ").length <= 3
    );
    addOptions(dom.overrideFaceShape, humanFaceShapes);

  // Surface detail dropdowns from appearance_surface.json
  const surf = state.data.appearanceSurface;
  if (surf) {
    addOptions(dom.overrideSkinTexture,     surf.skin?.skin_textures || []);
    addOptions(dom.overrideGlowEffect,      surf.special_surface_details?.glow_effects || []);
    addOptions(dom.overrideFantasyMarkings, surf.fantasy_markings?.fantasy_markings || []);
    addOptions(dom.overrideFaceScar,        surf.scars?.face_scars || []);
    addOptions(dom.overrideBodyScar,        surf.scars?.body_scars || []);
    addOptions(dom.overrideTattooStyle,     surf.tattoos?.tattoo_styles || []);
    addOptions(dom.overrideTattooPlacement, surf.tattoos?.tattoo_placement || []);
  }
  }
}

// ── Gender-conditional visibility ─────────────────────────────────
function updateGenderConditionalFields() {
  const g = state.ui.gender;
  const raceId = state.ui.selectedSpeciesId;
  // Chest size: female or androgynous
  const showChest = g === "female" || g === "androgynous";
  // Facial hair: male, OR any gender for dwarves (fantasy convention)
  const showFacialHair = g === "male" || raceId === "dwarf";
  if (dom.chestSizeRow)  dom.chestSizeRow.style.display  = showChest      ? "" : "none";
  if (dom.facialHairRow) dom.facialHairRow.style.display = showFacialHair ? "" : "none";
}

// ── Appearance preview ────────────────────────────────────────────
function refreshAppearancePreview() {
  if (!hasSubject()) {
    dom.appearancePreviewBox.innerHTML = '<div class="af-preview-empty">Confirm to preview the generated appearance.</div>';
    return;
  }
  // Reuse existing generated appearance if available (navigating back shouldn't re-roll).
  // Only generate fresh if nothing exists yet.
  let app = state.ui.generatedAppearance;
  if (!app) {
    app = generateAppearance(true);
    if (!app) return;
    state.ui.generatedAppearance = app;
  } else {
    // Still re-apply manual overrides in case the user changed a field
    // but don't touch auto-generated fields
    if (state.ui.appearanceMode === "manual") {
      app = generateAppearance(true);
      state.ui.generatedAppearance = app;
    }
  }
  renderAppearancePreview(app);
}

function renderAppearancePreview(app) {
  const box = dom.appearancePreviewBox;
  if (!box) return;

  const rows = [
    ["Species", humanize(app.raceLabel)],
    ["Build",   `${humanize(app.body.height)}, ${humanize(app.body.build)}`],
  ];

  /* Les traits non-humains resument ce qui distingue le sujet : c'est
     l'information la plus utile de cet apercu dans ce module. */
  const c = state.ui.chimera || {};
  const attrs = [];
  [["base","Type"],["ears","Ears"],["horns","Horns"],["tail","Tail"],
   ["wings","Wings"],["arms","Arms"],["legs","Legs"],["surface","Surface"],
   ["eye_shape","Eyes"],["eye_pupils","Pupils"]].forEach(([k, lab]) => {
    if (c[k] && c[k] !== "__none__") attrs.push(`${lab}: ${c[k]}`);
  });
  if (c.color) attrs.push(`Colour: ${c.color}`);
  if ((c.eye_details || []).length) attrs.push(`Eye details: ${c.eye_details.join(", ")}`);
  if (attrs.length) {
    rows.push(["Monster attributes", attrs.join(" · ")]);
  }
  if (c.anthro) {
    rows.push(["Anthro lvl", ANTHRO_LABEL[c.anthro] || c.anthro]);
  }

  // Skin color — always shown for all races
  if (app.skin.color && app.skin.color !== "none") {
    rows.push(["Skin", humanize(app.skin.color)]);
  }

  // Non-human morphology extras
  if (app.morphology?.isNonHuman) {
    rows.push(["Anatomy", "NON-HUMAN OVERRIDE"]);
    if (app.morphology.head_tags?.length) {
      rows.push(["Head", app.morphology.head_tags.slice(0, 2).map(humanize).join(", ")]);
    }
    if (app.morphology.body_tags?.length) {
      rows.push(["Body", app.morphology.body_tags.slice(0, 2).map(t => t.replace(/\(|\)/g, "")).join(", ")]);
    }
  } else {
    rows.push(["Face", humanize(app.face.shape)]);
    rows.push(["Ears", humanize(app.face.earType)]);
  }

  rows.push(["Eyes",  `${humanize(app.face.eyeShape)} · ${humanize(app.face.eyeColor)}`]);
  rows.push(["Hair",  app.morphology?.hair_override
    ? app.morphology.hair_override.split(",")[0].trim()
    : `${humanize(app.hair.style)} · ${humanize(app.hair.color)}`
  ]);

  if (app.specialTraits.horns)     rows.push(["Horns", humanize(app.specialTraits.horns)]);
  if (app.specialTraits.tail)      rows.push(["Tail",  humanize(app.specialTraits.tail)]);
  if (app.specialTraits.wings)     rows.push(["Wings", humanize(app.specialTraits.wings)]);
  if (app.specialTraits.appendages) rows.push(["Form", humanize(app.specialTraits.appendages)]);

  // Surface details
  if (app.surface) {
    const s = app.surface;
    if (s.glowEffect)      rows.push(["Glow",     humanize(s.glowEffect)]);
    if (s.fantasyMarkings) rows.push(["Markings", humanize(s.fantasyMarkings)]);
    if (s.faceScar)        rows.push(["Face Scar", humanize(s.faceScar)]);
    if (s.bodyScar)        rows.push(["Body Scar", humanize(s.bodyScar)]);
    if (s.tattooStyle)     rows.push(["Tattoo",   humanize(s.tattooStyle) + (s.tattooPlacement ? " · " + humanize(s.tattooPlacement) : "")]);
  }

  box.innerHTML = rows.map(([k, v]) =>
    `<div class="af-preview-row">
      <span class="af-preview-label">${k}</span>
      <span class="af-preview-val">${escapeHtml(v)}</span>
    </div>`
  ).join("");
}

// ── Core generation functions ─────────────────────────────────────

/*
  generateAppearance — v2
  Now reads race.sd_morphology to handle non-human races properly:
  - face_override: skips standard face pool, uses head_tags instead
  - hair_override: replaces hair style selection entirely
  - suppress_pools: list of pool names to skip (lip_shapes, nose_shapes, etc.)
  All morphology data is stored in app.morphology for buildPrompt() to use.
*/
/* Categories qui portent naturellement des marques de combat ou de mort. */
const SCARRED_CATEGORIES = new Set(["undead", "demon", "beast", "insect"]);
/* Categories dont la surface accepte un tatouage. */
const TATTOOED_CATEGORIES = new Set(["humanoid", "beast", "demon", "taur", "lamia"]);

function generateAppearance(applyOverrides = true) {
  const race = currentRace();
  const cls  = NO_CLASS;
  if (!race || !cls) return null;

  const isManual = applyOverrides && state.ui.appearanceMode === "manual";
  // state.data.appearance* are already the inner objects (unwrapped by loadAllData)
  // No need for a second .appearance_X access
  const ab = state.data.appearanceBody   || null;
  const af = state.data.appearanceFace   || null;
  const ah = state.data.appearanceHair   || null;
  if (!ah) console.warn("[MonsterGirl] appearanceHair DB not loaded — hair will use fallbacks");

  const g = state.ui.gender;
  const morph = race.sd_morphology || null;
  const suppressPools = new Set(morph?.suppress_pools || []);

  // ── Body ──
  const height = (isManual && state.ui.overrideHeight)
    ? state.ui.overrideHeight
    : pickFrom(race.anatomy_bias.height);
  const build  = (isManual && state.ui.overrideBuild)
    ? state.ui.overrideBuild
    : pickFrom(race.anatomy_bias.build);

  let chest = "flat";
  if (g !== "male") {
    chest = (isManual && state.ui.overrideChestSize)
      ? state.ui.overrideChestSize
      : pickFrom(race.anatomy_bias.chest || ["small", "medium"]);
  }

  // Facial hair — for males, or any gender for dwarves
  const canHaveFacialHair = g === "male" || race.id === "dwarf";
  let facialHair = null;
  if (canHaveFacialHair) {
    const facialHairPool = ah?.facial_hair_styles || [];
    facialHair = (isManual && state.ui.overrideFacialHair)
      ? state.ui.overrideFacialHair
      : (facialHairPool.length ? pickFrom(facialHairPool) : null);
  }

  // ── Face ──
  // If face_override is true, the face shape comes from head_tags, not the pool.
  // We still pick eyeShape and eyeColor (with race-specific overrides from anatomy_bias).
  // Pool de structure de visage selon le genre (volume + age).
  const _ab = race.anatomy_bias;
  const structPool = (state.ui.gender === "male")
    ? (_ab.face_structure_male   || _ab.face_shapes)
    : (_ab.face_structure_female || _ab.face_shapes);
  const faceShape = (isManual && state.ui.overrideFaceShape)
    ? state.ui.overrideFaceShape
    : pickFrom(structPool);

  const earType  = pickFrom(race.anatomy_bias.ear_types);
  // eye_shapes in anatomy_bias may now be full SD strings for non-humans
  const eyeShape = pickFrom(race.anatomy_bias.eye_shapes);
  const eyeColor = (isManual && state.ui.overrideEyeColor)
    ? state.ui.overrideEyeColor
    : pickFrom(race.appearance_pools.eye_colors);

  // Only pick lips/nose from pool if not suppressed
  const lipShape   = suppressPools.has("lip_shapes")  ? null : (af ? pickFrom(af.lip_shapes)  : "soft lips");
  const noseShape  = suppressPools.has("nose_shapes")  ? null : null; // reserved for future use
  const expression = af ? pickFrom(af.expression_bias) : "neutral";
  const marking    = pickFrom(race.appearance_pools.markings);
  const brow       = suppressPools.has("eyebrows") ? null : (ah ? pickFrom(ah.brow_hair_style) : "natural brows");
  const lashes     = suppressPools.has("eyelashes") || morph?.face_override
    ? null
    : (af ? pickFrom(af.eyelashes) : "natural lashes");

  // ── Skin ──
  const skinColor   = (isManual && state.ui.overrideSkinColor)
    ? state.ui.overrideSkinColor
    : pickFrom(race.appearance_pools.skin_colors);
  // skin_textures in races v2 may be SD-ready multi-word strings
  const skinTexture = pickFrom(race.appearance_pools.skin_textures);

  // ── Hair ──
  // If hair_override is set on the race, it completely replaces hair selection.
  // The override value is a ready-to-inject SD string like "(no hair:1.4), head crests, backswept scalp spines"
  // Non-human hair overrides from appearance_hair.json are also checked.
  const hairOverrides = state.data.appearanceHair?.nonhuman_hair_overrides || {};
  const raceHairOverride = morph?.hair_override || hairOverrides[race.id] || null;

  const hairColor = (isManual && state.ui.overrideHairColor)
    ? state.ui.overrideHairColor
    : pickFrom(race.appearance_pools.hair_colors);

  let hairStyle;
  if (raceHairOverride) {
    // Locked to race-specific override — no pool selection
    hairStyle = raceHairOverride;
  } else if (isManual && state.ui.overrideHairStyle) {
    hairStyle = state.ui.overrideHairStyle;
  } else {
    // Pass race-specific allowed hair lengths to constrain the pool
    const raceLengths = race.anatomy_bias?.hair_lengths || null;
    hairStyle = pickHairStyle(g, ah, raceLengths);
  }

  const hairBang    = raceHairOverride ? null : (ah ? pickFrom(ah.hair_styles_bangs)    : "no bangs");
  const hairFinish  = raceHairOverride ? null : (ah ? pickFrom(ah.hair_finish)          : "natural hair finish");
  const hairPattern = raceHairOverride ? null : (ah ? pickFrom(ah.hair_color_patterns)  : "solid color");

  // ── Special traits ──
  const horns = race.special_traits?.horns?.length > 0
    ? pickRandom(race.special_traits.horns)
    : null;
  const tail  = race.special_traits?.tails?.length > 0
    ? pickRandom(race.special_traits.tails)
    : null;
  const wings = race.special_traits?.wings?.length > 0
    ? (Math.random() < 0.4 ? pickRandom(race.special_traits.wings) : null)
    : null;
  const appendages = race.special_traits?.appendages?.length > 0
    ? pickRandom(race.special_traits.appendages)
    : null;

  // ── Alignment effects ──

  // ── Class detail biases ──
  const detailBias = cls.visual_bias?.detail_bias || [];

  // ── Morphology snapshot ──
  // Stores all sd_morphology fields needed by buildPrompt()
  const morphologySnapshot = morph ? {
    isNonHuman:      morph.face_override === true,
    face_override:   morph.face_override || false,
    hair_override:   raceHairOverride,
    head_tags:       morph.head_tags     || [],
    body_tags:       morph.body_tags     || [],
    limb_tags:       morph.limb_tags     || [],
    appendage_tags:  morph.appendage_tags || [],
    eye_tags:        morph.eye_tags      || [],
    emphasis_tags:   morph.emphasis_tags  || [],
    suppress_pools:  morph.suppress_pools || [],
  } : null;

  // ── Surface details ──
  const surf     = state.data.appearanceSurface;

  // Helper: pick with probability
  const maybePickFrom = (pool, chance) =>
    pool?.length && Math.random() < chance ? pickRandom(pool.filter(x => x !== "none")) : null;

  // Skin texture: manual override or auto from race pool
  const skinTextureFinal = (isManual && state.ui.overrideSkinTexture)
    ? state.ui.overrideSkinTexture
    : skinTexture; // already picked from race pool above

  /* Lueur : reglage manuel, ou tirage automatique pour les especes dont
     la nature s'y prete — feerique, spectrale, abyssale, elementaire. */
  const GLOWING_CATEGORIES = new Set(["slime","plant","undead","demon"]);
  const glowsNaturally = GLOWING_CATEGORIES.has(race.category)
    || /glow|spirit|ghost|fire|ice|crystal|eldritch/i.test((race.sd_morphology?.emphasis_tags || []).join(" "));
  let glowEffect = null;
  if (isManual && state.ui.overrideGlowEffect) {
    glowEffect = state.ui.overrideGlowEffect !== "none" ? state.ui.overrideGlowEffect : null;
  } else if (surf?.special_surface_details?.glow_effects && glowsNaturally) {
    const glowPool = surf.special_surface_details.glow_effects.filter(g => g !== "none");
    glowEffect = maybePickFrom(glowPool, 0.35);
  }

  // Fantasy markings: manual or auto
  let fantasyMarkings = null;
  if (isManual && state.ui.overrideFantasyMarkings) {
    fantasyMarkings = state.ui.overrideFantasyMarkings !== "none" ? state.ui.overrideFantasyMarkings : null;
  } else if (surf?.fantasy_markings?.fantasy_markings) {
    const markPool = surf.fantasy_markings.fantasy_markings.filter(m => m !== "none");
    /* Plus une espece est surnaturelle, plus elle porte de marques : une
       creature demoniaque ou vegetale en a bien plus qu'une kemonomimi. */
    let chance = 0.25;
    if (glowsNaturally) chance = 0.50;
    if (["aberration","eldritch"].includes(state.ui.chimera?.anthro)) chance = 0.60;
    fantasyMarkings = maybePickFrom(markPool, chance);
  }

  // Face scar: manual or auto (biased by martial classes)
  let faceScar = null;
  if (isManual && state.ui.overrideFaceScar) {
    faceScar = state.ui.overrideFaceScar !== "none" ? state.ui.overrideFaceScar : null;
  } else if (surf?.scars?.face_scars) {
    const scarPool = surf.scars.face_scars.filter(s => s !== "none");
    /* Les creatures predatrices ou mortes-vivantes portent bien plus de
       marques qu'une kemonomimi domestique. */
    const chance = SCARRED_CATEGORIES.has(race.category) ? 0.30 : 0.10;
    faceScar = maybePickFrom(scarPool, chance);
  }

  // Body scar: manual or auto
  let bodyScar = null;
  if (isManual && state.ui.overrideBodyScar) {
    bodyScar = state.ui.overrideBodyScar !== "none" ? state.ui.overrideBodyScar : null;
  } else if (surf?.scars?.body_scars) {
    const scarPool = surf.scars.body_scars.filter(s => s !== "none");
    const chance = SCARRED_CATEGORIES.has(race.category) ? 0.35 : 0.12;
    bodyScar = maybePickFrom(scarPool, chance);
  }

  // Tattoo: manual or auto (biased by rogue/barbarian/tribal)
  let tattooStyle = null;
  let tattooPlacement = null;
  if (isManual && state.ui.overrideTattooStyle) {
    tattooStyle     = state.ui.overrideTattooStyle !== "none" ? state.ui.overrideTattooStyle : null;
    tattooPlacement = tattooStyle ? (state.ui.overrideTattooPlacement || null) : null;
  } else if (surf?.tattoos?.tattoo_styles) {
    /* Les especes humanoides et bestiales se parent ; une slime ou une
       plante n'a pas de support pour un tatouage. */
    const chance = TATTOOED_CATEGORIES.has(race.category) ? 0.30 : 0.05;
    tattooStyle = maybePickFrom(surf.tattoos.tattoo_styles.filter(t => t !== "none"), chance);
    if (tattooStyle && surf.tattoos?.tattoo_placement) {
      tattooPlacement = pickRandom(surf.tattoos.tattoo_placement.filter(t => t !== "none"));
    }
  }

  return {
    raceLabel: race.label,
    classLabel: cls.label,
    body:    { height, build, chest },
    face:    { shape: faceShape, earType, eyeShape, eyeColor, lipShape, expression, marking, brow, lashes },
    skin:    { color: skinColor, texture: skinTextureFinal },
    hair:    { style: hairStyle, color: hairColor, bang: hairBang, finish: hairFinish, pattern: hairPattern },
    specialTraits: { horns, tail, wings, appendages },
    facialHair,
    detailBias,
    morphology: morphologySnapshot,
    // Surface details
    surface: { glowEffect, fantasyMarkings, faceScar, bodyScar, tattooStyle, tattooPlacement },
  };
}

function pickHairStyle(gender, ah, allowedLengths) {
  // allowedLengths: optional array from race.anatomy_bias.hair_lengths
  // e.g. ["shaved","short","medium"] — filters which pools to draw from.

  // Mapping from length name to the key in appearance_hair
  const LENGTH_TO_KEY = {
    shaved:    "hair_styles_short",   // use short pool as proxy for shaved
    short:     "hair_styles_short",
    medium:    "hair_styles_medium",
    long:      "hair_styles_long",
    very_long: "hair_styles_long",
    updo:      "hair_styles_updos",
    braids:    "hair_styles_updos",
  };

  // Shaved/very short fallbacks that need no DB entry
  const shavedLabels = ["shaved head", "bald", "close shaved hair"];

  // Build the pool of candidate styles
  let pool = [];

  if (ah) {
    if (allowedLengths?.length) {
      // Only include pools that correspond to allowed lengths
      const keys = new Set(allowedLengths.map(l => LENGTH_TO_KEY[l]).filter(Boolean));
      keys.forEach(key => pool.push(...(ah[key] || [])));

      // Add shaved labels as direct entries if "shaved" or "bald" is allowed
      if (allowedLengths.some(l => ["shaved","bald"].includes(l))) {
        pool.push(...shavedLabels);
      }
    } else {
      // No length constraint — fall back to gender-based defaults
      pool = gender === "male"
        ? [...(ah.hair_styles_short || []), ...(ah.hair_styles_medium || [])]
        : [...(ah.hair_styles_medium || []), ...(ah.hair_styles_long || []), ...(ah.hair_styles_updos || [])];
    }
  }

  if (pool.length) return pickRandom(pool);

  // Hard fallback — DB missing, pick randomly from allowed lengths
  if (allowedLengths?.length) {
    const FALLBACK_BY_LENGTH = {
      shaved:    "shaved head",
      bald:      "bald head",
      short:     gender === "male" ? "short hair" : "short bob",
      medium:    "medium length hair",
      long:      gender === "male" ? "long hair" : "long straight hair",
      very_long: "very long hair",
      updo:      "hair in a bun",
      braids:    "braided hair",
    };
    const options = allowedLengths
      .map(l => FALLBACK_BY_LENGTH[l])
      .filter(Boolean);
    if (options.length) return options[Math.floor(Math.random() * options.length)];
  }
  return gender === "male" ? "short hair" : "long straight hair";
}


function generateGear() {
  const gearMode   = state.ui.gearMode;

  let outfit = null;
  let weapon = null;

  // ── Outfit ──
  if (gearMode === "none") {
    outfit = null; // buildPrompt will inject "naked"

  } else if (gearMode === "fashion") {
    // FASHION mode: slot-by-slot assembly via fashion_rules
    outfit = generateFashionOutfit(state.ui.fashionSuggestivity);

  } else if (gearMode === "preset") {
    // PRESET mode: rules-based weighted picker (class + gender + suggestivity)
    // If a specific preset is manually selected, it takes priority
    if (state.ui.selectedPresetId) {
      outfit = findPresetById(state.ui.selectedPresetId);
    }
    // Otherwise use the smart picker (also used as fallback)
    if (!outfit) outfit = generatePresetOutfit(state.ui.fashionSuggestivity);

  } else {
    // AUTO mode: generatePresetOutfit with a conservative suggestivity (15)
    // so only fully-clothed, class-appropriate presets are picked
    outfit = generatePresetOutfit(15);
    // If rules-based picker yields nothing, fall back to simple class map
    if (!outfit) {
      const catOptions = ["civilian_common"];
      const cat     = pickRandom(catOptions);
      const catData = state.data.outfitPresets[cat];
      if (catData) {
        const subkeys = Object.keys(catData);
        const subkey  = pickRandom(subkeys);
        const items   = catData[subkey] || [];
        const biased  = items.filter(i => i.class_bias &&
          i.class_bias.includes("any"));
        outfit = biased.length > 0 ? pickRandom(biased) : pickRandom(items);
      }
    }
  }

  // ── Weapon ──
  /* Ce module ne genere pas d'arme : le sujet est la creature. */

  state.ui.generatedGear   = outfit;
  state.ui.generatedWeapon = weapon;
  return { outfit, weapon };
}

// ── Fashion engine v2 ───────────────────────────────────────────
/*
  Two modes:
  A) PRESET mode  — picks a preset from outfit_presets filtered by suggestivity,
                    class_bias, gender_bias. Returns the preset object (has .tags).
  B) FASHION mode — slot-by-slot assembly using fashion_pieces + fashion_rules.
                    Returns a synthetic object { tags: [], label: "Custom", tone: [] }.

  Both modes respect:
    - suggestivity slider (0-100)
    - character gender
    - character class
    - fashion_rules explicitness profiles
    - per-piece suggestivity_min / suggestivity_max
*/

// ── Helper: get explicitness profile key from suggestivity ──
function getExplicitnessProfile(suggestivity) {
  if (suggestivity <= 15) return "very_low";
  if (suggestivity <= 35) return "low";
  if (suggestivity <= 60) return "medium";
  if (suggestivity <= 85) return "high";
  return "extreme";
}

// ── Helper: pick a weighted item ──
function pickWeighted(items, weightFn) {
  const total = items.reduce((s, i) => s + (weightFn(i) || 1), 0);
  if (total <= 0) return items.length ? items[0] : null;
  let r = Math.random() * total;
  for (const item of items) {
    r -= (weightFn(item) || 1);
    if (r <= 0) return item;
  }
  return items[items.length - 1];
}

// ── PRESET MODE: pick a full outfit preset ──
function generatePresetOutfit(suggestivity) {
  const presets = state.data.outfitPresets;
  if (!presets || !Object.keys(presets).length) return null;

  const gender    = state.ui.gender;   // "female" | "male" | "androgynous"
  const classId   = "none";
  const cls       = findClass(classId);
  const classTags = cls?.class_influence_tags || [classId];

  // Collect all eligible presets across all categories
  let pool = [];
  for (const [catKey, subcats] of Object.entries(presets)) {
    for (const items of Object.values(subcats)) {
      for (const preset of items) {
        // Suggestivity gate: preset.suggestivity_level must be <= current slider
        if ((preset.suggestivity_level || 0) > suggestivity) continue;
        // Upper gate: very explicit presets not in conservative mode
        // (nude/underwear categories blocked below 50)
        if ((catKey === "nude" || catKey === "underwear") && suggestivity < 50) continue;
        if (catKey === "sexy_fantasy" && suggestivity < 25) continue;

        // Gender gate
        const gb = preset.gender_bias || "any";
        if (gb !== "any") {
          if (gender === "androgynous") { /* allow all */ }
          else if (gb !== gender) continue;
        }

        // Class bias — presets with class_bias=["any"] or matching class get higher weight
        const cb = preset.class_bias || ["any"];
        const classMatch = cb.includes("any") || cb.includes(classId) ||
          cb.some(c => classTags.includes(c));

        // Weight: class match × inverse of suggestivity distance (prefer closest)
        const sugDist  = Math.abs((preset.suggestivity_level || 0) - suggestivity);
        const baseW    = classMatch ? 2.0 : 0.7;
        const distW    = Math.max(0.2, 1 - sugDist / 100);
        pool.push({ preset, weight: baseW * distW });
      }
    }
  }

  if (!pool.length) return null;
  const picked = pickWeighted(pool, i => i.weight);
  return picked ? picked.preset : null;
}

// ── FASHION MODE: slot-by-slot assembly ──
function generateFashionOutfit(suggestivity) {
  const pieces  = state.data.fashionPieces;
  const rules   = state.data.fashionRules;
  const gender  = state.ui.gender;

  if (!pieces || !Object.keys(pieces).length) {
    // Fallback to preset mode if pieces DB not loaded
    return generatePresetOutfit(suggestivity);
  }

  const profile     = getExplicitnessProfile(suggestivity);
  const profileData = rules?.explicitness_profiles?.[profile] || {};
  const slotDefs    = rules?.slot_framework?.slots || {};
  const incomp      = rules?.incompatibility_rules || [];
  const synergies   = rules?.synergy_rules || [];
  const coverage    = rules?.coverage_logic || {};
  const layering    = rules?.layering_rules || {};

  /* Regles d'ouverture : chacune se declenche au-dela d'un seuil et
     autorise une liberte supplementaire. Sans elles on passe brutalement
     d'une tenue complete a un emplacement vide, sans etape intermediaire. */
  const opening = new Set(
    (rules?.explicitness_opening_rules || [])
      .filter(o => suggestivity >= (o.if_explicitness_min ?? 0))
      .map(o => o.rule_id)
  );
  /* Ni classes ni axe moral dans ce module : ces biais sont neutres.
     Le style vient de l'espece et du niveau de suggestivite. */

  // Slot processing order (primary first, then secondary, then tertiary)
  const SLOT_ORDER = [
    "chest", "legs",                                     // primary
    "torso", "hips", "waist", "feet",                    // secondary
    "head", "face", "neck", "shoulders",                 // tertiary
    "arms", "hands", "back", "accessories"               // tertiary
  ];

  /* L'epoque est tiree une fois pour toute la tenue. Les bases contiennent
     desormais du medieval et du contemporain : les melanger donnerait des
     ensembles incoherents. */
  const outfitEra = Math.random() < 0.5 ? "modern" : "fantasy";

  const chosen = {};   // slot → piece object
  const chosenIds = new Set();
  const lastLayerBySlot = {};   // pour l'ordre des couches

  for (const slot of SLOT_ORDER) {
    const slotPieces = pieces[slot] || [];
    if (!slotPieces.length) continue;

    const slotDef     = slotDefs[slot] || {};
    const fillProbs   = slotDef.by_explicitness || {};
    const fillProb    = fillProbs[profile] ?? (slotDef.default_fill_probability ?? 0.5);
    const canBeEmpty  = slotDef.can_be_empty !== false;

    /* Regles d'ouverture : au-dela de certains seuils, un emplacement
       primaire peut rester vide sans qu'on cherche a le remplacer. */
    let mayBeEmpty = canBeEmpty;
    if (slot === "chest" && opening.has("allow_chest_empty")) mayBeEmpty = true;
    if (slot === "legs"  && opening.has("allow_legs_empty"))  mayBeEmpty = true;
    if (slot === "hips"  && opening.has("allow_hips_empty_as_final")) mayBeEmpty = true;
    if (opening.has("allow_fully_minimal_sets")) mayBeEmpty = true;

    if (mayBeEmpty && Math.random() > fillProb) {
      chosen[slot] = null;
      continue;
    }

    // Filter eligible pieces
    let eligible = slotPieces.filter(piece => {
      // Suggestivity gates
      if (suggestivity < (piece.suggestivity_min ?? 0)) return false;
      if (suggestivity > (piece.suggestivity_max ?? 100)) return false;

      // Gender gate
      const pg = piece.gender || "any";
      if (pg !== "any" && gender !== "androgynous" && pg !== gender) return false;

      // Incompatibility check against already chosen pieces
      for (const rule of incomp) {
        const hasConflict = rule.if_has_any?.some(id => chosenIds.has(id));
        if (hasConflict && rule.block_any?.includes(piece.id)) return false;
      }

      return true;
    });

    if (!eligible.length) { chosen[slot] = null; continue; }

    // Weight each eligible piece
    const weighted = eligible.map(piece => {
      let w = 1.0;

      /* Coherence d'epoque : une tenue ne melange pas cuirasse medievale
         et sweat a capuche. */
      const pieceEra = piece.era || "fantasy";
      if (pieceEra === outfitEra) w *= 2.2;
      else                        w *= 0.15;

      /* Un sous-vetement ne devient une couche visible qu'a partir d'un
         certain seuil : en dessous il reste sous les vetements. */
      if (piece.layer === "underwear") {
        w *= opening.has("allow_underwear_visible") ? 1.4 : 0.15;
      }

      /* Armure fragmentee : au-dela du seuil, une piece lourde peut
         cotoyer une piece tres exposante ailleurs. En dessous, on evite
         le melange. */
      if ((piece.layer || "").startsWith("armor") &&
          !opening.has("allow_extreme_fragmented_armor")) {
        const revealing = Object.values(chosen).some(p =>
          p && ["high", "max"].includes(p.exposure || ""));
        if (revealing) w *= 0.3;
      }

      /* Couches : une piece dont la couche suit celle deja posee sur ce
         slot est privilegiee. Sans cela on obtient une cape sous une
         chemise. */
      const order = layering.preferred_layer_order || [];
      const prevLayer = lastLayerBySlot[slot];
      if (prevLayer && piece.layer) {
        const a = order.indexOf(prevLayer), b = order.indexOf(piece.layer);
        if (a >= 0 && b >= 0) {
          if (b > a)      w *= 1.5;   // se pose par-dessus : coherent
          else if (b < a) w *= 0.25;  // passerait dessous : incoherent
        }
      }

      // Synergy boost: if a previously chosen piece boosts this one
      for (const syn of synergies) {
        if (syn.if_has_any?.some(id => chosenIds.has(id)) &&
            syn.boost_any?.includes(piece.id)) {
          w *= (syn.weight_bonus || 1.5);
        }
      }

      // Prefer coverage-appropriate pieces based on profile
      const exp = piece.exposure || "medium";
      const allowed  = profileData.allowed_exposure || [];
      const softAllow= profileData.soft_allowed_exposure || [];
      const blocked  = profileData.blocked_exposure || [];
      if (blocked.includes(exp))    w *= 0.05;
      if (allowed.includes(exp))    w *= 1.3;
      if (softAllow.includes(exp))  w *= 0.8;

      return { piece, weight: Math.max(0.01, w) };
    });

    const picked = pickWeighted(weighted, i => i.weight);
    if (picked) {
      chosen[slot] = picked.piece;
      chosenIds.add(picked.piece.id);
      if (picked.piece.layer) lastLayerBySlot[slot] = picked.piece.layer;
    } else {
      chosen[slot] = null;
    }
  }

  /* ── Garde-fous de couverture ──────────────────────────────────────
     Sans eux, un tirage malheureux laisse le sujet nu alors que la
     suggestivite demandee etait faible. On rhabille l'emplacement le
     moins exposant disponible. */
  (coverage.primary_slot_safety_rules || []).forEach(rule => {
    if (suggestivity > (rule.if_explicitness_max ?? 100)) return;
    const group = rule.require_at_least_one_filled_from || [];
    if (group.some(sl => chosen[sl])) return;          // deja couvert

    // Une piece longue dans un autre emplacement peut suffire.
    const override = rule.allow_override_with_tags || [];
    const covered = Object.values(chosen).some(p =>
      p && (p.tags || []).some(t => override.includes(t)));
    if (covered) return;

    for (const sl of group) {
      const pool = (pieces[sl] || []).filter(p => {
        const pg = p.gender || "any";
        if (pg !== "any" && gender !== "androgynous" && pg !== gender) return false;
        return ["none", "low"].includes(p.exposure || "medium")
            && (p.era || "fantasy") === outfitEra;
      });
      if (pool.length) {
        const p = pickRandom(pool);
        chosen[sl] = p;
        chosenIds.add(p.id);
        break;
      }
    }
  });

  // Assemble tags from all chosen pieces
  const tags = [];
  const toneSet = new Set();

  for (const [slot, piece] of Object.entries(chosen)) {
    if (!piece) continue;
    /* Certaines pieces s'expriment differemment selon le genre : la
       poitrine nue se dit `breasts out` pour une femme, `topless male`
       pour un homme. */
    const _pieceTags = (piece.tags && piece.tags.length)
      ? piece.tags
      : (piece.tags_by_gender
          ? (piece.tags_by_gender[state.ui.gender]
             || piece.tags_by_gender.any || [])
          : []);
    _pieceTags.forEach(t => tags.push(t.replace(/_/g, " ")));
  }

  // Deduplicate and return synthetic outfit object
  const uniqueTags = [...new Set(tags)];
  return {
    id:    "fashion_generated",
    label: `Fashion (${suggestivity}% suggestive)`,
    tags:  uniqueTags,
    tone:  [],
    coverage: suggestivity < 35 ? "high" : suggestivity < 65 ? "medium" : "low",
    _slots: chosen  // keep slot breakdown for debug/summary
  };
}


/* ================================================================
   COMPOSITION DE POSE — v3 (support NSFW + partner_mode)
   ================================================================ */

const RATING_LEVEL = { sfw: 0, ecchi: 1, nsfw: 2, extreme: 3 };

/* L'ordre place les familles NSFW en fin de composition : elles se
   greffent sur une pose deja construite. "undress"/"gore" et
   "restraint" (bondage) sont des etats ; "explicit" est l'acte. */
/* L'acte explicite et la contention sont places TOT : ils occupent le
   corps et ajoutent leurs propres tags (spread legs, bras lies...). Les
   familles de membres doivent donc etre tirees APRES eux, sinon elles
   posent des tags qui entrent en conflit. */
const COMPOSE_ORDER = [
  "anchor", "pose", "explicit", "restraint",
  "arms", "gesture", "legs", "torso", "head", "gaze", "expression", "sfx",
  "view_horizontal", "view_vertical", "framing", "action",
  "undress", "fluids", "censor", "gore",
];

const FAMILY_CHANCE = {
  anchor:          1.00,
  pose:            0.12,
  arms:            0.75,
  gesture:         0.30,
  legs:            0.55,
  torso:           0.35,
  head:            0.35,
  gaze:            0.80,
  expression:      0.50,
  view_horizontal: 0.45,
  view_vertical:   0.25,
  framing:         0.60,
  action:          0.35,
  // Familles NSFW : n'apparaissent que si le rating les autorise.
  // Ces chances ne s'appliquent qu'une fois le plafond de rating leve.
  undress:         0.55,
  fluids:          0.45,
  gore:            0.00,
  restraint:       0.25,
  explicit:        0.70,
  // Censure : uniquement en registre ecchi, quand une nudite ou un acte
  // est present. La regle de presence est appliquee plus bas.
  censor:          0.35,
  // Grammaire visuelle anime : accompagne l'expression.
  sfx:             0.40,
};

/* Tags injectes selon le mode de representation du partenaire choisi. */
const PARTNER_MODE_TAGS = {
  pov:         ["pov"],
  faceless:    ["faceless male"],
  toy_held:    ["sex toy"],
  toy_mounted: ["sex toy"],
};
const TOY_MOUNTED_NEEDS = ["table", "seat", "bed"];

/* ── Regles d'incompatibilite ENTRE familles ──────────────────────────
   Jusqu'ici chaque famille se filtrait seule. Ces regles gerent les
   conflits qui naissent de COMBINAISONS entre familles. */

/* Un acte explicite occupe le corps : il neutralise les familles qui
   decriraient des mains/bras libres, et impose un cadrage compatible. */
const EXPLICIT_LOCKS = ["arms", "gesture"];

/* Cadrages incompatibles avec un acte explicite : ils couperaient
   l'action hors champ. On les retire si un acte est present. */
const EXPLICIT_BAD_FRAMING = new Set([
  "portrait", "headshot", "headshot (composition)", "close-up",
  "upper body", "cropped legs", "cropped torso",
]);

/* Le gore (state extreme) et l'acte sexuel ne cohabitent pas.
   Si un acte explicite est present, on interdit le gore, et inversement. */
const GORE_TAGS = new Set([
  "amputee", "bleeding", "decapitation", "dismemberment",
  "severed arm", "severed hand", "severed head", "severed leg",
  "severed limb", "severed penis", "severed torso", "guro",
  "covered in cuts", "covered in blood", "covered in wounds",
  "blood gushing",
]);
function isGore(tag) { return GORE_TAGS.has(tag); }

/* ── SLOTS CORPORELS ────────────────────────────────────────────────
   Chaque tag declare ce qu'il occupe (uses/occupies). Le moteur refuse
   un tag dont un slot est deja pris. `one_arm` peut sortir deux fois
   (deux bras), `both_arms` une seule et bloque `one_arm`. */
const SLOT_CAPACITY = { one_arm: 2, both_arms: 1, one_leg: 2, both_legs: 1,
                        mouth: 1, eyes: 1, smile: 1, brows: 1 };
const SLOT_CONFLICT = {
  both_arms: ["one_arm", "both_arms"],
  one_arm:   ["both_arms"],
  both_legs: ["one_leg", "both_legs"],
  one_leg:   ["both_legs"],
  mouth: ["mouth"], eyes: ["eyes"], smile: ["smile"], brows: ["brows"],
};

/* Index global tag -> slots. Sert aux tags ajoutes hors tirage
   (add_tags d'un role, forced_tags d'un acte) : eux aussi occupent le
   corps et doivent reserver leurs slots, sinon on obtient par exemple
   'spread legs' par-dessus 'legs crossed'. */
let _SLOT_INDEX = null;
function slotIndex(db) {
  if (_SLOT_INDEX) return _SLOT_INDEX;
  _SLOT_INDEX = {};
  for (const fam of Object.values(db || {})) {
    for (const raw of (fam.entries || [])) {
      if (typeof raw === "string") continue;
      const u = (raw.uses || []).concat(raw.occupies || []);
      if (u.length) _SLOT_INDEX[raw.tag] = u;
    }
  }
  return _SLOT_INDEX;
}

function reserveTagSlots(tag, ctx, db) {
  const sl = slotIndex(db)[tag];
  if (!sl) return;
  sl.forEach(s => { ctx.usedSlots[s] = (ctx.usedSlots[s] || 0) + 1; });
}

function slotsOf(entry) {
  const a = Array.isArray(entry.uses) ? entry.uses : [];
  const b = Array.isArray(entry.occupies) ? entry.occupies : [];
  return a.concat(b);
}

function slotsFree(entry, used) {
  for (const sl of slotsOf(entry)) {
    const cap = SLOT_CAPACITY[sl] ?? 1;
    if ((used[sl] || 0) >= cap) return false;
    for (const other of (SLOT_CONFLICT[sl] || [])) {
      if (other !== sl && (used[other] || 0) > 0) return false;
    }
  }
  return true;
}

function takeSlots(entry, used) {
  for (const sl of slotsOf(entry)) used[sl] = (used[sl] || 0) + 1;
}

function readEntry(raw, defaults) {
  const base = {
    tech_tier: null,
    rating: "sfw",
    multi: false,
    anchors: "*",
    anchors_exclude: [],
    weight: 1.0,
    needs: [],
    locks: [],
    partner_modes: null,
    forced_tags: null,
    needs_covered: null,
    requires_anatomy: null,
    // Champs du schema v3
    uses: [],            // slots corporels occupes par ce tag
    occupies: [],        // idem, nom utilise par expression / pose
    mood: null,          // registres emotionnels compatibles
    needs_target: null,  // "viewer" | "faceless"
    needs_act: false,    // ne sort qu'avec un acte explicite
    level: null,         // gore : surface | limb | fatal
    blocks: [],          // slots rendus inutilisables
    prop: null,          // categorie d'objet
    escape: false,       // parentheses a echapper a l'injection
    raw: false,          // ne pas convertir les underscores
    ...(defaults || {}),
  };
  if (typeof raw === "string") return { ...base, tag: raw };
  return { ...base, ...raw };
}

function passesTechCoherency(tier, ctx) {
  const win = ctx.techWindow;
  if (!win) return true;
  if (tier >= win.min && tier <= win.max) return true;
  if (ctx.techMode === "locked")   return false;
  if (ctx.techMode === "unlocked") return true;
  const d = tier < win.min ? win.min - tier : tier - win.max;
  if (d <= 5)  return Math.random() < 0.80;
  if (d <= 10) return Math.random() < 0.60;
  if (d <= 15) return Math.random() < 0.40;
  if (d <= 20) return Math.random() < 0.20;
  return false;
}

function entryAllowed(entry, ctx) {
  if ((RATING_LEVEL[entry.rating] ?? 0) > ctx.maxRating) return false;
  if (entry.multi && ctx.solo) return false;

  // Un tag qui exige un partenaire ne sort que si la scene en a un.
  if (entry.needs_target) {
    if (entry.needs_target === "faceless" && !ctx.hasPartner) return false;
    if (entry.needs_target === "viewer"   && !ctx.povMode)    return false;
  }
  // Fluides de consequence : uniquement avec un acte.
  if (entry.needs_act && !ctx.hasExplicit) return false;
  // Registre emotionnel impose par l'activite.
  if (entry.mood && ctx.mood && !entry.mood.includes(ctx.mood)) return false;
  // Slots deja occupes.
  if (ctx.usedSlots && !slotsFree(entry, ctx.usedSlots)) return false;
  if (entry.tech_tier !== null && entry.tech_tier !== undefined) {
    if (!passesTechCoherency(entry.tech_tier, ctx)) return false;
  }

  // Anatomie requise : verifie AVANT le raccourci des roles, sinon un
  // acte a role (cunnilingus...) echapperait au filtre.
  if (Array.isArray(entry.requires_anatomy)) {
    if (!entry.requires_anatomy.every(a => ctx.anatomy.includes(a))) return false;
  }

  // Acte a role : valide si AU MOINS un role est compatible avec l'ancre.
  if (entry.roles) {
    const ok = Object.values(entry.roles).some(cfg =>
      !cfg.anchors || cfg.anchors.includes(ctx.anchor));
    return ok;   // anchors/needs viennent du role, pas de l'entree
  }
  if (entry.anchors !== "*" && Array.isArray(entry.anchors)) {
    if (!entry.anchors.includes(ctx.anchor)) return false;
  }
  if (Array.isArray(entry.anchors_exclude) && ctx.anchor) {
    if (entry.anchors_exclude.includes(ctx.anchor)) return false;
  }
  if (entry.needs && entry.needs.length) {
    // Pour un acte "toy_mounted", il suffit d'UN des supports listes.
    // Pour les autres needs, TOUS doivent etre presents.
    const isToyMount =
      entry.partner_modes &&
      entry.partner_modes.length === 1 &&
      entry.partner_modes[0] === "toy_mounted";
    const ok = isToyMount
      ? entry.needs.some(n => ctx.affords.includes(n))
      : entry.needs.every(n => ctx.affords.includes(n));
    if (!ok) return false;
  }

  // Tag undress : le slot vestimentaire requis doit etre COUVERT.
  // "breasts out" n'a de sens que si le torse porte un vetement a ecarter.
  if (entry.needs_covered) {
    if (!ctx.coveredSlots.includes(entry.needs_covered)) return false;
  }
  return true;
}

function pickWeightedEntry(entries) {
  if (!entries.length) return null;
  const total = entries.reduce((s, e) => s + (e.weight || 1), 0);
  let roll = Math.random() * total;
  for (const e of entries) {
    roll -= (e.weight || 1);
    if (roll <= 0) return e;
  }
  return entries[entries.length - 1];
}

function sameSubject(a, b) {
  const wa = a.split(" ").slice(0, 2).join(" ");
  const wb = b.split(" ").slice(0, 2).join(" ");
  return wa === wb;
}

/* Choisit UN mode de representation du partenaire parmi ceux que
   l'acte autorise, en respectant les affordances du decor. */
/* Met a jour les drapeaux de contexte selon le mode de partenaire retenu. */
function notePartnerMode(mode, ctx) {
  if (mode === "faceless") ctx.hasPartner = true;
  if (mode === "pov")      ctx.povMode = true;
}

function resolvePartnerMode(entry, ctx) {
  let modes = entry.partner_modes || [];
  if (!modes.length) return [];   // acte sans partenaire (nudite, etc.)

  // toy_mounted n'est valide que si le decor offre un support.
  modes = modes.filter(m => {
    if (m !== "toy_mounted") return true;
    return TOY_MOUNTED_NEEDS.some(n => ctx.affords.includes(n));
  });
  if (!modes.length) return [];

  const chosen = modes[Math.floor(Math.random() * modes.length)];
  notePartnerMode(chosen, ctx);
  return PARTNER_MODE_TAGS[chosen] || [];
}

/* Actes a role (oral/manuel) : choisit donneur ou receveur, puis
   applique la config du role a l'entree. Le role porte ses propres
   ancres, son mode de partenaire et ses tags additionnels.
   Comme l'ancre de la scene est deja fixee quand l'acte est tire, on
   ne garde que les roles compatibles avec cette ancre. */
function applyRole(entry, ctx) {
  if (!entry.roles) return entry;
  let keys = Object.keys(entry.roles);
  if (!keys.length) return entry;

  // On ne garde que les roles dont les ancres incluent l'ancre courante.
  const compat = keys.filter(k => {
    const a = entry.roles[k].anchors;
    return !a || a.includes(ctx.anchor);
  });
  const pool = compat.length ? compat : null;
  if (!pool) return null;        // aucun role compatible : acte rejete

  const roleKey = pool[Math.floor(Math.random() * pool.length)];
  const cfg = entry.roles[roleKey];
  return {
    ...entry,
    anchors:       cfg.anchors || "*",
    partner_modes: cfg.partner_modes || [],
    _role:         roleKey,
    _addTags:      cfg.add_tags || [],
  };
}

/* ────────────────────────────────────────────────────────────────
   FONCTION PRINCIPALE — renvoie { id, label, tags }
   ──────────────────────────────────────────────────────────────── */
/* ══════════════════════════════════════════════════════════════════
   MOTEUR ORIENTE ACTIVITE

   L'ancien moteur tirait chaque famille independamment : rien ne disait
   ce que le personnage FAISAIT, d'ou des combinaisons coherentes sur le
   plan physique mais vides de sens.

   Ici on choisit d'abord une ACTIVITE (scenes.json). Elle impose les
   ancres possibles, les membres occupes, le registre emotionnel, la
   representation de la cible et l'objet requis. Le reste s'accorde.
   ══════════════════════════════════════════════════════════════════ */

/* Resout un nom de groupe d'ancres en liste d'ancres reelles. */
function expandAnchors(list) {
  const groups = state.data.anchorGroups || {};
  const out = [];
  (list || []).forEach(a => {
    if (groups[a]) groups[a].forEach(x => { if (!out.includes(x)) out.push(x); });
    else if (!out.includes(a)) out.push(a);
  });
  return out;
}

/* Choisit une activite compatible avec le rating et le decor. */
function pickActivity(opts) {
  const db = state.data.scenes;
  if (!db) return null;
  const maxRating = opts.maxRating ?? 0;
  const affords = opts.affords || [];

  const pool = [];
  for (const [famName, fam] of Object.entries(db)) {
    for (const act of (fam.activities || [])) {
      const rating = act.rating || fam.rating || "sfw";
      if ((RATING_LEVEL[rating] ?? 0) > maxRating) continue;
      if (act.needs && !act.needs.some(x => affords.includes(x))) continue;
      pool.push({ ...act, family: famName, rating });
    }
  }
  if (!pool.length) return null;

  // En mode nsfw/extreme on privilegie fortement les activites du niveau
  // demande : la plupart des activites etant sfw, un dark build tomberait
  // sinon presque toujours sur une scene anodine.
  if (maxRating >= 2) {
    const strong = pool.filter(a => (RATING_LEVEL[a.rating] ?? 0) >= 2);
    if (strong.length && Math.random() < 0.85)
      return strong[Math.floor(Math.random() * strong.length)];
  } else if (maxRating === 1) {
    const ecchi = pool.filter(a => (RATING_LEVEL[a.rating] ?? 0) === 1);
    if (ecchi.length && Math.random() < 0.35)
      return ecchi[Math.floor(Math.random() * ecchi.length)];
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

/* Point d'entree : compose une scene complete a partir d'une activite. */
function composeScene(opts = {}) {
  /* Une activite verrouillee manuellement court-circuite le tirage. */
  if (opts.forcedActivity) {
    const forced = findActivity(opts.forcedActivity);
    if (forced) {
      const safeF = { ...opts };
      if (safeF.ageBracket && safeF.ageBracket !== "adult") safeF.maxRating = 0;
      const rating = forced.rating
        || (state.data.scenes[forced.family] || {}).rating || "sfw";
      // Une activite au-dessus du plafond de rating est ignoree.
      if ((RATING_LEVEL[rating] ?? 0) <= (safeF.maxRating ?? 0)) {
        const p = composePose({
          ...safeF,
          activity:     forced,
          mood:         (forced.mood && forced.mood.length)
                          ? forced.mood[Math.floor(Math.random() * forced.mood.length)]
                          : null,
          anchorPool:   expandAnchors(forced.anchors),
          preOccupied:  forced.occupies || [],
          requiredProp: forced.requires_prop || null,
          allowsGore:   Boolean(forced.allows_gore),
        });
        if (p) { p.activity = forced.id; p.activityFamily = forced.family; return p; }
      }
    }
  }

  /* Le verrou d'age doit s'appliquer AVANT le choix de l'activite :
     sinon une activite nsfw serait retenue, et ses propres tags
     entreraient dans la scene avant que composePose n'abaisse le
     plafond de rating. */
  const safe = { ...opts };
  if (safe.ageBracket && safe.ageBracket !== "adult") safe.maxRating = 0;

  const act = pickActivity(safe);
  if (!act) return composePose(opts);      // pas de scenes.json : ancien moteur

  const pose = composePose({
    ...safe,
    activity:     act,
    mood:         (act.mood && act.mood.length)
                    ? act.mood[Math.floor(Math.random() * act.mood.length)]
                    : null,
    anchorPool:   expandAnchors(act.anchors),
    preOccupied:  act.occupies || [],
    requiredProp: act.requires_prop || null,
    allowsGore:   Boolean(act.allows_gore),
  });
  if (!pose) return null;
  pose.activity = act.id;
  pose.activityFamily = act.family;
  return pose;
}

function composePose(opts = {}) {
  const db = state.data.actions;
  if (!db || !Object.keys(db).length) {
    console.warn("[MonsterGirl] actions.json non charge");
    return null;
  }

  const ctx = {
    maxRating:  opts.maxRating ?? 0,
    solo:       opts.solo !== false,
    affords:    opts.affords || [],
    techWindow: opts.techWindow || null,
    techMode:   opts.techMode || "biased",
    anchor:     null,
    locks:      opts.locks || {},
    nsfwMode:   (opts.maxRating ?? 0) >= 2,
    coveredSlots: opts.coveredSlots || [],
    anatomy: opts.anatomy || ["breasts", "vagina", "penis"],
    // ── Schema v3 ──
    usedSlots:   {},              // slots corporels deja pris
    hasPartner:  false,           // un partenaire faceless est present
    povMode:     false,           // la scene est en vue subjective
    hasExplicit: false,           // un acte explicite a ete tire
    hasBareSkin: false,           // nudite ou acte : autorise la censure
    mood:        opts.mood || null,
    // ── Contraintes venues de l'activite ──
    activity:     opts.activity || null,
    anchorPool:   opts.anchorPool || null,     // ancres autorisees
    requiredProp: opts.requiredProp || null,   // categorie d'objet imposee
    allowsGore:   Boolean(opts.allowsGore),    // leve l'exclusion gore/acte
  };

  // Les membres que l'activite mobilise sont pris avant toute composition :
  // le moteur ne posera rien par-dessus.
  (opts.preOccupied || []).forEach(sl => {
    ctx.usedSlots[sl] = (ctx.usedSlots[sl] || 0) + 1;
  });

  /* Tags propres a l'activite. Deux precautions :
     - ils sont soumis au plafond de rating comme n'importe quel tag
       (l'activite "wounded" est sfw mais son tag `injury` est extreme) ;
     - ils occupent leurs slots, sinon le moteur poserait des tags de
       membres par-dessus. */
  const _tagRating = {}, _tagFamily = {};
  for (const [fname, fam] of Object.entries(db || {})) {
    for (const raw of (fam.entries || [])) {
      const tg = (typeof raw === "string") ? raw : raw.tag;
      _tagFamily[tg] = fname;
      if (typeof raw !== "string") _tagRating[tg] = raw.rating || "sfw";
    }
  }
  const activityTags = [];
  if (opts.activity && opts.activity.tags) {
    for (const t of opts.activity.tags) {
      if ((RATING_LEVEL[_tagRating[t] || "sfw"] ?? 0) > ctx.maxRating) continue;
      // Un verrou "aucun" sur une famille vaut aussi pour les tags que
      // l'activite apporte : sinon 'toy use' reintroduirait un tag
      // explicit alors que l'utilisateur a demande de ne pas en avoir.
      if (ctx.locks[_tagFamily[t]] === "__none__") continue;
      activityTags.push(t);
      reserveTagSlots(t, ctx, db);
    }
  }

  // Cible : la representation du partenaire est decidee ici, une fois.
  if (opts.activity) {
    const tg = opts.activity.targets && opts.activity.targets.length
      ? opts.activity.targets[Math.floor(Math.random() * opts.activity.targets.length)]
      : "none";
    ctx.targetMode = tg;
    if (tg === "viewer")   { ctx.povMode = true;    activityTags.push("pov"); }
    if (tg === "faceless") { ctx.hasPartner = true; activityTags.push("faceless male"); }
  }

  const YOUNG_LOCKED_FAMILIES = ["explicit", "undress", "fluids",
                                 "restraint", "gore"];
  if (opts.ageBracket && opts.ageBracket !== "adult") {
    ctx.youngSubject = true;
    ctx.maxRating    = 0;            // ecrase tout filtre de rating
    ctx.nsfwMode     = false;        // desamorce le pre-tirage d'acte
    // Un verrou manuel sur une famille interdite est retire, pas ignore.
    YOUNG_LOCKED_FAMILIES.forEach(f => { delete ctx.locks[f]; });
  }
  
  // ── Mode NSFW : l'acte est le coeur de la pose ──
  // On le pre-tire AVANT la boucle pour qu'il impose une ancre
  // compatible (sinon un acte tire en dernier sur une mauvaise ancre
  // serait rejete, d'ou des poses "safe" en mode nsfw).
  // On respecte une ancre deja verrouillee manuellement : dans ce cas
  // on ne choisit qu'un acte compatible avec elle, sans toucher a l'ancre.
  if (ctx.nsfwMode && !ctx.locks.explicit && Math.random() < 0.85) {
    const efam = db.explicit;
    if (efam && Array.isArray(efam.entries)) {
      const lockedAnchor = ctx.locks.anchor || null;
      const anchorsOf = (act) => {
        if (act.roles) {
          const out = [];
          Object.values(act.roles).forEach(c => {
            if (c.anchors) out.push(...c.anchors);
          });
          return out;
        }
        return Array.isArray(act.anchors) ? act.anchors.slice() : null;
      };

      let pool = efam.entries
        .map(raw => readEntry(raw, efam.defaults))
        .filter(e => (RATING_LEVEL[e.rating] ?? 0) <= ctx.maxRating)
        .filter(e => !Array.isArray(e.requires_anatomy) ||
                     e.requires_anatomy.every(a => ctx.anatomy.includes(a)));

      // Si l'ancre est deja fixee, on ne garde que les actes compatibles.
      if (lockedAnchor) {
        pool = pool.filter(e => {
          const a = anchorsOf(e);
          return !a || a.includes(lockedAnchor);
        });
      }

      if (pool.length) {
        const act = pickWeightedEntry(pool);
        const okAnchors = anchorsOf(act);
        if (lockedAnchor) {
          // On garde l'ancre manuelle, on verrouille juste l'acte.
          ctx.locks = { ...ctx.locks, explicit: act.tag };
        } else if (okAnchors && okAnchors.length) {
          const a = okAnchors[Math.floor(Math.random() * okAnchors.length)];
          ctx.locks = { ...ctx.locks, anchor: a, explicit: act.tag };
        } else {
          ctx.locks = { ...ctx.locks, explicit: act.tag };
        }
      }
    }
  }

  // Table de participation, ajustee en mode nsfw pour alleger le bruit.
  const chanceTable = { ...FAMILY_CHANCE };
  // Hors NSFW, les fluides sont tres rares (saliva en ecchi surtout).
  if (ctx.maxRating < 2) {
    chanceTable.fluids = 0.08;
  }
  if (ctx.nsfwMode) {
    chanceTable.undress  = 0.30;   // deshabillage partiel : occasionnel
    chanceTable.fluids   = 0.55;   // fluides : frequents en contexte acte
    chanceTable.gesture  = 0.10;
    chanceTable.framing  = 0.30;
    chanceTable.view_vertical = 0.15;
  }

  const chosen = [];
  const extraTags = [];        // tags de partner_mode a ajouter en fin
  const locked = new Set();
  let hasExplicit = false;

  for (const famName of COMPOSE_ORDER) {
    const fam = db[famName];
    if (!fam || !Array.isArray(fam.entries)) continue;
    if (locked.has(famName)) continue;
    // Sujet jeune : ces familles ne sont jamais atteintes.
    if (ctx.youngSubject && YOUNG_LOCKED_FAMILIES.includes(famName)) continue;

    // Verrou explicite sur "aucun" : la famille est sautee.
    if (ctx.locks[famName] === "__none__") continue;

    // Un seul acte explicite par image : evite les combinaisons absurdes.
    if (famName === "explicit" && hasExplicit) continue;

    // Une pose iconique (t-pose, fighting stance...) ne cohabite pas avec
    // un acte : elle definit deja tout le corps.
    if (famName === "pose" && (hasExplicit || ctx.locks.explicit)) continue;

    // ── Censure ──
    // Elle sert a suggerer au lieu de montrer : c'est un registre ecchi.
    // Deux conditions :
    //   1. il faut quelque chose a censurer (sinon 'pointless censoring')
    //   2. jamais en mode extreme, ou l'on montre tout — censurer y serait
    //      contradictoire.
    if (famName === "censor") {
      if (!ctx.hasBareSkin) continue;
      if (ctx.maxRating >= 3) continue;
    }

    const chance = chanceTable[famName] ?? 0.5;
    const mandatory =
      (Boolean(ctx.locks[famName]) && ctx.locks[famName] !== "__none__") ||
      famName === "anchor";
    if (!mandatory && Math.random() > chance) continue;

    let pool = fam.entries
      .map(raw => readEntry(raw, fam.defaults))
      .filter(e => entryAllowed(e, ctx));

    // L'activite restreint les ancres possibles.
    if (famName === "anchor" && ctx.anchorPool) {
      const restricted = pool.filter(e => ctx.anchorPool.includes(e.tag));
      if (restricted.length) pool = restricted;
    }
    // L'activite impose une categorie d'objet.
    if (famName === "action" && ctx.requiredProp) {
      const withProp = pool.filter(e => e.prop === ctx.requiredProp);
      if (withProp.length) pool = withProp;
    }

    if (!pool.length) continue;

    // ── Verrou (manuel OU pre-tirage d'acte nsfw) ──
    // Si un tag est impose pour cette famille, on le pose au lieu de
    // tirer au hasard — a condition qu'il soit valide dans le contexte.
    const lockedTag = ctx.locks[famName];
    if (lockedTag) {
      let forced = pool.find(e => e.tag === lockedTag);
      if (forced) {
        if (famName === "explicit" && forced.roles) {
          const r = applyRole(forced, ctx);
          if (r) forced = r;
        }
        chosen.push({ family: famName, ...forced });
        takeSlots(forced, ctx.usedSlots);
        if (forced.blocks && forced.blocks.length)
          forced.blocks.forEach(sl => { ctx.usedSlots[sl] = (SLOT_CAPACITY[sl] ?? 1); });
        if (famName === "explicit" || famName === "undress") ctx.hasBareSkin = true;
        if (famName === "anchor") ctx.anchor = forced.tag;
        if (famName === "explicit") {
          hasExplicit = true;
          const pm = resolvePartnerMode(forced, ctx);
          pm.forEach(t => { if (!extraTags.includes(t)) { extraTags.push(t); reserveTagSlots(t, ctx, db); } });
          if (Array.isArray(forced._addTags))
            forced._addTags.forEach(t => { if (!extraTags.includes(t)) { extraTags.push(t); reserveTagSlots(t, ctx, db); } });
          if (Array.isArray(forced.forced_tags))
            forced.forced_tags.forEach(t => { if (!extraTags.includes(t)) { extraTags.push(t); reserveTagSlots(t, ctx, db); } });
        }
        if (forced.locks && forced.locks.length) {
          forced.locks.forEach(f => locked.add(f));
        }
        continue;
      }
      // Tag verrouille invalide ici : on laisse le tirage normal se faire.
    }

    const maxCard = fam.cardinality?.max ?? 1;
    const howMany = maxCard > 1 && Math.random() < 0.20 ? 2 : 1;

    const used = [];
    for (let i = 0; i < howMany; i++) {
      // Re-filtrer a chaque tirage : le precedent a pu consommer des slots.
      const remaining = pool.filter(e =>
        !used.includes(e.tag) && !used.some(u => sameSubject(u, e.tag))
        && slotsFree(e, ctx.usedSlots)
      );
      if (!remaining.length) break;
      let picked = pickWeightedEntry(remaining);
      if (!picked) break;

      // Acte a role : on resout donneur/receveur selon l'ancre courante.
      // Si aucun role n'est compatible, on abandonne cet acte.
      if (famName === "explicit" && picked.roles) {
        const resolved = applyRole(picked, ctx);
        if (!resolved) continue;
        picked = resolved;
      }

      used.push(picked.tag);
      chosen.push({ family: famName, ...picked });
      takeSlots(picked, ctx.usedSlots);
      if (picked.blocks && picked.blocks.length)
        picked.blocks.forEach(sl => { ctx.usedSlots[sl] = (SLOT_CAPACITY[sl] ?? 1); });
      if (famName === "explicit" || famName === "undress") ctx.hasBareSkin = true;

      if (famName === "anchor") ctx.anchor = picked.tag;
      if (picked.locks && picked.locks.length) {
        picked.locks.forEach(f => locked.add(f));
      }
      // Acte explicite : on resout le mode de partenaire.
      if (famName === "explicit") {
        hasExplicit = true;
        const pm = resolvePartnerMode(picked, ctx);
        pm.forEach(t => { if (!extraTags.includes(t)) { extraTags.push(t); reserveTagSlots(t, ctx, db); } });
        // Tags additionnels du role (ex: spread legs pour le receveur).
        if (Array.isArray(picked._addTags)) {
          picked._addTags.forEach(t => {
            if (!extraTags.includes(t)) { extraTags.push(t); reserveTagSlots(t, ctx, db); }
          });
        }
        // Tags de consequence imposes (vore -> stomach bulge, etc.)
        if (Array.isArray(picked.forced_tags)) {
          picked.forced_tags.forEach(t => {
            if (!extraTags.includes(t)) { extraTags.push(t); reserveTagSlots(t, ctx, db); }
          });
        }
      }
    }
  }

  if (!chosen.length) return null;

  /* ── Post-traitement : regles inter-familles ──────────────────────
     On resout ici les conflits entre familles, une fois toute la pose
     assemblee. Plus simple que de contraindre l'ordre de tirage. */
  let parts = chosen.slice();
  const hasAct = parts.some(p => p.family === "explicit");

  if (hasAct) {
    // 1. Un acte occupe le corps : on retire bras et gestes.
    parts = parts.filter(p => !EXPLICIT_LOCKS.includes(p.family));
    // 2. On retire les cadrages qui couperaient l'action.
    parts = parts.filter(p =>
      !(p.family === "framing" && EXPLICIT_BAD_FRAMING.has(p.tag)));
    // 3. Gore et acte sexuel ne cohabitent pas — sauf si l'activite le
    //    permet explicitement (guro act).
    if (!ctx.allowsGore) parts = parts.filter(p => !isGore(p.tag));
  }

  /* Les tags de consequence (forced_tags, add_tags des roles) sont eux
     aussi soumis aux verrous "aucun" : sans cela `vore` reintroduirait
     `stomach bulge` alors que la famille gore est explicitement exclue. */
  const _blocked = new Set(
    Object.keys(ctx.locks).filter(k => ctx.locks[k] === "__none__"));
  const _keep = (t) => !_blocked.has(_tagFamily[t]);

  const tags = activityTags
    .concat(parts.map(c => c.tag), extraTags.filter(_keep))
    .filter((t, i, arr) => arr.indexOf(t) === i);
  const anchorTag = parts.find(c => c.family === "anchor")?.tag || "pose";
  const label = tags.slice(0, 3).join(", ");

  return {
    id:    "composed_" + anchorTag.replace(/\s+/g, "_"),
    label: label.charAt(0).toUpperCase() + label.slice(1),
    tags:  tags,
    _parts: parts,
    _partner: extraTags,
  };
}
function affordsOf(background) {
  if (!background || !background.id) return [];
  const table = state.data.bgAffords || {};
  return table[background.id] || [];
}

/* Renvoie la liste des slots vestimentaires COUVERTS par la tenue.
   S'appuie sur gear._slots (le decoupage slot -> piece que le fashion
   engine expose). Un slot est couvert si une piece y est presente. */
function coveredSlotsOf(gear) {
  if (!gear || !gear._slots) {
    // Pas de tenue detaillee : par securite, on considere tout couvert
    // (comportement d'avant l'etage 2, aucun tag undress bloque a tort).
    return ["chest", "legs", "torso", "hips", "feet", "arms"];
  }
  const covered = [];
  for (const [slot, piece] of Object.entries(gear._slots)) {
    // piece null/undefined = slot vide (peau nue) => non couvert.
    if (piece) covered.push(slot);
  }
  return covered;
}

function generateScene() {
  let pose = null;
  let background = null;
 
  /* ─────────────────────────────────────────────────────────────
     1. LE DECOR D'ABORD
     L'ordre a change : le decor est tire en premier parce que la
     pose depend de ce qu'il offre. On ne peut pas decider si
     "arm on table" est valide avant de savoir s'il y a une table.
     ───────────────────────────────────────────────────────────── */
  if (state.ui.backgroundMode !== "none") {
    if (state.ui.backgroundMode === "manual" && state.ui.selectedBackgroundId) {
      background = findBackgroundById(state.ui.selectedBackgroundId);
    } else {
      const bgDb    = state.data.backgrounds;
      const allBgs  = Object.values(bgDb).flat();
      const classId = "none";
 
      // Biais vers les decors qui citent la classe courante.
      // Sans class_bias : poids 1. Avec, et qui correspond : 2.5.
      // Avec, mais qui ne correspond pas : 0.5.
      const weighted = allBgs.map(bg => {
        if (!bg.class_bias) return { bg, w: 1.0 };
        return bg.class_bias.includes(classId)
          ? { bg, w: 2.5 }
          : { bg, w: 0.5 };
      });
      const totalW = weighted.reduce((s, x) => s + x.w, 0);
      let roll = Math.random() * totalW;
      background = weighted[weighted.length - 1].bg;
      for (const { bg: b, w } of weighted) {
        roll -= w;
        if (roll <= 0) { background = b; break; }
      }
    }
  }
 
  /* ─────────────────────────────────────────────────────────────
     2. LA POSE ENSUITE
     On lui transmet les affordances du decor tire ci-dessus.
     ───────────────────────────────────────────────────────────── */
  if (state.ui.poseMode !== "none") {
    const f = state.ui.poseRatingFilters;
    const maxRating = f.extreme ? 3 : f.nsfw ? 2 : f.ecchi ? 1 : 0;
 
    const GENDER_ANATOMY = {
      female:      ["breasts", "vagina"],
      male:        ["penis"],
      androgynous: ["breasts", "vagina", "penis"],
    };
    const anatomy = GENDER_ANATOMY[state.ui.gender] ||
                    ["breasts", "vagina", "penis"];
 
    // VERROU RECIPROQUE : tout rating au-dessus du SFW impose un adulte.
    let ageBracket = state.ui.ageBracket || "adult";
    if (maxRating > 0) ageBracket = "adult";

    // Le nouveau moteur choisit d'abord une activite, qui contraint le reste.
    pose = composeScene({
      maxRating,
      ageBracket,
      forcedActivity: state.ui.poseMode === "manual"
        ? state.ui.poseLocks.activity : null,
      solo:        true,
      affords:     affordsOf(background),
      coveredSlots: coveredSlotsOf(state.ui.generatedGear),
      anatomy:     anatomy,
      techWindow:  { min: 0, max: 40 },
      techMode:    "locked",
      locks:       state.ui.poseMode === "manual" ? state.ui.poseLocks : {},
    });
  }
 
  state.ui.generatedScene = { pose, background };
  return { pose, background };
}

// ── Chest size → SD tag map ──────────────────────────────────────
const CHEST_SIZE_TAGS = {
  flat:         "flat chest",
  very_small:   "very small breasts",
  small:        "small breasts",
  small_medium: "small breasts",
  medium:       "medium breasts",
  full:         "large breasts",
  large:        "large breasts",
  very_large:   "very large breasts",
  heavy_bust:   "huge breasts",
  massive_bust: "gigantic breasts",
};

// ── Prompt assembly v2 ────────────────────────────────────────────
/*
  buildPrompt — v2
  Integrates sd_morphology data from race.sd_morphology:

  For non-human races (face_override: true):
    - Injects emphasis_tags early (weighted tags like "(full reptilian head:1.4)")
    - Skips standard face/lip/nose pools
    - Injects head_tags, body_tags, limb_tags, appendage_tags, eye_tags from morphology

  For all races:
    - body_tags and limb_tags are always injected if present (adds missing anatomy)
    - appendage_tags handle tails/wings/lower body forms with proper weights

  Tag injection order:
    1. Quality
    2. Style + class flavor
    3. Subject / gender
    4. Race label + emphasis_tags (weighted, for non-human morphology)
    5. Head / face (morphology head_tags OR standard face pool)
    6. Eye tags (morphology eye_tags OR standard eye pool)
    7. Hair (morphology hair_override OR standard pool)
    8. Skin / surface
    9. Body (standard body + morphology body_tags + limb_tags)
    10. Class / archetype
    11. Appendages (tail, wings, special lower body + appendage_tags)
    12. Markings
    13. Detail bias
    14. Alignment effects
    15. Gear / outfit
    16. Weapon
    17. Pose
    18. Background
    19. Embeds
*/
/* ════════════════════════════════════════════════════════════════
   buildPrompt — ATTENTION : cette fonction a DEUX phases.

   PHASE 1 (jusqu'au marqueur "FINAL ASSEMBLY") construit un tableau
   `tags[]` qui N'ALIMENTE PAS la sortie. Il est conserve uniquement
   parce qu'il declare des variables (app, cls, race, gear, scene,
   morph, compoTags, poseBodyTags...) dont la phase 2 depend.
   -> Modifier un `tags.push()` ici N'A AUCUN EFFET sur le prompt.

   PHASE 2 (apres "FINAL ASSEMBLY") reconstruit tout en blocs b0..b5
   et c'est ELLE qui est retournee.
   -> C'est ICI qu'il faut intervenir pour changer le prompt.
   ════════════════════════════════════════════════════════════════ */
/* Certains tags d'expression sont des emoticones : leurs parentheses ont
   une signification syntaxique dans un prompt SD et doivent etre echappees,
   et leurs underscores font partie du symbole (^_^ n'est pas ^ ^). */
const EMOTICON_ESCAPE = new Set([";)", ">:)", ">:(", ";(", ">;)"]);
/* Danbooru disambiguates homonyms with parentheses — `bow (weapon)` vs the
   hair bow. Those parentheses are syntax in an SD prompt and must be
   escaped, otherwise they open a weighting group. */
const PAREN_TAG = /\([^)]*\)/;
const EMOTICON_RAW = /^[:;=><\^|+*@_3dopqtix|\\\/-]{1,7}$/;

function normalizeTagForPrompt(tag) {
  if (EMOTICON_ESCAPE.has(tag)) return tag.replace(/([()])/g, "\\$1");
  if (PAREN_TAG.test(tag))
    return tag.replace(/_/g, " ").replace(/([()])/g, "\\$1");
  if (EMOTICON_RAW.test(tag))   return tag;      // underscore preserve
  return tag.replace(/_/g, " ");
}

/* ── TIRAGES MEMORISES ──────────────────────────────────────────────
   Plusieurs tags sont choisis au moment de CONSTRUIRE le prompt et non
   au moment de generer : ton de tenue, palette d'alignement, prise en
   main de l'arme, ton de decor, details de classe. Retires a chaque
   appel, ils changeaient meme sans regeneration — et echappaient donc
   aux verrous. On memorise le resultat, invalide seulement quand la
   famille correspondante est effectivement rejouee. */
function stickyPick(key, list) {
  if (!list || !list.length) return null;
  state.ui.promptRolls = state.ui.promptRolls || {};
  const cur = state.ui.promptRolls[key];
  if (cur !== undefined && list.includes(cur)) return cur;
  const v = pickRandom(list);
  state.ui.promptRolls[key] = v;
  return v;
}

function stickyPickFew(key, list, count) {
  if (!list || !list.length) return [];
  state.ui.promptRolls = state.ui.promptRolls || {};
  const cur = state.ui.promptRolls[key];
  if (Array.isArray(cur) && cur.every(t => list.includes(t))) return cur;
  const v = pickFew(list, count);
  state.ui.promptRolls[key] = v;
  return v;
}

/* Oublie les tirages d'une famille : appele quand elle est regeneree. */
function clearRolls(prefix) {
  const r = state.ui.promptRolls || {};
  Object.keys(r).forEach(k => { if (k.startsWith(prefix)) delete r[k]; });
}

function buildPrompt() {
  // Cadrages "difficiles" : dupliques en tete de prompt ET pres de la pose,
  // car SD les rate souvent sans renfort. Les autres ne vont qu'en tete.
  const HARD_ANGLES = new Set([
    "from below", "from behind", "worm's-eye view", "bird's-eye view",
    "dutch angle", "from above", "upside-down", "foreshortening",
    "overhead shot", "low angle", "high angle",
  ]);

  // Familles de composition a extraire de la pose pour les remonter en tete.
  const COMPO_FAMILIES = new Set(["view_horizontal", "view_vertical", "framing"]);
  const race = currentRace();
  const cls  = NO_CLASS;
  if (!race || !cls) return "";

  const app    = state.ui.generatedAppearance;
  const gear   = state.ui.generatedGear;
  const scene  = state.ui.generatedScene;
  if (!app) return "";
  // On separe les tags de composition du reste de la pose.
  const compoTags = [];
  const poseBodyTags = [];
  if (scene?.pose?._parts) {
    scene.pose._parts.forEach(p => {
      const tag = normalizeTagForPrompt(p.tag);
      if (COMPO_FAMILIES.has(p.family)) compoTags.push(tag);
      else poseBodyTags.push(tag);
    });
  } else if (scene?.pose) {
    // Filet de securite si _parts absent : on garde tout dans le corps.
    (scene.pose.tags || []).forEach(t => poseBodyTags.push(normalizeTagForPrompt(t)));
  }

  const morph = app.morphology;
  const tags  = [];

  // ── 1. Quality tags ──
  if (state.ui.includeQualityTags) {
    const preset = resolvePreset(state.ui.qualityPreset);
    tags.push(...preset);
  }

  // ── 2. Style tags — RETIRE (tags inexistants chez Danbooru) ──

  // ── 3. Subject / gender ──
  // For male: inject weighted anchor + masculinity reinforcers immediately.
  // Illustrious is heavily female-biased — a single "1boy" is routinely overridden
  // by downstream tags like lips/lashes/hair. We lock gender early and hard.
  const isMale   = state.ui.gender === "male";
  const isFemale = state.ui.gender === "female";
  if (isMale) {
    tags.push("(1boy:1.4)", "male", "man", "masculine");
  } else if (isFemale) {
    tags.push("1girl");
  } else {
    tags.push("1person", "androgynous");
  }

  // ── 4. Race label + morphology emphasis tags ──
  if (state.ui.includeRaceTags) {
    if (race.mge_tag) tags.push(race.mge_tag);

    // Emphasis tags are injected immediately after race label — they anchor the model
    // to non-human morphology before any other face/body tags appear.
    // These are pre-weighted strings like "(full reptilian head:1.4)" — injected as-is.
    // When a manual skin override is active, filter out skin-related emphasis_tags
    // to avoid double-injection (e.g. "(green skin:1.2)" + "light_beige skin").
    if (morph?.emphasis_tags?.length) {
      const hasManualSkin = state.ui.appearanceMode === "manual" && state.ui.overrideSkinColor;
      const skinKeywords  = ["skin", "complexion", "scale", "fur", "bark", "feather", "hide"];
      morph.emphasis_tags
        .filter(t => !hasManualSkin || !skinKeywords.some(k => t.toLowerCase().includes(k)))
        .forEach(t => tags.push(t));
    } else {
      // Standard race tags for human-like races
      const raceTags = race.tags?.slice(0, 2) || [];
      raceTags.forEach(t => tags.push(t.replace(/_/g, " ")));
    }
  }

  // ── 5. Class / archetype ──
  tags.push(cls.label.toLowerCase());
  if (state.ui.selectedArchetype) tags.push(state.ui.selectedArchetype.replace(/_/g, " "));

  // ── 6. Head / face ──
  if (morph?.face_override && morph.head_tags?.length) {
    // Non-human: inject all head_tags (these are SD-ready anatomy strings)
    morph.head_tags.forEach(t => tags.push(t));

    // The faceShape picked from anatomy_bias is also a SD multi-word string for non-humans
    if (app.face.shape) tags.push(app.face.shape);

    // Expression still applies
    if (app.face.expression && app.face.expression !== "neutral") {
      tags.push(app.face.expression.replace(/_/g, " "));
    }
  } else {
    // Standard humanoid face
    // If face_shape is a multi-word SD string (contains comma or space), inject as-is.
    // Simple tokens like "oval", "heavy_jaw" get " face" appended as before.
    const rawShape = app.face.shape.replace(/_/g, " ");
    tags.push(rawShape);

    if (app.face.expression && app.face.expression !== "neutral") {
      tags.push(app.face.expression.replace(/_/g, " "));
    }

    // Lip shapes — filtered for males: skip heavily feminine options
    if (app.face.lipShape) {
      const femineLips = new Set([
        "soft lips","plush lips","full lips","soft full lips",
        "heart shaped lips","bow shaped lips","heavy lower lip","delicate lips"
      ]);
      if (isMale && femineLips.has(app.face.lipShape.replace(/_/g, " "))) {
        tags.push("thin lips");
      } else {
        tags.push(app.face.lipShape.replace(/_/g, " "));
      }
    }

    // Ears — only for standard humanoids (non-humans have ears in head_tags)
    if (app.face.earType && app.face.earType !== "human_rounded") {
      tags.push(app.face.earType.replace(/_/g, " "));
    }
  }

  // ── 7. Eyes ──
  if (morph?.eye_tags?.length) {
    // Non-human: use morphology eye tags (e.g. "amber slit pupils, reptilian eyes")
    morph.eye_tags.forEach(t => tags.push(t));
  } else {
    // Standard eye pool
    tags.push(app.face.eyeShape.replace(/_/g, " ") + " eyes");
    tags.push(app.face.eyeColor.replace(/_/g, " ") + " eyes");
  }

  // Lashes and brows — skip lashes entirely for males (dramatic lashes = feminine read)
  if (!morph?.face_override) {
    if (!isMale && app.face.lashes && app.face.lashes !== "short lashes" && app.face.lashes !== "natural lashes") {
      tags.push(app.face.lashes.replace(/_/g, " "));
    }
    if (app.face.brow && app.face.brow !== "natural brows") {
      // For males, prefer thick/heavy brows over delicate ones
      const femineBrows = new Set(["delicate brows","thin eyebrows","high arched brows"]);
      const browTag = app.face.brow.replace(/_/g, " ");
      if (isMale && femineBrows.has(browTag)) {
        tags.push("thick eyebrows");
      } else {
        tags.push(browTag);
      }
    }
  }

  // ── 8. Hair ──
  if (morph?.hair_override) {
    // Non-human hair override — inject as-is (may contain weights like "(no hair:1.4)")
    // Split on comma to inject as separate tags
    morph.hair_override.split(",").map(t => t.trim()).filter(Boolean).forEach(t => tags.push(t));
  } else {
    // Standard hair
    tags.push(app.hair.style.replace(/_/g, " "));
    if (app.hair.color && app.hair.color !== "none") {
      tags.push(app.hair.color.replace(/_/g, " ") + " hair");
    }
    if (app.hair.bang && app.hair.bang !== "no bangs" && app.hair.bang !== "no_bangs") {
      tags.push(app.hair.bang.replace(/_/g, " "));
    }
  }

  // ── 9. Skin / surface ──
  // For non-humans, skin_colors and skin_textures from the race are already SD-ready strings
  // (e.g. "bronze scales", "fine overlapping scales, polished")
  if (app.skin.color && app.skin.color !== "none") {
    const isManualSkin = state.ui.appearanceMode === "manual" && state.ui.overrideSkinColor;
    // Manual override: always append " skin" — user picked a specific colour like "bark_brown"
    // and expects "bark_brown skin" in the prompt, even on a non-human race.
    // Auto: skip " skin" suffix only for textures that are already SD-ready surface strings
    // (scales, fur, bark, feathers) which describe material rather than just colour.
    const isRawSurface = !isManualSkin && (
      morph?.face_override ||
      app.skin.color.includes("scale") || app.skin.color.includes("fur") ||
      app.skin.color.includes("bark")  || app.skin.color.includes("feather")
    );
    const skinTag = isRawSurface
      ? app.skin.color
      : app.skin.color.replace(/_/g, " ") + " skin";
    tags.push(skinTag);
  }
  if (app.skin.texture && app.skin.texture !== "smooth") {
    tags.push(app.skin.texture.replace(/_/g, " "));
  }

  // ── 10. Body ──
  tags.push(app.body.height.replace(/_/g, " "));
  tags.push(app.body.build.replace(/_/g, " "));

  // Male body anchor — injected alongside build to reinforce gender at the anatomy level
  if (isMale) {
    tags.push("male body", "masculine physique");
  }

  if (state.ui.gender !== "male" && app.body.chest) {
    const chestTag = CHEST_SIZE_TAGS[app.body.chest] || (app.body.chest.replace(/_/g, " ") + " breasts");
    if (chestTag !== "flat chest") tags.push(chestTag);
  }

  // Facial hair
  if (app.facialHair && app.facialHair !== "clean_shaven") {
    tags.push(app.facialHair.replace(/_/g, " "));
  }

  // Morphology body_tags — add full body scale/fur/bark coverage descriptors
  // When a manual skin override is active, skip body_tags that reference skin colour
  // (e.g. "(green skin:1.2)") to avoid conflicting with the user's explicit choice.
  if (morph?.body_tags?.length) {
    const hasManualSkin = state.ui.appearanceMode === "manual" && state.ui.overrideSkinColor;
    const skinKeywords  = ["skin", "complexion", "scale", "fur", "bark", "feather", "hide"];
    morph.body_tags
      .filter(t => !hasManualSkin || !skinKeywords.some(k => t.toLowerCase().includes(k)))
      .forEach(t => tags.push(t));
  }

  // Morphology limb_tags — clawed hands, digitigrade legs, etc.
  if (morph?.limb_tags?.length) {
    morph.limb_tags.forEach(t => tags.push(t));
  }

  // ── 11. Appendages (horns, tail, wings, special lower body) ──
  if (state.ui.includeRaceTags) {
    if (app.specialTraits.horns)     tags.push(app.specialTraits.horns.replace(/_/g, " "));
    if (app.specialTraits.tail)      tags.push(app.specialTraits.tail.replace(/_/g, " "));
    if (app.specialTraits.wings)     tags.push(app.specialTraits.wings.replace(/_/g, " "));
    if (app.specialTraits.appendages) tags.push(app.specialTraits.appendages.replace(/_/g, " "));
  }

  // Morphology appendage_tags — weighted versions of the above
  if (morph?.appendage_tags?.length) {
    morph.appendage_tags.forEach(t => tags.push(t));
  }

  // ── 12. Markings ──
  if (app.face.marking && app.face.marking !== "none") {
    tags.push(app.face.marking.replace(/_/g, " "));
  }

  // ── 13. Class detail bias ──
  if (app.detailBias.length > 0) {
    const pick = pickFew(app.detailBias, Math.min(2, app.detailBias.length));
    pick.forEach(t => tags.push(t.replace(/_/g, " ")));
  }

  // ── 14. Alignment effects ──

  // ── 15. Outfit / gear ──
  if (state.ui.gearMode === "none") {
    tags.push("naked");
  } else if (gear) {
    const gTags = gear.tags || [];
    gTags.forEach(t => tags.push(t.replace(/_/g, " ")));
    if (gear.tone?.length) tags.push(pickRandom(gear.tone).replace(/_/g, " ") + " tone");
  }

  // ── 16. Weapon ──

  // ── 17. Pose — always injected when set (toggle removed in step 05) ──
  if (scene?.pose) {
    const pTags = scene.pose.tags || [];
    pTags.forEach(t => tags.push(t.replace(/_/g, " ")));
  }

  // ── 18. Background — always injected when set ──
  if (scene?.background) {
    const bTags = scene.background.tags || [];
    bTags.forEach(t => tags.push(t.replace(/_/g, " ")));
    if (scene.background.tone?.length) tags.push(pickRandom(scene.background.tone).replace(/_/g, " "));
  }

  // ── 19. Embeds — formatted as <embed:keyword> ──
  if (state.ui.embedEnabled && state.ui.embedInput.trim()) {
    const embeds = normalizeEmbedList(state.ui.embedInput);
    embeds.forEach(e => tags.push(`<embed:${e.trim()}>`));
  }

  // ─────────────────────────────────────────────────────────────────
  // FINAL ASSEMBLY — grouped into semantic blocks separated by newlines
  // Each block ends with ", \n" for readability (SD ignores newlines).
  // Block order:
  //   [0] embeds        <embed:x>, <embed:y>
  //   [1] quality       masterpiece, best quality …
  //   [2] character     solo, 1girl/1boy, race, face, hair, skin, body
  //   [3] equipment     class, archetype, alignment, outfit, weapon
  //   [4] pose          pose tags
  //   [5] background    background tags
  // ─────────────────────────────────────────────────────────────────

  // Helper: dedupe within a block
  function dedupe(arr) {
    const seen = new Set();
    return arr.map(t => t.trim()).filter(t => t.length > 0 && !seen.has(t) && seen.add(t));
  }

  // Split tags into blocks based on the insertion order markers we set
  // We rebuild the blocks explicitly from the existing tags array sections.
  // Since tags[] is ordered, we know which groups are which:

  // ── Rebuild blocks explicitly ──

  // [0] EMBEDS — extracted from end of tags (they were pushed last)
  const embedTags  = tags.filter(t => t.startsWith("<embed:"));
  const nonEmbeds  = tags.filter(t => !t.startsWith("<embed:"));

  // [1] QUALITY + STYLE — first N tags before gender anchor
  const qualityTags = [];
  const charTags    = [];
  const equipTags   = [];
  const poseTags    = [];
  const bgTags      = [];

  // We use marker comments in the tags array to split sections.
  // Instead, rebuild cleanly by re-running each section into its own bucket:

  // Re-partition nonEmbeds by rebuild order:
  // quality+style: up to and not including gender tag
  // char: gender through markings+detailBias+alignmentEffects (but NOT gear/weapon/pose/bg)
  // equip: class+archetype (we need to separate class from char block)
  // Actually the cleanest approach: re-collect from source state, don't re-parse tags[].

  // ── BLOCK 0: Embeds ──
  const block0 = embedTags;

  // ── BLOCK 1: Quality + Style ──
  const b1 = [];
  if (state.ui.includeQualityTags) {
    b1.push(...resolvePreset(state.ui.qualityPreset));
  }
  // Bloc STYLE retire : "rpg character art", "character illustration" et
  // "detailed fantasy art" n'existent pas chez Danbooru (3 tags sur 4).
  // Le style releve desormais du preset de qualite.

  // ── BLOCK 2: Character ──
  const b2 = [];
  // Comptage de personnages. 'solo' est faux des qu'un partenaire faceless
  // est present : on utilise alors 'solo focus' (un sujet principal, une
  // autre presence secondaire).
  const _poseTags = (scene?.pose?.parts || []).map(p => p.tag)
    .concat(scene?.pose?.tags || []);
  const _hasFaceless = _poseTags.some(t =>
    t === "faceless male" || t === "faceless female" || t === "faceless");
  b2.push(_hasFaceless ? "solo focus" : "solo");
  if (isMale)        b2.push("(1boy:1.4)", "male", "masculine");
  else if (isFemale) b2.push("1girl");
  else               b2.push("1person", "androgynous");
  // Cadrage en tete : place juste apres le gender anchor, avant l'apparence.
  compoTags.forEach(t => b2.push(t));
  /* Les tags de cadrage sont places tot (ils portent plus) mais relevent
     LOGIQUEMENT de la pose : on les memorise pour la couleur et le verrou. */
  state.ui.lastCompoTags = [...compoTags];
  /* Les tags de cadrage sont places tot dans le prompt (ils portent plus),
     mais ils appartiennent LOGIQUEMENT a la pose. On les memorise pour que
     l'affichage et le verrou les rattachent a la bonne famille, ou qu'ils
     se trouvent. */
  state.ui.lastCompoTags = [...compoTags];

  // race
  if (state.ui.includeRaceTags) {
    // Le nom de race n'est injecte que s'il existe vraiment comme tag
    // Danbooru (champ inject_label de races.json).
    /* Le nom MGE est injecte tel quel : il fonctionne si le LoRA MGE est
       charge, et se decompose sans nuire dans le cas contraire. */
    if (race.mge_tag) b2.push(race.mge_tag);
    if (morph?.emphasis_tags?.length) {
      const hasManualSkin = state.ui.appearanceMode === "manual" && state.ui.overrideSkinColor;
      const skinKW = ["skin","complexion","scale","fur","bark","feather","hide"];
      morph.emphasis_tags
        .filter(t => !hasManualSkin || !skinKW.some(k => t.toLowerCase().includes(k)))
        .forEach(t => b2.push(t));
    } else {
      (race.tags || []).slice(0, 2).forEach(t => b2.push(t.replace(/_/g, " ")));
    }
  }

  // face
  // Les head_tags sont desormais des tags Danbooru verifies : on les
  // pousse pour TOUTES les races, pas seulement celles a face_override.
  if (morph?.head_tags?.length) {
    morph.head_tags.forEach(t => b2.push(t));
  }
  {
    // Structure de visage (volume + age) : tag complet, aucun suffixe.
    const rawShape = (app.face.shape || "").replace(/_/g, " ").trim();
    if (rawShape) b2.push(rawShape);

    // Tag d'age. Le verrou garantit qu'il ne cotoie jamais du NSFW.
    const ageTag = { younger: "younger", child: "child" }[state.ui.ageBracket];
    if (ageTag) b2.push(ageTag);

    if (app.face.expression && app.face.expression !== "neutral")
      b2.push(app.face.expression.replace(/_/g, " "));
    if (app.face.lipShape) {
      const femLips = new Set(["soft lips","plush lips","full lips","soft full lips","heart shaped lips","bow shaped lips","heavy lower lip","delicate lips"]);
      b2.push(isMale && femLips.has(app.face.lipShape.replace(/_/g, " ")) ? "thin lips" : app.face.lipShape.replace(/_/g, " "));
    }
    if (app.face.earType && app.face.earType !== "human_rounded")
      b2.push(app.face.earType.replace(/_/g, " "));
  }

  // eyes
  if (morph?.eye_tags?.length) {
    morph.eye_tags.forEach(t => b2.push(t));
  } else {
    // Valeurs deja completes (tsurime, slit pupils, blue eyes...) :
    // aucun suffixe, sinon on obtiendrait "blue eyes eyes".
    b2.push(app.face.eyeShape.replace(/_/g, " "));
    b2.push(app.face.eyeColor.replace(/_/g, " "));
  }
  if (!morph?.face_override) {
    if (!isMale && app.face.lashes && !["short lashes","natural lashes"].includes(app.face.lashes.replace(/_/g, " ")))
      b2.push(app.face.lashes.replace(/_/g, " "));
    if (app.face.brow && app.face.brow !== "natural brows") {
      const femBrows = new Set(["delicate brows","thin eyebrows","high arched brows"]);
      const browTag = app.face.brow.replace(/_/g, " ");
      b2.push(isMale && femBrows.has(browTag) ? "thick eyebrows" : browTag);
    }
  }

  // hair
  if (morph?.hair_override) {
    morph.hair_override.split(",").map(t => t.trim()).filter(Boolean).forEach(t => b2.push(t));
  } else {
    b2.push(app.hair.style.replace(/_/g, " "));
    if (app.hair.color && app.hair.color !== "none")
      b2.push(app.hair.color.replace(/_/g, " ") + " hair");
    if (app.hair.bang && !["no bangs","no_bangs"].includes(app.hair.bang))
      b2.push(app.hair.bang.replace(/_/g, " "));
  }

  // skin
  if (app.skin.color && app.skin.color !== "none") {
    // Les valeurs de peau sont deja des tags complets ("pale skin",
    // "warm dark skin", "green scales", "brown body fur") : on n'ajoute
    // " skin" que si le tag ne porte pas deja son propre substantif.
    const rawSkin = app.skin.color.replace(/_/g, " ");
    const selfContained = /\b(skin|scales|fur|feathers|hide|bark)\b/.test(rawSkin);
    b2.push(selfContained ? rawSkin : rawSkin + " skin");
  }
  if (app.skin.texture && app.skin.texture !== "smooth")
    b2.push(app.skin.texture.replace(/_/g, " "));

  // body
  b2.push(app.body.height.replace(/_/g, " "));
  b2.push(app.body.build.replace(/_/g, " "));
  if (isMale) { b2.push("male body", "masculine physique"); }
  if (state.ui.gender !== "male" && app.body.chest) {
    const chestTag = CHEST_SIZE_TAGS[app.body.chest] || (app.body.chest.replace(/_/g, " ") + " breasts");
    if (chestTag !== "flat chest") b2.push(chestTag);
  }
  if (app.facialHair && app.facialHair !== "clean_shaven")
    b2.push(app.facialHair.replace(/_/g, " "));

  // morphology body/limb
  if (morph?.body_tags?.length) {
    const hasManualSkin = state.ui.appearanceMode === "manual" && state.ui.overrideSkinColor;
    const skinKW = ["skin","complexion","scale","fur","bark","feather","hide"];
    morph.body_tags.filter(t => !hasManualSkin || !skinKW.some(k => t.toLowerCase().includes(k))).forEach(t => b2.push(t));
  }
  if (morph?.limb_tags?.length) morph.limb_tags.forEach(t => b2.push(t));

  // appendages + markings
  if (state.ui.includeRaceTags) {
    if (app.specialTraits.horns)      b2.push(app.specialTraits.horns.replace(/_/g, " "));
    if (app.specialTraits.tail)       b2.push(app.specialTraits.tail.replace(/_/g, " "));
    if (app.specialTraits.wings)      b2.push(app.specialTraits.wings.replace(/_/g, " "));
    if (app.specialTraits.appendages) b2.push(app.specialTraits.appendages.replace(/_/g, " "));
  }
  if (morph?.appendage_tags?.length) morph.appendage_tags.forEach(t => b2.push(t));
  if (app.face.marking && app.face.marking !== "none")
    b2.push(app.face.marking.replace(/_/g, " "));

  // Surface details — injected after core markings
  const surf2 = app.surface;
  if (surf2) {
    if (surf2.glowEffect)       b2.push(surf2.glowEffect.replace(/_/g, " "));
    if (surf2.fantasyMarkings)  b2.push(surf2.fantasyMarkings.replace(/_/g, " "));
    if (surf2.faceScar)         b2.push(surf2.faceScar.replace(/_/g, " "));
    if (surf2.bodyScar)         b2.push(surf2.bodyScar.replace(/_/g, " "));
    if (surf2.tattooStyle) {
      b2.push(surf2.tattooStyle.replace(/_/g, " "));
      if (surf2.tattooPlacement) b2.push(surf2.tattooPlacement.replace(/_/g, " "));
    }
  }

  // ── BLOCK 3: Equipment (class + archetype + alignment + outfit + weapon) ──
  const b3 = [];
  // Le nom de classe n'est injecte que s'il existe comme tag Danbooru
  // (6 sur 32). L'identite visuelle est portee par sd_signature, une
  // combinaison de 2-3 tags reels propre a chaque classe.
  if (cls.inject_label !== false) b3.push(cls.label.toLowerCase());
  (cls.sd_signature || []).forEach(t => b3.push(t));
  if (state.ui.selectedArchetype) b3.push(state.ui.selectedArchetype.replace(/_/g, " "));

  // detail bias
  if (app.detailBias.length > 0) {
    stickyPickFew("gear_detail", app.detailBias, Math.min(2, app.detailBias.length))
      .forEach(t => b3.push(t.replace(/_/g, " ")));
  }

  // alignment

  // outfit
  if (state.ui.gearMode === "none") {
    b3.push("naked");
  } else if (gear) {
    (gear.tags || []).forEach(t => b3.push(t.replace(/_/g, " ")));
    const _gt = stickyPick("gear_tone", gear.tone);
    if (_gt) b3.push(_gt.replace(/_/g, " ") + " tone");
  }

  // weapon

  // ── BLOCK 4: Pose ──
  // Le corps de la pose, plus une reprise des SEULS angles difficiles
  // (renfort pour aider SD sur les cadrages complexes).
  const b4 = [];
  poseBodyTags.forEach(t => b4.push(t));
  compoTags.filter(t => HARD_ANGLES.has(t)).forEach(t => b4.push(t));

  // ── BLOCK 5: Background ──
  const b5 = [];
  if (scene?.background) {
    const bTags = scene.background.tags || [];
    bTags.forEach((t, i) => {
      const clean = t.replace(/_/g, " ");
      // First tag gets " background" suffix
      b5.push(i === 0 ? clean + " background" : clean);
    });
    const _bt = stickyPick("bg_tone", scene.background.tone);
    if (_bt) b5.push(_bt.replace(/_/g, " "));
  }

  // ── Dedupe each block, then join with ", \n" between blocks ──
  /* Les blocs vides sont retires : l'index d'affichage ne correspond donc
     PAS a l'index de construction. On memorise la categorie de chaque bloc
     effectivement emis, sinon couleurs et verrous se decalent. */
  const CATS = ["embeds", "quality", "appearance", "equipment", "pose", "background"];
  const raw   = [block0, b1, b2, b3, b4, b5].map(dedupe);
  const kept  = [];
  const blocks = [];
  raw.forEach((b, i) => { if (b.length) { blocks.push(b); kept.push(CATS[i]); } });
  state.ui.lastBlockCats = kept;
  return blocks.map(b => b.join(", ")).join(",\n");
}

// ── Step navigation ───────────────────────────────────────────────
function goToStep(step) {
  const idx = STEP_ORDER.indexOf(step);
  if (idx < 0) return;

  state.ui.currentStep = step;

  // Update wizard nav
  dom.wizardSteps.forEach((btn, i) => {
    const s  = btn.dataset.step;
    const si = STEP_ORDER.indexOf(s);
    btn.classList.remove("active", "done", "locked");
    if (s === step)  btn.classList.add("active");
    else if (si < idx) btn.classList.add("done");
    else if (si > state.ui.maxUnlockedStepIndex) btn.classList.add("locked");
    btn.disabled = (si > state.ui.maxUnlockedStepIndex && s !== step);
  });

  // Update panels
  dom.stepPanels.forEach(p => {
    p.classList.toggle("active", p.dataset.stepPanel === step);
  });

  // Update header title
  const labels = {
    identity:   "IDENTITY FORGE",
    appearance: "APPEARANCE",
    gear:       "EQUIPMENT",
    scene:      "SCENE SETUP",
    prompt:     "PROMPT OPTIONS",
    summary:    "SUMMARY",
    output:     "GENERATED PROMPT",
  };
  if (dom.workspaceTitle) dom.workspaceTitle.textContent = labels[step] || step.toUpperCase();

  // Update primary button
  updatePrimaryButton(step);

  // Step-specific side effects
  if (step === "appearance") refreshAppearancePreview();
  if (step === "gear")       refreshGearPreview();
  if (step === "summary")    refreshSummary();
  if (step === "scene")      refreshScenePreview();

  // Button visibility per step
  updateFooterButtons(step);
}

// ── Footer button visibility ──────────────────────────────────────
function updateFooterButtons(step) {
  const isOutput = step === "output";
  // COPY: only on output
  if (dom.copyButton) dom.copyButton.style.display = isOutput ? "inline-flex" : "none";
  // SAVE CHARACTER: only on output
  if (dom.saveCharacterButton) dom.saveCharacterButton.style.display = isOutput ? "inline-flex" : "none";
  // REGENERATE: only on output
  if (dom.regenerateButton) dom.regenerateButton.style.display =
    (isOutput && state.ui.hasGenerated) ? "inline-flex" : "none";

  // REROLL: on steps 01-05, not on summary or output
  const rerollSteps = ["identity","appearance","gear","scene","prompt"];
  const showReroll = rerollSteps.includes(step);
  if (dom.rerollStepButton) {
    dom.rerollStepButton.style.display = showReroll ? "inline-flex" : "none";
    // Label changes per step
    const labels = {
      identity:   "RANDOM IDENTITY",
      appearance: "REROLL LOOK",
      gear:       "REROLL GEAR",
      scene:      "REROLL SCENE",
      prompt:     "REROLL OPTIONS",
    };
    dom.rerollStepButton.textContent = labels[step] || "REROLL";
  }
}

function unlockStep(step) {
  const idx = STEP_ORDER.indexOf(step);
  if (idx > state.ui.maxUnlockedStepIndex) state.ui.maxUnlockedStepIndex = idx;
  dom.wizardSteps.forEach(btn => {
    const si = STEP_ORDER.indexOf(btn.dataset.step);
    if (si <= state.ui.maxUnlockedStepIndex) btn.disabled = false;
  });
}

function updatePrimaryButton(step) {
  const btn = dom.primaryActionButton;
  if (!btn) return;
  if (step === "summary") {
    btn.textContent = "GENERATE";
  } else if (step === "output") {
    btn.textContent = "BACK";
  } else {
    btn.textContent = "CONFIRM";
  }
}

// ── Step confirmations ────────────────────────────────────────────
function confirmCurrentStep() {
  const step = state.ui.currentStep;

  if (step === "identity") {
    if (!hasSubject()) {
      setStatus("SELECT RACE & CLASS FIRST", true); return;
    }
    // Clear downstream state — identity changed, everything must be re-rolled
    state.ui.generatedAppearance = null;
    state.ui.generatedGear       = null;
    state.ui.generatedWeapon     = null;
    state.ui.generatedScene      = null;
    state.ui.promptLocks         = {};
    state.ui.promptRolls = {};
    unlockStep("appearance");
    goToStep("appearance");

  } else if (step === "appearance") {
    // Reuse existing appearance if REROLL was already called — don't re-roll on CONFIRM
    if (!state.ui.generatedAppearance) {
      state.ui.generatedAppearance = generateAppearance(true);
    }
    if (!state.ui.generatedAppearance) { setStatus("APPEARANCE ERROR", true); return; }
    // Clear downstream state so gear/scene get a fresh roll on their own steps
    state.ui.generatedGear   = null;
    state.ui.generatedWeapon = null;
    state.ui.generatedScene  = null;
    state.ui.promptLocks         = {};
    state.ui.promptRolls = {};
    unlockStep("gear");
    goToStep("gear");

  } else if (step === "gear") {
    // Reuse existing gear if REROLL was already called
    if (!state.ui.generatedGear) generateGear();
    // Clear scene so it gets a fresh roll on its step
    state.ui.generatedScene = null;
    unlockStep("scene");
    goToStep("scene");

  } else if (step === "scene") {
    // Reuse existing scene if REROLL was already called
    if (!state.ui.generatedScene) generateScene();
    unlockStep("prompt");
    goToStep("prompt");

  } else if (step === "prompt") {
    syncPromptOptions();
    unlockStep("summary");
    goToStep("summary");

  } else if (step === "summary") {
    doGenerate();

  } else if (step === "output") {
    goToStep("summary");
  }
}

function doGenerate() {
  if (!hasSubject()) {
    setStatus("NO CHARACTER CONFIGURED", true); return;
  }

  // Ensure we have fresh appearance/gear/scene
  if (!state.ui.generatedAppearance) state.ui.generatedAppearance = generateAppearance(true);
  if (!state.ui.generatedGear)       generateGear();
  if (!state.ui.generatedScene)      generateScene();

  const prompt = buildPrompt();
  if (!prompt) { setStatus("GENERATION ERROR", true); return; }

  renderPromptOutput(prompt);
  state.ui.hasGenerated = true;

  unlockStep("output");
  goToStep("output"); // updateFooterButtons called inside goToStep
  setStatus("PROMPT GENERATED");
}

function doRegenerate() {
  /* Ne relance que les familles NON verrouillees. Un clic sur un tag
     verrouille sa famille : c'est ce qui permet de garder un personnage
     et de ne rejouer que sa pose, sa tenue ou son decor. */
  const L = state.ui.promptLocks || {};

  if (!L.appearance) { state.ui.generatedAppearance = generateAppearance(true); clearRolls("align_"); }
  if (!L.equipment)  { generateGear(); clearRolls("gear_"); }
  if (!L.pose || !L.background) {
    const keptPose = L.pose ? state.ui.generatedScene?.pose : null;
    const keptBg   = L.background ? state.ui.generatedScene?.background : null;
    generateScene();
    if (keptPose) state.ui.generatedScene.pose = keptPose;
    if (keptBg)   state.ui.generatedScene.background = keptBg;
    if (!L.background) clearRolls("bg_");
  }

  const prompt = buildPrompt();
  renderPromptOutput(prompt);
  /* On passe l'intitule a refreshLockStatus plutot que d'appeler
     setStatus, qui remplacerait les pastilles par du texte. */
  refreshLockStatus("REGENERATED");
}

function doRerollStep() {
  const step = state.ui.currentStep;
  if (step === "identity") {
    // Random race + class + gender, preserve alignment slider
    randomSubject();
    const genders = ["female","male","androgynous"];
    state.ui.gender = pickRandom(genders);
    syncGenderButtons(state.ui.gender);
    updateGenderConditionalFields();
    refreshAppearancePreview();
    setStatus("IDENTITY REROLLED");
  } else if (step === "appearance") {
    state.ui.generatedAppearance = generateAppearance(true);
    renderAppearancePreview(state.ui.generatedAppearance);
    setStatus("LOOK REROLLED");
  } else if (step === "gear") {
    generateGear();
    refreshGearPreview();
    setStatus("GEAR REROLLED");
  } else if (step === "scene") {
    generateScene();
    refreshScenePreview();
    setStatus("SCENE REROLLED");
  } else if (step === "prompt") {
    // Nothing to reroll on prompt options — toggle random quality preset
    // Uniquement les presets INTEGRES : un preset perso vise un modele
    // precis, le tirer au hasard n'aurait pas de sens.
    const presets = Object.keys(QUALITY_PRESETS).filter(k => k !== "None");
    state.ui.qualityPreset = pickRandom(presets);
    if (dom.qualityPresetSelect) dom.qualityPresetSelect.value = state.ui.qualityPreset;
    setStatus("OPTIONS REROLLED");
  }
}

/* Tire un sujet au hasard. Une fois sur quatre on compose une chimere
   plutot que de piocher dans le catalogue : sinon le mode ne sort jamais
   en aleatoire. */
function randomSubject() {
  const all = allSpecies();
  if (all.length && Math.random() < 0.75) {
    selectSpecies(pickRandom(all).id);
    return;
  }
  Object.entries(CHIMERA_SLOTS).forEach(([slot, traitKey]) => {
    const pool = chimeraPool(traitKey);
    state.ui.chimera[slot] = (pool.length && Math.random() < 0.6) ? pickRandom(pool) : "";
  });
  state.ui.chimera.anthro = pickRandom(["kemonomimi","monster","monster","anthro","aberration"]);
  state.ui.speciesMode = "chimera";
  buildChimeraSlots();
  setAnthro(state.ui.chimera.anthro);
}

function doRandomBuild() {
  randomSubject();
  // Random gender
  const genders = ["female", "male", "androgynous"];
  state.ui.gender = pickRandom(genders);
  syncGenderButtons(state.ui.gender);

  // Force pose filters to SFW + Ecchi only for clean random build
  const savedFilters = { ...state.ui.poseRatingFilters };
  state.ui.poseRatingFilters = { sfw: true, ecchi: true, nsfw: false, extreme: false };

  // Unlock all and generate
  STEP_ORDER.forEach(s => unlockStep(s));
  state.ui.generatedAppearance = generateAppearance(true);
  generateGear();
  generateScene();
  const prompt = buildPrompt();
  renderPromptOutput(prompt);
  state.ui.hasGenerated = true;

  // Restore original filters
  state.ui.poseRatingFilters = savedFilters;

  // Inject embeds flagged for random build
  const randomEmbeds = state.ui.savedEmbeds.filter(e => e.forRandom).map(e => e.name);
  if (randomEmbeds.length) {
    state.ui.embedEnabled = true;
    state.ui.embedInput = randomEmbeds.join("; ");
    if (dom.embedInput) dom.embedInput.value = state.ui.embedInput;
  }

  dom.regenerateButton.style.display = "inline-flex";
  refreshLockStatus();
  goToStep("output");
  setStatus("RANDOM BUILD GENERATED");
}

function doDarkBuild(allowExtreme = false) {
  randomSubject();
  // Random gender (weighted toward female for NSFW build)
  const genders = ["female", "female", "female", "male", "androgynous"];
  state.ui.gender = pickRandom(genders);
  syncGenderButtons(state.ui.gender);
  // Alignment fully random — equal chance of paragon or hellbound

  // Fashion engine for gear — high suggestivity, weapon disabled
  const savedGearMode    = state.ui.gearMode;
  const savedSuggestivity = state.ui.fashionSuggestivity;
  const savedWeaponMode  = state.ui.weaponMode;
  state.ui.gearMode            = "fashion";
  state.ui.fashionSuggestivity = randomInt(55, 100);
  state.ui.weaponMode          = "none";

  // Force pose filters to NSFW, plus Extreme uniquement si demande
  const savedFilters = { ...state.ui.poseRatingFilters };
  state.ui.poseRatingFilters = {
    sfw: false, ecchi: false, nsfw: true, extreme: allowExtreme
  };

  // Unlock all and generate
  STEP_ORDER.forEach(s => unlockStep(s));
  state.ui.generatedAppearance = generateAppearance(true);
  generateGear();
  generateScene();
  const prompt = buildPrompt();
  renderPromptOutput(prompt);
  state.ui.hasGenerated = true;

  // Restore original settings
  state.ui.poseRatingFilters   = savedFilters;
  state.ui.gearMode            = savedGearMode;
  state.ui.fashionSuggestivity = savedSuggestivity;
  state.ui.weaponMode          = savedWeaponMode;

  // Inject embeds flagged for dark build
  const darkEmbeds = state.ui.savedEmbeds.filter(e => e.forDark).map(e => e.name);
  if (darkEmbeds.length) {
    state.ui.embedEnabled = true;
    state.ui.embedInput = darkEmbeds.join("; ");
    if (dom.embedInput) dom.embedInput.value = state.ui.embedInput;
  }

  dom.regenerateButton.style.display = "inline-flex";
  refreshLockStatus();
  goToStep("output");
  setStatus(allowExtreme ? "EXTREME BUILD GENERATED" : "DARK BUILD GENERATED");
}

// ── Gear preview ──────────────────────────────────────────────────
function refreshGearPreview() {
  if (!dom.gearBreakdownBox) return;
  // Reuse existing gear if available — navigating back shouldn't re-roll.
  // Only generate if nothing exists yet.
  if (!state.ui.generatedGear) generateGear();
  const outfit = state.ui.generatedGear;
  let lines = [];
  if (outfit) {
    lines.push(`OUTFIT: ${outfit.label || outfit.id}`);
    if (outfit._slots) {
      // Fashion mode: show slot breakdown
      const slotLines = Object.entries(outfit._slots)
        .filter(([, p]) => p)
        .map(([slot, p]) => `    ${slot}: ${p.label || p.id}`)
        .join("\n");
      if (slotLines) lines.push(`  Slots:\n${slotLines}`);
    } else {
      lines.push(`  Tags: ${(outfit.tags || []).slice(0, 5).join(", ")}`);
    }
    if (outfit.coverage) lines.push(`  Coverage: ${outfit.coverage}`);
    if (outfit.tone?.length) lines.push(`  Tone: ${outfit.tone.join(", ")}`);
  } else {
    lines.push("OUTFIT: None");
  }
  dom.gearBreakdownBox.textContent = lines.join("\n");
}

// ── Scene preview ─────────────────────────────────────────────────
function refreshScenePreview() {
  if (!dom.sceneDebugBox) return;
  const sc = state.ui.generatedScene;
  if (!sc) { dom.sceneDebugBox.textContent = "No scene configured."; return; }
  const lines = [];
  if (sc.pose) {
    lines.push(`POSE: ${sc.pose.label || sc.pose.id}`);
    lines.push(`  Tags: ${(sc.pose.tags || []).join(", ")}`);
  }
  if (sc.background) {
    lines.push(`BACKGROUND: ${sc.background.label || sc.background.id}`);
    lines.push(`  Tags: ${(sc.background.tags || []).slice(0, 5).join(", ")}`);
  }
  dom.sceneDebugBox.textContent = lines.join("\n") || "No scene configured.";
}

// ── Summary refresh ───────────────────────────────────────────────
function refreshSummary() {
  const r  = currentRace();
  const c  = NO_CLASS;
  const sc = state.ui.generatedScene;

  setText("summaryRace",     r ? r.label : "NONE");
  setText("summaryGender",   state.ui.gender.toUpperCase());
  const gearLabel = state.ui.gearMode === "fashion"
    ? `FASHION (${state.ui.fashionSuggestivity}%)`
    : state.ui.gearMode.toUpperCase();
  setText("summaryGearMode", gearLabel);
  const sceneLabel = sc ? [sc.pose?.label, sc.background?.label].filter(Boolean).join(" / ") : "NONE";
  setText("summaryScene",    sceneLabel || "NONE");
  setText("summaryQualityPreset", state.ui.qualityPreset.toUpperCase().replace(/_/g, " "));
  const embedStr = state.ui.embedEnabled && state.ui.embedInput.trim() ? state.ui.embedInput : "NONE";
  setText("summaryEmbeds", embedStr);

  setText("summaryIncludeQuality",    state.ui.includeQualityTags    ? "ON" : "OFF");
  setText("summaryIncludePose",       state.ui.includePoseTags       ? "ON" : "OFF");
  setText("summaryIncludeBackground", state.ui.includeBackgroundTags ? "ON" : "OFF");
  setText("summaryIncludeRace",       state.ui.includeRaceTags       ? "ON" : "OFF");

  if (dom.summaryNote) {
    const morphNote = r?.sd_morphology?.face_override ? " [NON-HUMAN MORPHOLOGY ACTIVE]" : "";
    dom.summaryNote.textContent = r && c
      ? `Ready to forge a ${r.label} ${c.label}.${morphNote} Click GENERATE to build the prompt.`
      : "Complete your identity selection before generating.";
  }
}

// ── Pose & background pickers ─────────────────────────────────────
function renderPosePicker(family) {
  const grid  = dom.posePickerGrid;
  const count = dom.poseCount;
  if (!grid) return;
  grid.innerHTML = "";

  const posesDb = state.data.poses;
  const filters = state.ui.poseRatingFilters;
  let items = [];

  const families = family ? [family] : Object.keys(posesDb);
  const gf = state.ui.gender; // "female" | "male" | "androgynous"
  families.forEach(fam => {
    (posesDb[fam] || []).forEach(p => {
      // Gender filter
      const pGender = p.gender || "any";
      if (gf !== "androgynous" && pGender !== "any" && pGender !== gf) return;
      // Rating filter
      const r = p.suggestive_tags || [];
      if (
        (filters.extreme && r.includes("extreme")) ||
        (filters.nsfw    && r.includes("nsfw"))    ||
        (filters.ecchi   && r.includes("ecchi"))   ||
        (filters.sfw     && r.includes("sfw"))
      ) items.push(p);
    });
  });

  if (!items.length) {
    grid.innerHTML = '<div class="scene-picker-empty">No poses match current filters.</div>';
    if (count) count.textContent = "0";
    return;
  }
  if (count) count.textContent = items.length;

  items.forEach(p => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "scene-pick-btn" + (p.id === state.ui.selectedPoseId ? " is-selected" : "");
    btn.textContent = p.label || humanize(p.id);
    btn.dataset.poseId = p.id;
    btn.addEventListener("click", () => {
      state.ui.selectedPoseId = p.id;
      grid.querySelectorAll(".scene-pick-btn").forEach(b =>
        b.classList.toggle("is-selected", b.dataset.poseId === p.id)
      );
    });
    grid.appendChild(btn);
  });
}

function renderBackgroundPicker(style) {
  const grid  = dom.backgroundPickerGrid;
  const count = dom.backgroundCount;
  if (!grid) return;
  grid.innerHTML = "";

  const bgDb = state.data.backgrounds;
  let items = [];

  if (style && bgDb[style]) {
    items = bgDb[style];
  } else {
    items = Object.values(bgDb).flat();
  }

  if (!items.length) {
    grid.innerHTML = '<div class="scene-picker-empty">No backgrounds found.</div>';
    if (count) count.textContent = "0";
    return;
  }
  if (count) count.textContent = items.length;

  items.forEach(bg => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "scene-pick-btn" + (bg.id === state.ui.selectedBackgroundId ? " is-selected" : "");
    btn.textContent = bg.label || humanize(bg.id);
    btn.dataset.bgId = bg.id;
    btn.addEventListener("click", () => {
      state.ui.selectedBackgroundId = bg.id;
      grid.querySelectorAll(".scene-pick-btn").forEach(b =>
        b.classList.toggle("is-selected", b.dataset.bgId === bg.id)
      );
    });
    grid.appendChild(btn);
  });
}

// ── Preset subcategory population ────────────────────────────────
function populatePresetSubcategories(cat) {
  const sel = dom.presetSubcategorySelect;
  if (!sel) return;
  sel.innerHTML = '<option value="">— Select subcategory —</option>';
  const catData = state.data.outfitPresets[cat];
  if (!catData) return;
  Object.keys(catData).forEach(sub => {
    const opt = document.createElement("option");
    opt.value = sub;
    opt.textContent = humanize(sub);
    sel.appendChild(opt);
  });
}

function populatePresets(cat, sub) {
  const sel = dom.outfitPresetSelect;
  if (!sel) return;
  sel.innerHTML = '<option value="">— Select preset —</option>';
  const items = (state.data.outfitPresets[cat] || {})[sub] || [];
  items.forEach(p => {
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = p.label || humanize(p.id);
    sel.appendChild(opt);
  });
}


// ── Sync prompt option toggles ────────────────────────────────────
function syncPromptOptions() {
  state.ui.includeQualityTags    = dom.includeQualityTags?.checked    ?? true;
  state.ui.includeAlignmentTags  = dom.includeAlignmentTags?.checked  ?? true;
  state.ui.includeRaceTags       = dom.includeRaceTags?.checked       ?? true;
  state.ui.qualityPreset         = dom.qualityPresetSelect?.value     || "illustrious_default";
  state.ui.embedEnabled          = dom.enableEmbed?.checked           ?? false;
  refreshEmbedDot();
  state.ui.embedInput            = dom.embedInput?.value              || "";
}

function syncToggleCards() {
  const checkboxEls = [
    dom.includeQualityTags,
    dom.includeAlignmentTags, dom.includeRaceTags,
    dom.enableEmbed,
  ];
  checkboxEls.forEach(cb => {
    if (!cb) return;
    const card = cb.closest(".toggle-card");
    if (card) card.classList.toggle("active", cb.checked);
    cb.addEventListener("change", () => {
      if (card) card.classList.toggle("active", cb.checked);
    });
  });

  // Pose rating
  [dom.poseRatingSfw, dom.poseRatingEcchi, dom.poseRatingNsfw, dom.poseRatingExtreme].forEach(cb => {
    if (!cb) return;
    const card = cb.closest(".toggle-card");
    if (card) card.classList.toggle("active", cb.checked);
  });
}

// ── Alignment label ───────────────────────────────────────────────








// ── Embed management ──────────────────────────────────────────────
function loadEmbedsFromStorage() {
  try {
    const raw = localStorage.getItem("af_savedEmbeds");
    if (raw) {
      const parsed = JSON.parse(raw) || [];
      state.ui.savedEmbeds = parsed.map(e =>
        typeof e === "string"
          ? { name: e, forRandom: false, forDark: false }
          : e
      );
    }
  } catch (_) { state.ui.savedEmbeds = []; }
}

/* ════════════════════════════════════════════════════════════════
   QUALITY MANAGER — presets personnalises
   Meme mecanique que l'embedding manager : persistance localStorage.
   Les presets INTEGRES (QUALITY_PRESETS) ne sont jamais modifiables.
   ════════════════════════════════════════════════════════════════ */

function slugifyPreset(name) {
  return name.trim().toLowerCase()
    .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "preset";
}

function loadCustomPresets() {
  try {
    const raw = localStorage.getItem("af_customPresets");
    const parsed = raw ? JSON.parse(raw) : {};
    state.ui.customPresets = (parsed && typeof parsed === "object") ? parsed : {};
  } catch (_) { state.ui.customPresets = {}; }
}

function saveCustomPresetsToStorage() {
  try {
    localStorage.setItem("af_customPresets", JSON.stringify(state.ui.customPresets));
  } catch (_) {}
}

/* Reconstruit le menu deroulant : integres d'abord, puis perso. */
/* The quality preset is remembered between sessions: picking it again on
   every launch was the single most repeated action. */
function saveQualityPreset() {
  try { localStorage.setItem("af_qualityPreset", state.ui.qualityPreset); } catch (_) {}
}

function loadQualityPreset() {
  try {
    const v = localStorage.getItem("af_qualityPreset");
    if (v && (QUALITY_PRESETS[v] || state.ui.customPresets?.[v]))
      state.ui.qualityPreset = v;
  } catch (_) {}
}

/* Fills one <select> with the built-in presets plus the user's own. */
function fillPresetSelect(sel) {
  if (!sel) return;
  sel.innerHTML = "";
  Object.keys(QUALITY_PRESETS).forEach(id => {
    const o = document.createElement("option");
    o.value = id;
    o.textContent = QUALITY_PRESET_LABELS[id] || id;
    sel.appendChild(o);
  });
  const custom = Object.keys(state.ui.customPresets || {});
  if (custom.length) {
    const grp = document.createElement("optgroup");
    grp.label = "— My presets —";
    custom.forEach(id => {
      const o = document.createElement("option");
      o.value = id;
      o.textContent = id.replace(/_/g, " ");
      grp.appendChild(o);
    });
    sel.appendChild(grp);
  }
  sel.value = state.ui.qualityPreset;
}

/* Both pickers (step 05 and the forge deck) show the same value. */
function syncPresetSelects() {
  fillPresetSelect(dom.qualityPresetSelect);
  fillPresetSelect(document.getElementById("deckPresetSelect"));
}

function wireDeckPreset() {
  const sel = document.getElementById("deckPresetSelect");
  sel?.addEventListener("change", () => {
    state.ui.qualityPreset = sel.value;
    saveQualityPreset();
    if (dom.qualityPresetSelect) dom.qualityPresetSelect.value = sel.value;
  });
  dom.qualityPresetSelect?.addEventListener("change", () => {
    state.ui.qualityPreset = dom.qualityPresetSelect.value;
    saveQualityPreset();
    if (sel) sel.value = state.ui.qualityPreset;
  });
}

function rebuildPresetSelect() {
  const sel = dom.qualityPresetSelect;
  if (!sel) return;
  const current = state.ui.qualityPreset;
  sel.innerHTML = "";
  Object.keys(QUALITY_PRESETS).forEach(id => {
    const o = document.createElement("option");
    o.value = id;
    o.textContent = QUALITY_PRESET_LABELS[id] || id;
    sel.appendChild(o);
  });
  const customIds = Object.keys(state.ui.customPresets || {});
  if (customIds.length) {
    const grp = document.createElement("optgroup");
    grp.label = "— Mes presets —";
    customIds.forEach(id => {
      const o = document.createElement("option");
      o.value = id;
      o.textContent = id.replace(/_/g, " ");
      grp.appendChild(o);
    });
    sel.appendChild(grp);
  }
  // On restaure la selection si elle existe toujours.
  sel.value = (QUALITY_PRESETS[current] || state.ui.customPresets?.[current])
    ? current : "illustrious_default";
  state.ui.qualityPreset = sel.value;
}

/* Liste des presets perso, avec suppression. */
function renderCustomPresetList() {
  const box = document.getElementById("customPresetList");
  if (!box) return;
  const ids = Object.keys(state.ui.customPresets || {});
  if (!ids.length) {
    box.innerHTML = '<div class="embed-empty">Aucun preset personnalisé.</div>';
    return;
  }
  box.innerHTML = "";
  ids.forEach(id => {
    // Memes classes que les embeddings : rendu identique.
    const row = document.createElement("div");
    row.className = "embed-row";
    const label = document.createElement("span");
    label.className = "embed-row-name";
    label.textContent = id.replace(/_/g, " ");
    label.title = (state.ui.customPresets[id] || []).join(", ");
    const del = document.createElement("button");
    del.type = "button";
    del.className = "embed-row-del";
    del.textContent = "\u2715";
    del.title = "Delete";
    del.addEventListener("click", () => {
      delete state.ui.customPresets[id];
      saveCustomPresetsToStorage();
      rebuildPresetSelect();
      renderCustomPresetList();
      setStatus("PRESET DELETED");
    });
    row.appendChild(label);
    row.appendChild(del);
    box.appendChild(row);
  });
}

/* ════════════════════════════════════════════════════════════════
   PANNEAU A ONGLETS  +  persistance du toggle embeddings
   ════════════════════════════════════════════════════════════════ */

function wireCardTabs() {
  document.querySelectorAll(".card-tab").forEach(btn => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      const card = btn.closest(".workspace-card");
      if (!card) return;
      card.querySelectorAll(".card-tab").forEach(b =>
        b.classList.toggle("active", b === btn));
      card.querySelectorAll(".card-tab-panel").forEach(p =>
        p.classList.toggle("active", p.dataset.tabPanel === target));
    });
  });
}

/* Le toggle embeddings est decoche a la premiere ouverture, mais son
   etat est memorise ensuite : pas besoin de le reactiver a chaque
   session. */
function loadEmbedEnabled() {
  let on = false;                      // defaut usine : desactive
  try {
    const raw = localStorage.getItem("af_embedEnabled");
    if (raw !== null) on = raw === "1";
  } catch (_) {}
  if (dom.enableEmbed) dom.enableEmbed.checked = on;
  state.ui.embedEnabled = on;
  refreshEmbedDot();
}

function saveEmbedEnabled() {
  try {
    localStorage.setItem("af_embedEnabled", state.ui.embedEnabled ? "1" : "0");
  } catch (_) {}
}

/* Pastille verte sur l'onglet EMBEDDINGS quand ils sont actifs :
   l'onglet peut etre ferme sans qu'on oublie qu'ils tournent. */
function refreshEmbedDot() {
  const dot = document.getElementById("embedActiveDot");
  if (dot) dot.classList.toggle("on", Boolean(state.ui.embedEnabled));
}

function wireEmbedEnabled() {
  dom.enableEmbed?.addEventListener("change", () => {
    state.ui.embedEnabled = Boolean(dom.enableEmbed.checked);
    saveEmbedEnabled();
    refreshEmbedDot();
  });
}

function wireQualityManager() {
  const nameEl = document.getElementById("presetNameInput");
  const bodyEl = document.getElementById("presetBodyInput");

  document.getElementById("savePresetButton")?.addEventListener("click", () => {
    const name = (nameEl?.value || "").trim();
    const body = (bodyEl?.value || "").trim();
    if (!name || !body) { setStatus("NAME AND TAGS REQUIRED"); return; }
    const id = slugifyPreset(name);
    if (QUALITY_PRESETS[id]) { setStatus("BUILT-IN PRESET — CHOOSE ANOTHER NAME"); return; }
    // On decoupe sur les virgules de premier niveau uniquement, pour ne
    // pas casser les groupes ponderes "(a, b, c:1.6)".
    const tags = []; let depth = 0, cur = "";
    for (const ch of body) {
      if (ch === "(") depth++;
      if (ch === ")") depth--;
      if (ch === "," && depth === 0) { if (cur.trim()) tags.push(cur.trim()); cur = ""; }
      else cur += ch;
    }
    if (cur.trim()) tags.push(cur.trim());
    state.ui.customPresets[id] = tags;
    saveCustomPresetsToStorage();
    rebuildPresetSelect();
    renderCustomPresetList();
    state.ui.qualityPreset = id;
    if (dom.qualityPresetSelect) dom.qualityPresetSelect.value = id;
    setStatus("PRESET SAVED");
  });

  document.getElementById("clearPresetButton")?.addEventListener("click", () => {
    if (nameEl) nameEl.value = "";
    if (bodyEl) bodyEl.value = "";
  });
}

function saveEmbedsToStorage() {
  try { localStorage.setItem("af_savedEmbeds", JSON.stringify(state.ui.savedEmbeds)); } catch (_) {}
}

function populateSavedEmbedsSelect() {
  renderSavedEmbedList();
}

function renderSavedEmbedList() {
  const list = dom.savedEmbedList;
  if (!list) return;
  list.innerHTML = "";

  if (!state.ui.savedEmbeds.length) {
    list.innerHTML = "<div class=\"embed-empty\">No saved embeds.</div>";
    return;
  }

  state.ui.savedEmbeds.forEach((emb, idx) => {
    const row = document.createElement("div");
    row.className = "embed-row";

    const name = document.createElement("span");
    name.className = "embed-row-name";
    name.textContent = emb.name;

    // Load button
    const loadBtn = document.createElement("button");
    loadBtn.type = "button";
    loadBtn.className = "embed-row-load";
    loadBtn.title = "Load into input";
    loadBtn.textContent = "↑";
    loadBtn.addEventListener("click", () => {
      const current = normalizeEmbedList(state.ui.embedInput);
      if (!current.includes(emb.name)) current.push(emb.name);
      state.ui.embedInput = current.join("; ");
      if (dom.embedInput) dom.embedInput.value = state.ui.embedInput;
      if (dom.embedStatusBox) dom.embedStatusBox.textContent = `Loaded: ${emb.name}`;
    });

    // Random (green) checkbox
    const rLabel = document.createElement("label");
    rLabel.className = "embed-flag-label green";
    rLabel.title = "Include in Random Build";
    const rBox = document.createElement("input");
    rBox.type = "checkbox";
    rBox.checked = emb.forRandom || false;
    rBox.addEventListener("change", () => {
      state.ui.savedEmbeds[idx].forRandom = rBox.checked;
      saveEmbedsToStorage();
    });
    rLabel.appendChild(rBox);
    rLabel.appendChild(document.createTextNode("⚄"));

    // Dark (red) checkbox
    const dLabel = document.createElement("label");
    dLabel.className = "embed-flag-label red";
    dLabel.title = "Include in Dark Build";
    const dBox = document.createElement("input");
    dBox.type = "checkbox";
    dBox.checked = emb.forDark || false;
    dBox.addEventListener("change", () => {
      state.ui.savedEmbeds[idx].forDark = dBox.checked;
      saveEmbedsToStorage();
    });
    dLabel.appendChild(dBox);
    dLabel.appendChild(document.createTextNode("⛧"));

    // Delete button
    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "embed-row-del";
    delBtn.title = "Delete";
    delBtn.textContent = "✕";
    delBtn.addEventListener("click", () => {
      state.ui.savedEmbeds.splice(idx, 1);
      saveEmbedsToStorage();
      renderSavedEmbedList();
    });

    row.appendChild(name);
    row.appendChild(loadBtn);
    row.appendChild(rLabel);
    row.appendChild(dLabel);
    row.appendChild(delBtn);
    list.appendChild(row);
  });
}

function saveCurrentEmbed() {
  const raw = dom.embedInput?.value || "";
  const embeds = normalizeEmbedList(raw);
  let added = 0;
  embeds.forEach(e => {
    if (!state.ui.savedEmbeds.some(x => x.name === e)) {
      state.ui.savedEmbeds.push({ name: e, forRandom: false, forDark: false });
      added++;
    }
  });
  state.ui.savedEmbeds.sort((a, b) => a.name.localeCompare(b.name));
  saveEmbedsToStorage();
  renderSavedEmbedList();
  setStatus(added > 0 ? "EMBEDS SAVED" : "ALREADY SAVED");
  if (dom.embedStatusBox) dom.embedStatusBox.textContent = `Saved: ${embeds.join("; ")}`;
}





function clearActiveEmbeds() {
  state.ui.embedInput = "";
  if (dom.embedInput) dom.embedInput.value = "";
  if (dom.embedStatusBox) dom.embedStatusBox.textContent = "Embed output: none";
  setStatus("EMBEDS CLEARED");
}

// ── Character database ───────────────────────────────────────────

const CHAR_STORAGE_KEY = "af_characters";

function loadCharactersFromStorage() {
  try {
    const raw = localStorage.getItem(CHAR_STORAGE_KEY);
    if (raw) state.ui.characters = JSON.parse(raw) || [];
  } catch (_) { state.ui.characters = []; }
}

function saveCharactersToStorage() {
  try {
    localStorage.setItem(CHAR_STORAGE_KEY, JSON.stringify(state.ui.characters));
    return true;
  } catch (err) {
    // Quota localStorage depasse : on previent au lieu d'echouer en silence.
    setStatus("SAVE FAILED — STORAGE FULL", true);
    console.error("[MonsterGirl] sauvegarde impossible :", err);
    return false;
  }
}

/* Reduit une image avant stockage. Les portraits sont stockes en base64
   dans localStorage, dont le quota total tourne autour de 5-10 Mo : une
   image brute de plusieurs Mo le saturerait a elle seule. On accepte
   donc n'importe quelle taille de fichier en entree, et on la ramene a
   une resolution raisonnable. */
function downscaleImage(file, maxSide = 1024, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("lecture impossible"));
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => reject(new Error("image illisible"));
      img.onload = () => {
        let { width, height } = img;
        const scale = Math.min(1, maxSide / Math.max(width, height));
        width  = Math.max(1, Math.round(width  * scale));
        height = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d").drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// Open character database overlay
function openCharDB() {
  loadCharactersFromStorage();
  renderCharDB();
  if (dom.chardbOverlay) dom.chardbOverlay.classList.remove("hidden");
  dom.tabHistory?.classList.add("active");
  id("tabMonsterGirl")?.classList.remove("active");
}

function closeCharDB() {
  if (dom.chardbOverlay) dom.chardbOverlay.classList.add("hidden");
  dom.tabHistory?.classList.remove("active");
  id("tabMonsterGirl")?.classList.add("active");
}

function renderCharDB() {
  const grid = dom.chardbGrid;
  const empty = dom.chardbEmpty;
  if (!grid) return;

  const chars = state.ui.characters;
  if (dom.chardbCount) {
    dom.chardbCount.textContent = chars.length === 1 ? "1 character" : `${chars.length} characters`;
  }

  // Remove existing cards (keep empty placeholder)
  grid.querySelectorAll(".chardb-card").forEach(c => c.remove());

  if (!chars.length) {
    if (empty) empty.style.display = "";
    return;
  }
  if (empty) empty.style.display = "none";

  chars.forEach(char => {
    const card = document.createElement("div");
    card.className = "chardb-card";
    card.dataset.charId = char.id;

    // Image or text fallback
    const portrait = char.imageDataUrl
      ? `<img class="chardb-card-img" src="${char.imageDataUrl}" alt="${escapeHtml(char.name)}" loading="lazy" />`
      : `<div class="chardb-card-img chardb-card-img-fallback">
           <span class="chardb-fallback-race">${escapeHtml(char.raceLabel)}</span>
           <span class="chardb-fallback-class">${escapeHtml(char.classLabel)}</span>
           <span class="chardb-fallback-gender">${escapeHtml(char.gender.toUpperCase())}</span>
         </div>`;

    card.innerHTML = `
      ${portrait}
      <div class="chardb-card-body">
        <div class="chardb-card-name">${escapeHtml(char.name)}</div>
        <div class="chardb-card-meta">${escapeHtml(char.raceLabel)} · ${escapeHtml(char.classLabel)}</div>
        <div class="chardb-card-date">${escapeHtml(char.savedAt)}</div>
      </div>
      <div class="chardb-card-actions">
        <button class="chardb-action-btn chardb-load" data-char-id="${char.id}" title="Load character">▶ LOAD</button>
        <button class="chardb-action-btn chardb-rename" data-char-id="${char.id}" title="Modify">✎</button>
        <button class="chardb-action-btn chardb-delete" data-char-id="${char.id}" title="Delete">✕</button>
      </div>`;

    card.querySelector(".chardb-load").addEventListener("click", () => loadCharacter(char.id));
    card.querySelector(".chardb-rename").addEventListener("click", () => openRenameDialog(char.id));
    card.querySelector(".chardb-delete").addEventListener("click", () => deleteCharacter(char.id));

    grid.appendChild(card);
  });
}

// Build the character snapshot for saving
function buildCharacterSnapshot() {
  const race = currentRace();
  const cls  = NO_CLASS;
  if (!race || !cls) return null;

  return {
    id: Date.now(),
    name: "Unnamed Character",
    savedAt: new Date().toLocaleDateString(),
    // Identity
    speciesId: state.ui.selectedSpeciesId,
    speciesMode: state.ui.speciesMode,
    chimera:   { ...state.ui.chimera },
    raceLabel: race.label,
    classLabel: cls.label,
    gender:    state.ui.gender,
    archetype: state.ui.selectedArchetype,
    // Appearance
    appearanceMode:       state.ui.appearanceMode,
    overrideSkinColor:    state.ui.overrideSkinColor,
    overrideHairColor:    state.ui.overrideHairColor,
    overrideHairStyle:    state.ui.overrideHairStyle,
    overrideEyeColor:     state.ui.overrideEyeColor,
    overrideBuild:        state.ui.overrideBuild,
    overrideHeight:       state.ui.overrideHeight,
    overrideChestSize:    state.ui.overrideChestSize,
    overrideFacialHair:   state.ui.overrideFacialHair,
    overrideFaceShape:    state.ui.overrideFaceShape,
    generatedAppearance:  state.ui.generatedAppearance,
    // Gear
    gearMode:             state.ui.gearMode,
    fashionSuggestivity:  state.ui.fashionSuggestivity,
    presetCategory:       state.ui.presetCategory,
    presetSubcategory:    state.ui.presetSubcategory,
    selectedPresetId:     state.ui.selectedPresetId,
    generatedGear:        state.ui.generatedGear,
    generatedWeapon:      state.ui.generatedWeapon,
    // Surface details
    overrideSkinTexture:     state.ui.overrideSkinTexture,
    overrideGlowEffect:      state.ui.overrideGlowEffect,
    overrideFantasyMarkings: state.ui.overrideFantasyMarkings,
    overrideFaceScar:        state.ui.overrideFaceScar,
    overrideBodyScar:        state.ui.overrideBodyScar,
    overrideTattooStyle:     state.ui.overrideTattooStyle,
    overrideTattooPlacement: state.ui.overrideTattooPlacement,
    // Image
    imageDataUrl: null,
  };
}

// Open the save character dialog
function openSaveDialog() {
  state.ui.pendingSaveImageDataUrl = null;
  if (dom.saveCharName) dom.saveCharName.value = "";
  if (dom.saveImgPreview) dom.saveImgPreview.innerHTML = '<span class="savedialog-img-placeholder">No image</span>';
  if (dom.saveDialogBackdrop) dom.saveDialogBackdrop.classList.remove("hidden");
}

function closeSaveDialog() {
  if (dom.saveDialogBackdrop) dom.saveDialogBackdrop.classList.add("hidden");
  state.ui.pendingSaveImageDataUrl = null;
}

function confirmSaveCharacter() {
  const name = dom.saveCharName?.value.trim() || "Unnamed Character";
  const snapshot = buildCharacterSnapshot();
  if (!snapshot) { setStatus("NOTHING TO SAVE", true); closeSaveDialog(); return; }
  snapshot.name = name;
  snapshot.imageDataUrl = state.ui.pendingSaveImageDataUrl || null;
  state.ui.characters.unshift(snapshot);
  saveCharactersToStorage();
  closeSaveDialog();
  setStatus(`SAVED: ${name.toUpperCase()}`);
}

// Load a character back into module state
function loadCharacter(charId) {
  const char = state.ui.characters.find(c => c.id === charId);
  if (!char) return;

  // Restore identity
  // Restauration d'un personnage sauvegarde : espece ou chimere.
  if (char.speciesMode === "chimera" && char.chimera) {
    state.ui.chimera = { ...state.ui.chimera, ...char.chimera };
    state.ui.speciesMode = "chimera";
    buildChimeraSlots();
  } else if (char.speciesId) {
    selectSpecies(char.speciesId);
  }
  state.ui.gender = char.gender;
  syncGenderButtons(char.gender);
  state.ui.selectedArchetype = char.archetype || "";

  // Restore appearance overrides
  state.ui.appearanceMode        = char.appearanceMode || "auto";
  state.ui.overrideSkinColor     = char.overrideSkinColor || "";
  state.ui.overrideHairColor     = char.overrideHairColor || "";
  state.ui.overrideHairStyle     = char.overrideHairStyle || "";
  state.ui.overrideEyeColor      = char.overrideEyeColor || "";
  state.ui.overrideBuild         = char.overrideBuild || "";
  state.ui.overrideHeight        = char.overrideHeight || "";
  state.ui.overrideChestSize     = char.overrideChestSize || "";
  state.ui.overrideFacialHair    = char.overrideFacialHair || "";
  state.ui.overrideFaceShape       = char.overrideFaceShape     || "";
  state.ui.overrideSkinTexture     = char.overrideSkinTexture   || "";
  state.ui.overrideGlowEffect      = char.overrideGlowEffect    || "";
  state.ui.overrideFantasyMarkings = char.overrideFantasyMarkings|| "";
  state.ui.overrideFaceScar        = char.overrideFaceScar      || "";
  state.ui.overrideBodyScar        = char.overrideBodyScar      || "";
  state.ui.overrideTattooStyle     = char.overrideTattooStyle   || "";
  state.ui.overrideTattooPlacement = char.overrideTattooPlacement|| "";
  state.ui.generatedAppearance   = char.generatedAppearance || null;
  // Sync appearance mode radios
  document.querySelectorAll('input[name="appearanceMode"]').forEach(r => {
    r.checked = r.value === state.ui.appearanceMode;
  });

  // Restore gear
  state.ui.gearMode             = char.gearMode || "auto";
  state.ui.fashionSuggestivity  = char.fashionSuggestivity || 30;
  state.ui.weaponMode           = char.weaponMode || "auto";
  state.ui.presetCategory       = char.presetCategory || "";
  state.ui.presetSubcategory    = char.presetSubcategory || "";
  state.ui.selectedPresetId     = char.selectedPresetId || "";
  state.ui.weaponCategory       = char.weaponCategory || "";
  state.ui.generatedGear        = char.generatedGear || null;
  state.ui.generatedWeapon      = char.generatedWeapon || null;
  // Sync gear mode radios
  document.querySelectorAll('input[name="gearMode"]').forEach(r => {
    r.checked = r.value === state.ui.gearMode;
  });
  document.querySelectorAll('input[name="weaponMode"]').forEach(r => {
    r.checked = r.value === state.ui.weaponMode;
  });

  updateGenderConditionalFields();

  // Unlock through gear step, go to scene setup
  STEP_ORDER.forEach((s, i) => { if (i <= STEP_ORDER.indexOf("scene")) unlockStep(s); });
  closeCharDB();
  goToStep("scene");
  setStatus(`LOADED: ${char.name.toUpperCase()}`);
}

function deleteCharacter(charId) {
  state.ui.characters = state.ui.characters.filter(c => c.id !== charId);
  saveCharactersToStorage();
  renderCharDB();
}

/* Dialogue MODIFY : nom ET portrait. */
function openRenameDialog(charId) {
  const char = state.ui.characters.find(c => c.id === charId);
  if (!char) return;
  state.ui.renameTargetId = charId;
  // null = inchange, "" = suppression demandee, string = nouvelle image
  state.ui.pendingModifyImageDataUrl = null;
  if (dom.renameCharInput) dom.renameCharInput.value = char.name;
  const prev = document.getElementById("modifyImgPreview");
  if (prev) {
    prev.innerHTML = char.imageDataUrl
      ? `<img src="${char.imageDataUrl}" style="width:100%;height:100%;object-fit:cover;border-radius:8px;" />`
      : '<span class="savedialog-img-placeholder">No image</span>';
  }
  if (dom.renameDialogBackdrop) dom.renameDialogBackdrop.classList.remove("hidden");
}

function closeRenameDialog() {
  if (dom.renameDialogBackdrop) dom.renameDialogBackdrop.classList.add("hidden");
  state.ui.renameTargetId = null;
  state.ui.pendingModifyImageDataUrl = null;
}

function confirmRename() {
  const newName = dom.renameCharInput?.value.trim();
  if (!state.ui.renameTargetId) { closeRenameDialog(); return; }
  const char = state.ui.characters.find(c => c.id === state.ui.renameTargetId);
  if (char) {
    if (newName) char.name = newName;
    const pending = state.ui.pendingModifyImageDataUrl;
    if (pending !== null && pending !== undefined) {
      char.imageDataUrl = pending || null;   // "" => portrait retire
    }
    saveCharactersToStorage();
    renderCharDB();
  }
  closeRenameDialog();
}

// ── Audio ────────────────────────────────────────────────────────

function getAssetsBaseUrl() {
  try {
    const fsNode   = window.require?.("fs");
    const pathNode = window.require?.("path");
    if (fsNode && pathNode && typeof process !== "undefined" && process?.resourcesPath) {
      const candidate = pathNode.join(process.resourcesPath, "assets");
      if (fsNode.existsSync(candidate)) {
        return `file:///${String(candidate).replace(/\\/g, "/")}/`;
      }
    }
  } catch (_) {}
  return new URL("../../../assets/", document.baseURI).href;
}

function loadAudioPreference() {
  try {
    const saved = localStorage.getItem("acidfw_audio_enabled");
    audioEnabled = saved === null ? true : saved === "true";
  } catch (_) { audioEnabled = true; }
}

function initAudio() {
  if (isAudioInitialized) return;
  try {
    const base = getAssetsBaseUrl();
    ambientAudio         = new Audio(base + "static.mp3");
    ambientAudio.loop    = true;
    ambientAudio.volume  = 0.12;
    clickAudio           = new Audio(base + "crt_click.mp3");
    clickAudio.volume    = 0.28;
    isAudioInitialized   = true;
  } catch (err) { console.warn("Audio init failed:", err); }
}

function applyAudioState() {
  if (!isAudioInitialized) initAudio();
  if (!audioEnabled) {
    if (ambientAudio) { ambientAudio.pause(); ambientAudio.currentTime = 0; }
    return;
  }
  if (ambientAudio) { ambientAudio.currentTime = 0; ambientAudio.play().catch(() => {}); }
}

function playClickSound() {
  if (!audioEnabled || !clickAudio) return;
  try {
    const click = clickAudio.cloneNode();
    click.volume = clickAudio.volume;
    click.play().catch(() => {});
  } catch (_) {}
}

/* Reflete l'etat audio sur le bouton du header. */
function updateAudioButton() {
  const icon = document.getElementById("moduleAudioIcon");
  const btn  = document.getElementById("moduleAudioBtn");
  if (icon) icon.textContent = audioEnabled ? "\u{1F50A}" : "\u{1F507}";
  if (btn) {
    btn.title = audioEnabled ? "Mute audio" : "Enable audio";
    btn.setAttribute("aria-label", audioEnabled ? "AUDIO ON" : "AUDIO OFF");
    btn.classList.toggle("muted", !audioEnabled);
  }
}

/* Bascule depuis le module. Le shell doit etre prevenu : c'est lui qui
   detient l'ambiance du menu et l'icone de la taskbar, et il ne relit le
   localStorage qu'au demarrage. Sans ce message, couper le son ici serait
   oublie des le retour au launcher. */
function toggleModuleAudio() {
  audioEnabled = !audioEnabled;
  try { localStorage.setItem("acidfw_audio_enabled", String(audioEnabled)); } catch (_) {}
  applyAudioState();
  updateAudioButton();
  try {
    window.parent?.postMessage({ type: "ACID_AUDIO_STATE", enabled: audioEnabled }, "*");
  } catch (_) {}
}

function enableAudio() {
  if (!isAudioInitialized) initAudio();
  applyAudioState();
  document.removeEventListener("click",      enableAudio);
  document.removeEventListener("keydown",    enableAudio);
  document.removeEventListener("touchstart", enableAudio);
}

// Listen for audio toggle from the ACID launcher
window.addEventListener("message", (event) => {
  const data = event?.data;
  if (!data || data.type !== "ACID_AUDIO_STATE") return;
  audioEnabled = !!data.enabled;
  try { localStorage.setItem("acidfw_audio_enabled", String(audioEnabled)); } catch (_) {}
  applyAudioState();
  updateAudioButton();   // le bouton du header suit le shell
});

// ── Pose family select — built dynamically from DB ──────────────

// Family → display group mapping. Families not listed here fall into "Other".
const POSE_FAMILY_GROUPS = {
  "Fantasy":  ["heroic","spellcasting","prayer","magic","stealth"],
  "Combat":   ["fighting","combat_weapon","dramatic","cinematic"],
  "Social":   ["social","interaction","posing"],
  "Idle":     ["idle","standing","leaning"],
  "Sitting":  ["sitting","seated"],
  "Movement": ["walking","running","jumping","movement","parkour",
                "flying","floating","riding","swimming","climbing"],
  "Ground":   ["kneeling","crouching","squatting","crawling",
                "laying","bending","twisting","reaching","hanging"],
  "Special":  ["dancing","special"],
};



/* Builds the ACTIVITY dropdown, grouped by family.
   Activities above the active rating ceiling are not listed. */
function buildActivitySelect() {
  const sel = document.getElementById("lockActivity");
  const scenes = state.data.scenes;
  if (!sel || !scenes) return;

  const f = state.ui.poseRatingFilters;
  const LVL = { sfw: 0, ecchi: 1, nsfw: 2, extreme: 3 };
  const maxRating = f.extreme ? 3 : f.nsfw ? 2 : f.ecchi ? 1 : 0;
  const current = sel.value;

  while (sel.options.length > 1) sel.remove(1);

  let stillValid = false;
  for (const [famName, fam] of Object.entries(scenes)) {
    const acts = (fam.activities || []).filter(a =>
      (LVL[a.rating || fam.rating || "sfw"] ?? 0) <= maxRating);
    if (!acts.length) continue;

    const grp = document.createElement("optgroup");
    grp.label = fam.label || famName;
    acts.forEach(a => {
      const opt = document.createElement("option");
      opt.value = a.id;
      opt.textContent = a.id.charAt(0).toUpperCase() + a.id.slice(1);
      grp.appendChild(opt);
      if (a.id === current) stillValid = true;
    });
    sel.appendChild(grp);
  }

  if (stillValid) sel.value = current;
  else { sel.value = ""; delete state.ui.poseLocks.activity; }
}

/* Finds an activity by id across every family. */
function findActivity(id) {
  const scenes = state.data.scenes || {};
  for (const [famName, fam] of Object.entries(scenes)) {
    const a = (fam.activities || []).find(x => x.id === id);
    if (a) return { ...a, family: famName };
  }
  return null;
}

/* Sentinel value meaning "explicitly nothing from this family".
   Distinct from "" which means "let the engine decide". */
const LOCK_NONE = "__none__";

function buildPoseLockSelects() {
  const db = state.data.actions;
  if (!db) return;

  buildActivitySelect();

  /* A locked activity restricts which anchors make sense: sleeping does
     not go with flying. If no activity is locked, every anchor stays
     available. */
  const act = state.ui.poseLocks.activity
    ? findActivity(state.ui.poseLocks.activity) : null;
  const allowedAnchors = act ? expandAnchors(act.anchors) : null;
 
  // Niveau de rating maximum autorise par les cases cochees.
  const f = state.ui.poseRatingFilters;
  const RATING_LEVEL = { sfw: 0, ecchi: 1, nsfw: 2, extreme: 3 };
  const maxRating = f.extreme ? 3 : f.nsfw ? 2 : f.ecchi ? 1 : 0;
 
  document.querySelectorAll("[data-lock-family]").forEach(sel => {
    const famName = sel.dataset.lockFamily;
    const fam = db[famName];
    if (!fam || !Array.isArray(fam.entries)) return;
 
    // On memorise la valeur actuellement selectionnee pour la restaurer
    // si elle reste autorisee.
    const current = sel.value;
 
    while (sel.options.length > 1) sel.remove(1);

    /* Optional families get an explicit "None" entry: without it the user
       can only say "surprise me", never "leave this out". */
    if ((fam.cardinality?.min ?? 0) === 0) {
      const none = document.createElement("option");
      none.value = LOCK_NONE;
      none.textContent = "— None —";
      sel.appendChild(none);
    }
 
    const items = fam.entries.map(raw => {
      if (typeof raw === "string") return { tag: raw, weight: 1, rating: "sfw" };
      return { tag: raw.tag, weight: raw.weight ?? 1, rating: raw.rating || "sfw" };
    })
    // Rating ceiling from the checkboxes.
    .filter(it => (RATING_LEVEL[it.rating] ?? 0) <= maxRating)
    // A locked activity narrows the anchor list.
    .filter(it => !(famName === "anchor" && allowedAnchors
                    && !allowedAnchors.includes(it.tag)));
 
    items.sort((a, b) => (b.weight - a.weight) || a.tag.localeCompare(b.tag));
 
    items.forEach(it => {
      const opt = document.createElement("option");
      opt.value = it.tag;
      const label = it.tag.replace(/_/g, " ");
      opt.textContent = label.charAt(0).toUpperCase() + label.slice(1);
      sel.appendChild(opt);
    });
 
    // Si le tag verrouille est encore autorise, on le re-selectionne.
    // Sinon on retombe sur "Aleatoire" ET on retire le verrou de l'etat.
    if (current === LOCK_NONE) {
      sel.value = LOCK_NONE;               // toujours valide
    } else if (current && items.some(it => it.tag === current)) {
      sel.value = current;
    } else if (current) {
      sel.value = "";
      delete state.ui.poseLocks[famName];
    }

    /* Un menu sans aucune option utile est masque, avec son intitule.
       Cela retire automatiquement les menus NSFW en mode SFW, sans
       liste de familles a maintenir a la main. */
    const empty = items.length === 0;   // ni tag utile, ni raison d'afficher
    const label = sel.previousElementSibling;
    sel.style.display = empty ? "none" : "";
    if (label && label.classList.contains("field-label"))
      label.style.display = empty ? "none" : "";
  });
}

/* Verrou d'age cote interface : des qu'un rating au-dessus du SFW est
   coche, le menu d'age est force sur "adulte" et desactive. Le verrou
   est visible, pas silencieux. */
function refreshAgeLock() {
  const f    = state.ui.poseRatingFilters;
  const sel  = document.getElementById("ageBracket");
  const note = document.getElementById("ageLockNote");
  const locked = f.ecchi || f.nsfw || f.extreme;
  if (sel) {
    sel.disabled = locked;
    if (locked) { sel.value = "adult"; state.ui.ageBracket = "adult"; }
  }
  if (note) note.style.display = locked ? "block" : "none";
}

function wireAgeBracket() {
  document.getElementById("ageBracket")?.addEventListener("change", (e) => {
    state.ui.ageBracket = e.target.value;
  });
  refreshAgeLock();
}

function wirePoseLockSelects() {
  document.querySelectorAll("[data-lock-family]").forEach(sel => {
    sel.addEventListener("change", () => {
      const fam = sel.dataset.lockFamily;
      const val = sel.value;
      if (val) state.ui.poseLocks[fam] = val;
      else     delete state.ui.poseLocks[fam];
    });
  });

  /* Changing the activity rebuilds the anchor list: an anchor lock that
     no longer fits is released rather than silently ignored. */
  document.getElementById("lockActivity")?.addEventListener("change", (e) => {
    const val = e.target.value;
    if (val) state.ui.poseLocks.activity = val;
    else     delete state.ui.poseLocks.activity;
    buildPoseLockSelects();
  });
}



// ── Prompt output renderer — coloured blocks ─────────────────────
/*
  Block colour palette (subtle, CRT-tinted):
  0: embeds       — violet        #c0a8ff
  1: quality      — cyan          #7de8e8
  2: character    — green-teal    #7dc4a8
  3: equipment    — amber         #e0c070
  4: pose         — rose          #e07898
  5: background   — sky blue      #78b8e0
*/

const BLOCK_COLORS = [
  "#c0a8ff",  // embeds
  "#7de8e8",  // quality
  "#7dc4a8",  // character
  "#e0c070",  // equipment
  "#e07898",  // pose
  "#78b8e0",  // background
];

const BLOCK_LABELS = [
  "EMBEDS", "QUALITY", "CHARACTER", "EQUIPMENT", "POSE", "BACKGROUND"
];

/* Familles verrouillables. La categorie est LOGIQUE : elle ne depend pas
   de la position du tag dans le prompt. */
const LOCK_CATS = ["quality", "appearance", "equipment", "pose", "background"];
/* Couleur par categorie logique, plus par position. */
const CAT_COLORS = {
  embeds:     "#c0a8ff",
  quality:    "#7de8e8",
  appearance: "#7dc4a8",
  equipment:  "#e0c070",
  pose:       "#e07898",
  background: "#78b8e0",
};

function categoryOfTag(tag, blockIndex) {
  /* Deux familles sont placees dans un bloc qui n'est pas le leur, pour des
     raisons de poids dans le prompt. On les rattache a leur origine. */
  if ((state.ui.lastCompoTags || []).includes(tag)) return "pose";        // cadrage
  if ((state.ui.lastAlignTags || []).includes(tag)) return "appearance";  // alignement
  return (state.ui.lastBlockCats || [])[blockIndex] || "quality";
}

function toggleLock(cat) {
  if (!cat || cat === "embeds" || !LOCK_CATS.includes(cat)) return;
  state.ui.promptLocks = state.ui.promptLocks || {};
  if (state.ui.promptLocks[cat]) delete state.ui.promptLocks[cat];
  else state.ui.promptLocks[cat] = true;
  renderPromptOutput(dom.promptOutput?.value || "");
  refreshLockStatus();
}

/* Le bandeau de statut liste ce qui restera intact au prochain REGENERATE. */
function refreshLockStatus(lead) {
  const pill = dom.generationStatus;
  if (!pill) return;
  const locked = Object.keys(state.ui.promptLocks || {});
  pill.classList.add("is-wide");
  pill.classList.remove("is-danger");
  if (!locked.length) {
    pill.classList.remove("has-locks");
    pill.textContent = lead || "CLICK A TAG TO LOCK ITS FAMILY";
    pill.title = "";
  } else {
    pill.classList.add("has-locks");
    /* Pastilles colorees plutot que des noms : quatre familles en toutes
       lettres saturent la capsule, et la couleur renvoie directement au
       color-coding du prompt. Le nom complet reste en infobulle. */
    const chips = locked.map(c =>
      `<span class="lock-chip" style="background:${CAT_COLORS[c] || "#888"};"></span>`
    ).join("");
    pill.innerHTML = `<span class="lock-lead">${lead || "🔒 KEPT"}</span>${chips}`;
    pill.title = "Locked: " + locked.join(", ");
  }
}

function renderPromptOutput(rawPrompt) {
  // Store raw text in hidden textarea for clipboard
  if (dom.promptOutput) dom.promptOutput.value = rawPrompt;

  const display = dom.promptOutputDisplay;
  if (!display) return;

  if (!rawPrompt) {
    display.innerHTML = '<span class="prompt-placeholder">Generated prompt will appear here...</span>';
    return;
  }

  // Split on the newline separators we use between blocks
  const blocks = rawPrompt.split(",\n");

  display.innerHTML = blocks.map((block, i) => {
    const blockCat = (state.ui.lastBlockCats || [])[i] || "quality";
    const color = CAT_COLORS[blockCat] || "#dde5ed";
    const label = blockCat.toUpperCase();

    // Split tags within the block, preserve weighted tags like (tag:1.4)
    const tags = block.split(",").map(t => t.trim()).filter(Boolean);

    const tagSpans = tags.map(t => {
      const cat = categoryOfTag(t, i);
      const lockedCls = (state.ui.promptLocks || {})[cat] ? " is-locked" : "";
      // Un tag de cadrage garde la couleur de la pose meme s'il est
      // physiquement place dans le bloc personnage.
      const c = CAT_COLORS[cat] || color;
      return `<span class="prompt-tag${lockedCls}" data-cat="${cat}" `
           + `style="color:${c};" title="Click to lock ${cat}">${escapeHtml(t)}</span>`;
    }).join('<span class="prompt-comma">, </span>');

    return `<span class="prompt-block" data-block="${label}">${tagSpans}</span>`;
  }).join('<span class="prompt-nl">,<br/></span>');

  /* Delegation : un seul ecouteur pour tous les tags, repose apres chaque
     rendu sans risque d'en accumuler. */
  if (!display.dataset.lockWired) {
    display.addEventListener("click", (e) => {
      const el = e.target.closest(".prompt-tag");
      if (el && el.dataset.cat) toggleLock(el.dataset.cat);
    });
    display.dataset.lockWired = "1";
  }
}


// ── Module menu — loads from registry.json ────────────────────────
async function loadAndRenderModuleMenu() {
  const menu = dom.globalModuleMenu;
  if (!menu) return;

  let modules = [];
  try {
    const res = await fetch("../registry.json");
    if (res.ok) {
      const registry = await res.json();
      // registry entries are relative to app root — prefix "../" to go up from Arcane Forge/
      modules = (registry.modules || []).map(m => ({
        id:    m.id,
        label: (m.name || m.id).toUpperCase(),
        path:  m.entry ? `../${m.entry}` : null,
      })).filter(m => m.path);
    }
  } catch (_) {}

  // Fallback
  if (!modules.length) {
    modules = [
      { id: "monstergirl",     label: "MONSTER GIRL",     path: "../monstergirl/index.html" },
      { id: "characterbuilder",label: "CHARACTER BUILDER", path: "../Character Builder/index.html" },
      { id: "arcaneforge",     label: "ARCANE FORGE",      path: "./index.html" },
    ];
  }

  menu.innerHTML = modules.map(m => `
    <button
      type="button"
      class="moduleItem${m.id === state.ui.activeModuleId ? " active" : ""}"
      data-module-id="${m.id}"
      data-module-path="${m.path}"
    >${m.label}</button>
  `).join("");

  menu.querySelectorAll(".moduleItem").forEach(btn => {
    btn.addEventListener("click", () => {
      const mid  = btn.dataset.moduleId;
      const path = btn.dataset.modulePath;
      menu.hidden = true;
      dom.moduleBtn?.setAttribute("aria-expanded", "false");
      if (!mid || !path || mid === state.ui.activeModuleId) return;
      window.location.href = path;
    });
  });
}

function renderModuleMenu() {
  loadAndRenderModuleMenu();
}

// ── Wire events ───────────────────────────────────────────────────
function wireEvents() {
  // Wizard step clicks
  dom.wizardSteps.forEach(btn => {
    btn.addEventListener("click", () => {
      if (btn.disabled) return;
      // Navigate without re-rolling — goToStep is navigation only.
      // Data generation only happens via CONFIRM or REROLL buttons.
      goToStep(btn.dataset.step);
      // Do NOT call generateAppearance/generateGear/generateScene here.
    });
  });

  // Primary action
  dom.primaryActionButton?.addEventListener("click", confirmCurrentStep);

  // Random build (now in Forge Deck)
  dom.randomBuildButton?.addEventListener("click", doRandomBuild);
  // Moitie gauche : NSFW sans extreme.
  dom.darkBuildButton?.addEventListener("click", () => doDarkBuild(false));
  // Moitie droite : NSFW + extreme.
  document.getElementById("extremeBuildButton")
    ?.addEventListener("click", () => doDarkBuild(true));

  // Reroll current step
  dom.rerollStepButton?.addEventListener("click", doRerollStep);

  // Regenerate
  dom.regenerateButton?.addEventListener("click", doRegenerate);

  // Copy button
  dom.copyButton?.addEventListener("click", () => {
    const txt = dom.promptOutput?.value;
    if (txt) copyToClipboard(txt, dom.copyButton);
  });

  // Characters tab — opens character database overlay
  dom.tabHistory?.addEventListener("click", openCharDB);
  dom.chardbCloseButton?.addEventListener("click", closeCharDB);
  id("tabMonsterGirl")?.addEventListener("click", closeCharDB);

  // Save character button (output step)
  dom.saveCharacterButton?.addEventListener("click", openSaveDialog);

  // Save dialog
  dom.saveImgInput?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Aucune limite de taille : l'image est redimensionnee avant stockage.
    downscaleImage(file).then(dataUrl => {
      state.ui.pendingSaveImageDataUrl = dataUrl;
      if (dom.saveImgPreview) {
        dom.saveImgPreview.innerHTML = `<img src="${dataUrl}" style="width:100%;height:100%;object-fit:cover;border-radius:8px;" />`;
      }
    }).catch(() => setStatus("IMAGE UNREADABLE", true));
  });
  // Dialogue MODIFY : choix / suppression du portrait
  document.getElementById("modifyImgInput")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    downscaleImage(file).then(dataUrl => {
      state.ui.pendingModifyImageDataUrl = dataUrl;
      const prev = document.getElementById("modifyImgPreview");
      if (prev) prev.innerHTML = `<img src="${dataUrl}" style="width:100%;height:100%;object-fit:cover;border-radius:8px;" />`;
    }).catch(() => setStatus("IMAGE UNREADABLE", true));
  });
  document.getElementById("modifyImgClear")?.addEventListener("click", () => {
    state.ui.pendingModifyImageDataUrl = "";   // "" = retirer le portrait
    const prev = document.getElementById("modifyImgPreview");
    if (prev) prev.innerHTML = '<span class="savedialog-img-placeholder">No image</span>';
  });

  dom.saveImgClear?.addEventListener("click", () => {
    state.ui.pendingSaveImageDataUrl = null;
    if (dom.saveImgPreview) dom.saveImgPreview.innerHTML = '<span class="savedialog-img-placeholder">No image</span>';
    if (dom.saveImgInput) dom.saveImgInput.value = "";
  });
  dom.saveDialogCancel?.addEventListener("click", closeSaveDialog);
  dom.saveDialogConfirm?.addEventListener("click", confirmSaveCharacter);
  dom.saveCharName?.addEventListener("keydown", (e) => { if (e.key === "Enter") confirmSaveCharacter(); });
  dom.saveDialogBackdrop?.addEventListener("click", (e) => { if (e.target === dom.saveDialogBackdrop) closeSaveDialog(); });

  // Rename dialog
  dom.renameDialogCancel?.addEventListener("click", closeRenameDialog);
  dom.renameDialogConfirm?.addEventListener("click", confirmRename);
  dom.renameCharInput?.addEventListener("keydown", (e) => { if (e.key === "Enter") confirmRename(); });
  dom.renameDialogBackdrop?.addEventListener("click", (e) => { if (e.target === dom.renameDialogBackdrop) closeRenameDialog(); });

  // Module menu
  dom.moduleBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    const menu = dom.globalModuleMenu;
    if (!menu) return;
    const isHidden = menu.hidden;
    // Populate menu on first open
    if (isHidden) renderModuleMenu();
    menu.hidden = !isHidden;
    if (!isHidden) return;
    const rect = dom.moduleBtn.getBoundingClientRect();
    menu.style.top      = `${rect.bottom + 8}px`;
    menu.style.left     = `${rect.left}px`;
    menu.style.minWidth = `${rect.width}px`;
    dom.moduleBtn.setAttribute("aria-expanded", "true");
  });
  document.addEventListener("click", () => {
    if (dom.globalModuleMenu) dom.globalModuleMenu.hidden = true;
    dom.moduleBtn?.setAttribute("aria-expanded", "false");
  });

  dom.backToLauncherBtn?.addEventListener("click", () => {
    // If running inside an iframe (standard ACID launcher), postMessage to parent.
    // Fallback to direct href for standalone use.
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: "ACID_BACK_TO_MENU" }, "*");
    } else {
      window.location.href = "../../index.html";
    }
  });

  // Gender : boutons, cables par wireGenderButtons()

  // Alignment slider

  // Archetype
  dom.archetypeSelect?.addEventListener("change", () => {
    state.ui.selectedArchetype = dom.archetypeSelect.value;
  });

  // Appearance mode
  dom.appearanceModeRadios.forEach(r => {
    r.addEventListener("change", () => {
      state.ui.appearanceMode = r.value;
      dom.appearanceAutoPanel?.classList.toggle("active",   r.value === "auto");
      dom.appearanceManualPanel?.classList.toggle("active", r.value === "manual");
    });
  });

  // Override selects
  [
    ["overrideSkinColor",       "overrideSkinColor"],
    ["overrideHairColor",       "overrideHairColor"],
    ["overrideHairStyle",       "overrideHairStyle"],
    ["overrideEyeColor",        "overrideEyeColor"],
    ["overrideBuild",           "overrideBuild"],
    ["overrideHeight",          "overrideHeight"],
    ["overrideChestSize",       "overrideChestSize"],
    ["overrideFacialHair",      "overrideFacialHair"],
    ["overrideFaceShape",       "overrideFaceShape"],
    ["overrideSkinTexture",     "overrideSkinTexture"],
    ["overrideGlowEffect",      "overrideGlowEffect"],
    ["overrideFantasyMarkings", "overrideFantasyMarkings"],
    ["overrideFaceScar",        "overrideFaceScar"],
    ["overrideBodyScar",        "overrideBodyScar"],
    ["overrideTattooStyle",     "overrideTattooStyle"],
    ["overrideTattooPlacement", "overrideTattooPlacement"],
  ].forEach(([domKey, stateKey]) => {
    dom[domKey]?.addEventListener("change", () => {
      state.ui[stateKey] = dom[domKey].value;
      refreshAppearancePreview();
    });
  });

  // Fashion suggestivity slider
  dom.fashionSuggestivity?.addEventListener("input", () => {
    state.ui.fashionSuggestivity = parseInt(dom.fashionSuggestivity.value, 10);
    if (dom.fashionSuggestivityValue) {
      dom.fashionSuggestivityValue.textContent = `${state.ui.fashionSuggestivity}%`;
    }
    if (state.ui.gearMode === "fashion") refreshGearPreview();
  });

  // Gear mode
  dom.gearModeRadios.forEach(r => {
    r.addEventListener("change", () => {
      state.ui.gearMode = r.value;
      dom.gearAutoPanel?.classList.toggle("active",    r.value === "auto");
      dom.gearPresetPanel?.classList.toggle("active",  r.value === "preset");
      dom.gearFashionPanel?.classList.toggle("active", r.value === "fashion");
      dom.gearNonePanel?.classList.toggle("active",    r.value === "none");
      refreshGearPreview();
    });
  });

  // Preset selects
  dom.presetCategorySelect?.addEventListener("change", () => {
    state.ui.presetCategory = dom.presetCategorySelect.value;
    populatePresetSubcategories(state.ui.presetCategory);
    dom.outfitPresetSelect.innerHTML = '<option value="">— Select preset —</option>';
  });

  dom.presetSubcategorySelect?.addEventListener("change", () => {
    state.ui.presetSubcategory = dom.presetSubcategorySelect.value;
    populatePresets(state.ui.presetCategory, state.ui.presetSubcategory);
  });

  dom.outfitPresetSelect?.addEventListener("change", () => {
    state.ui.selectedPresetId = dom.outfitPresetSelect.value;
    refreshGearPreview();
  });

  // Weapon mode

  dom.weaponCategorySelect?.addEventListener("change", () => {
    state.ui.weaponCategory = dom.weaponCategorySelect.value;
  });

  dom.weaponSelect?.addEventListener("change", () => {
    refreshGearPreview();
  });

  // Pose mode
  dom.poseModeRadios.forEach(r => {
    r.addEventListener("change", () => {
      state.ui.poseMode = r.value;
      dom.poseManualPanel?.classList.toggle("active", r.value === "manual");
      if (r.value === "manual") renderPosePicker(state.ui.poseFamilyFilter);
    });
  });

  dom.poseFamilySelect?.addEventListener("change", () => {
    state.ui.poseFamilyFilter = dom.poseFamilySelect.value;
    renderPosePicker(state.ui.poseFamilyFilter);
  });

  // Pose rating filters
  [
    [dom.poseRatingSfw,     "sfw"],
    [dom.poseRatingEcchi,   "ecchi"],
    [dom.poseRatingNsfw,    "nsfw"],
    [dom.poseRatingExtreme, "extreme"],
  ].forEach(([cb, key]) => {
    cb?.addEventListener("change", () => {
      state.ui.poseRatingFilters[key] = cb.checked;
      const card = cb.closest(".toggle-card");
      if (card) card.classList.toggle("active", cb.checked);
      if (state.ui.poseMode === "manual") buildPoseLockSelects();
      refreshAgeLock();
    });
  });

  // Background mode
  dom.backgroundModeRadios.forEach(r => {
    r.addEventListener("change", () => {
      state.ui.backgroundMode = r.value;
      dom.backgroundManualPanel?.classList.toggle("active", r.value === "manual");
      if (r.value === "manual") renderBackgroundPicker(state.ui.backgroundStyleFilter);
    });
  });

  dom.backgroundStyleSelect?.addEventListener("change", () => {
    state.ui.backgroundStyleFilter = dom.backgroundStyleSelect.value;
    renderBackgroundPicker(state.ui.backgroundStyleFilter);
  });

  // Prompt option checkboxes
  [
    dom.includeQualityTags, dom.includePoseTags,
    dom.includeBackgroundTags, dom.includeAlignmentTags, dom.includeRaceTags,
    dom.enableEmbed,
  ].forEach(cb => {
    cb?.addEventListener("change", () => {
      const card = cb.closest(".toggle-card");
      if (card) card.classList.toggle("active", cb.checked);
    });
  });

  // Embed buttons
  dom.saveEmbedButton?.addEventListener("click",   saveCurrentEmbed);
  // loadEmbedButton removed — per-row
  // deleteEmbedButton removed — per-row
  dom.clearEmbedButton?.addEventListener("click",  clearActiveEmbeds);

  dom.embedInput?.addEventListener("input", () => {
    state.ui.embedInput = dom.embedInput.value;
    if (dom.embedStatusBox) dom.embedStatusBox.textContent = `Current: ${state.ui.embedInput || "none"}`;
  });

  // Global click sound — fires on any interactive element
  document.addEventListener("click", (e) => {
    const target = e.target.closest(
      "button, .toggle-card, .segmented-option, .scene-pick-btn, .af-pick-btn, .chardb-action-btn"
    );
    if (!target) return;
    playClickSound();
  });
}

// ── Lookup helpers ────────────────────────────────────────────────
/* ══════════════════════════════════════════════════════════════════
   ADAPTATEUR ESPECE -> RACE

   Le moteur d'apparence attend un objet "race" avec ses pools et son
   sd_morphology. Plutot que de le reecrire, on presente chaque espece
   sous cette forme : le reste du module continue de fonctionner tel quel.
   ══════════════════════════════════════════════════════════════════ */

/* Ces slots recoivent la couleur choisie : "blue" + "horns" -> "blue horns". */
const COLORABLE = ["horns", "tail", "wings", "surface"];

const ANTHRO_TAGS = {
  kemonomimi: ["animal ears"],
  monster:    ["monster girl"],
  anthro:     ["furry female"],
  aberration: ["monster", "body horror"],
  eldritch:   ["eldritch abomination", "monster", "body horror"],
};

/* Repartit les tags d'une espece dans les pools attendus. */
function speciesToRace(sp) {
  if (!sp) return null;
  const tr = sp.traits || {};
  const pick = (k) => (tr[k] || []);
  /* Le slot "other" melange des types morphologiques (insect girl, taur)
     et des accessoires (elbow gloves, navel, nude). Seuls les premiers
     comptent pour l'identite : les vetements relevent du moteur de tenue. */
  const MORPH = /(girl|taur|monster|humanoid|transparent|minigirl|giantess|anthro|furry)/i;
  const WEAR  = /(gloves|bra|dress|skirt|collar|brooch|bow|gem|jewelry|ribbon|nude|navel|ponytail|braid|hairband|bandages|apron|belt|sleeves|corset|choker|necklace)/i;
  const fromOther = (tr.other || []).filter(t => MORPH.test(t) && !WEAR.test(t));

  const slotted = new Set(Object.values(tr).flat());
  const signature = (sp.tags || []).filter(t => !slotted.has(t));

  return {
    id: sp.id,
    label: sp.label,
    category: sp.category || "humanoid",
    inject_label: false,              // le nom MGE est ajoute a part
    mge_tag: sp.mge_tag || null,
    appearance_pools: {
      eye_colors:    pick("eyes").length    ? pick("eyes")    : ["yellow eyes","red eyes","blue eyes","green eyes"],
      hair_colors:   pick("hair").length    ? pick("hair")    : ["black","brown","white","grey"],
      skin_colors:   pick("skin").length    ? pick("skin")    : ["pale skin","dark skin"],
      skin_textures: ["smooth"],
      markings:      ["none"],
    },
    anatomy_bias: {
      height: ["average"], build: ["slim","average","curvy"],
      chest: ["small","medium","large"],
      ear_types: pick("ears").length ? pick("ears") : ["human rounded"],
      eye_shapes: ["tsurime","tareme","jitome","half-closed eyes"],
      face_shapes: ["","mature female","plump","skinny"],
      face_structure_female: ["","mature female","plump","skinny","milf"],
      face_structure_male:   ["","mature male","plump","skinny"],
    },
    special_traits: {
      horns: pick("horns"), wings: pick("wings"), appendages: pick("tail"),
    },
    sd_morphology: {
      head_tags:      pick("ears").concat(pick("horns")),
      body_tags:      pick("skin"),
      limb_tags:      pick("limbs"),
      appendage_tags: pick("tail").concat(pick("wings")),
      eye_tags:       [],
      /* L'identite de l'espece : son type quand il existe comme tag, plus
         les traits distinctifs qui n'entrent dans aucun slot anatomique
         (plant girl, tentacules, antennes...). */
      emphasis_tags:  [...new Set(
        pick("type").concat(fromOther, pick("extra"), signature)
      )],
      hair_override:  null,
      face_override:  false,
    },
  };
}

/* Construit une pseudo-espece a partir des slots du mode CHIMERA. */
function chimeraToRace() {
  const c = state.ui.chimera || {};
  const val = (k) => (c[k] && c[k] !== "__none__" ? c[k] : null);
  /* La couleur choisie prefixe les appendices qui l'acceptent : les
     listes ne contiennent aucune couleur, elle est composee ici. */
  const grab = (k) => {
    const v = val(k);
    if (!v) return [];
    if (c.color && COLORABLE.includes(k) && !/^(black|white|grey|brown|red|blue|green|yellow|orange|purple|pink|aqua|silver|gold|dark|light|pale)\b/i.test(v)) {
      return [`${c.color} ${v}`];
    }
    return [v];
  };

  const anthro = ANTHRO_TAGS[c.anthro] || ANTHRO_TAGS.monster;
  const base   = grab("base");
  return {
    id: "chimera",
    label: "Chimera",
    category: "chimera",
    inject_label: false,
    mge_tag: null,
    appearance_pools: {
      eye_colors:    ["yellow eyes","red eyes","blue eyes","green eyes","purple eyes"],
      hair_colors:   ["black","brown","white","grey","green","blue","purple","pink"],
      skin_colors:   grab("surface").length ? grab("surface") : ["pale skin","dark skin"],
      skin_textures: ["smooth"],
      markings:      ["none"],
    },
    anatomy_bias: {
      height: ["average"], build: ["slim","average","curvy"],
      chest: ["small","medium","large"],
      ear_types: grab("ears").length ? grab("ears") : ["human rounded"],
      eye_shapes: ["tsurime","tareme","jitome","half-closed eyes"],
      face_shapes: ["","mature female","plump","skinny"],
      face_structure_female: ["","mature female","plump","skinny","milf"],
      face_structure_male:   ["","mature male","plump","skinny"],
    },
    special_traits: { horns: grab("horns"), wings: grab("wings"), appendages: grab("tail") },
    sd_morphology: {
      head_tags:      grab("ears").concat(grab("horns")),
      body_tags:      grab("surface"),
      limb_tags:      grab("arms").concat(grab("legs")),
      appendage_tags: grab("tail").concat(grab("wings")),
      eye_tags:       grab("eye_shape").concat(grab("eye_pupils"), c.eye_details || []),
      emphasis_tags:  anthro.concat(base),
      hair_override:  null,
      face_override:  false,
    },
  };
}

/* Le sujet courant, quel que soit le mode. */
function currentRace() {
  if (state.ui.speciesMode === "chimera") return chimeraToRace();
  const sp = allSpecies().find(x => x.id === state.ui.selectedSpeciesId);
  return sp ? speciesToRace(sp) : null;
}

/* Y a-t-il un sujet exploitable ? En mode liste il faut une espece ; en
   mode chimere il suffit d'un slot rempli. */
/* Reflete le genre courant sur les boutons. */
function syncGenderButtons(g) {
  document.querySelectorAll('#genderGrid [data-gender], #genderGridDb [data-gender]').forEach(b => {
    b.classList.toggle("is-selected", b.dataset.gender === g);
  });
}

function wireGenderButtons() {
  document.querySelectorAll('#genderGrid [data-gender]').forEach(b => {
    b.addEventListener("click", () => {
      state.ui.gender = b.dataset.gender;
      syncGenderButtons(state.ui.gender);
      updateGenderConditionalFields();
      refreshAppearancePreview();
    });
  });
}

function hasSubject() {
  if (state.ui.speciesMode === "chimera") {
    const c = state.ui.chimera || {};
    return Object.keys(c).some(k => k !== "anthro" && c[k] && c[k] !== "__none__");
  }
  return Boolean(state.ui.selectedSpeciesId);
}

function findSpecies(id) {
  return allSpecies().find(s => s.id === id) || null;
}

/* Ce module n'a pas de classes : on fournit un objet neutre pour que le
   moteur de tenue et d'armes continue de fonctionner sans biais. */
const NO_CLASS = {
  id: "none", label: "", inject_label: false,
  tags: [], sd_signature: [],
  visual_bias: { detail_bias: [] },
  gear_bias: { weapon_bias: [], armor_weight: [], style_bias: [] },
  identity: { archetypes: [] },
};
function findRace(id)  { return currentRace(); }
function findClass(id) { return NO_CLASS; }

function findPresetById(presetId) {
  for (const cat of Object.values(state.data.outfitPresets)) {
    for (const items of Object.values(cat)) {
      const found = items.find(i => i.id === presetId);
      if (found) return found;
    }
  }
  return null;
}




function findBackgroundById(bgId) {
  for (const items of Object.values(state.data.backgrounds)) {
    const found = items.find(b => b.id === bgId);
    if (found) return found;
  }
  return null;
}


// ── Utility ──────────────────────────────────────────────────────
function pickRandom(arr) {
  if (!arr || !arr.length) return null;
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickFrom(arr) {
  return pickRandom(arr) || "";
}

function pickFew(arr, n = 1) {
  if (!arr || !arr.length) return [];
  const pool = arr.slice();
  const out  = [];
  for (let i = 0; i < n && pool.length; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

function randomInt(min, max) {
  if (max < min) return min;
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function humanize(val) {
  if (!val) return "";
  return String(val).replace(/[_-]+/g, " ").replace(/\b\w/g, m => m.toUpperCase());
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

function normalizeEmbedList(raw) {
  return String(raw || "").split(/[;,\n]+/).map(s => s.trim()).filter(Boolean);
}

function setText(elemId, text) {
  const el = document.getElementById(elemId);
  if (el) el.textContent = text;
}

function setStatus(text, isError = false) {
  if (!dom.generationStatus) return;
  dom.generationStatus.textContent = text;
  dom.generationStatus.classList.toggle("is-danger",  !!isError);
  dom.generationStatus.classList.toggle("is-success", !isError && (text === "PROMPT GENERATED" || text === "REGENERATED"));
}

async function copyToClipboard(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
    if (btn) {
      const orig = btn.textContent;
      btn.textContent = "COPIED!";
      setTimeout(() => { btn.textContent = orig; }, 1200);
    }
    setStatus("COPIED TO CLIPBOARD");
  } catch (_) {
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); setStatus("COPIED"); } catch (_) {}
    document.body.removeChild(ta);
  }
}
