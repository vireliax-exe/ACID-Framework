"use strict";

const state = {
  data: {
    charactersMaster: [],
    charactersRuntime: [],
    charactersIndex: [],
    styles: [],
    outfitPresets: [],
    fashionDb: [],
    poseAction: null,
    backgroundDb: null,
  },

  ui: {
    selectedCharacterId: "",
    selectedStyleId: "",
    selectedSeries: "",
    selectedMedium: "all",
    outfitMode: "vanilla",
    presetBehavior: "random",
    selectedPresetId: "",
    history: [],
    activeModuleId: "characterbuilder",

    currentStep: "character",
    maxUnlockedStepIndex: 0,
    hasGenerated: false,

    generatedOutfit: null,
    generatedScene: null,
   manualPoseId: "",
manualBackgroundAnchor: "",
outfitDetailMode: false,
sceneDetailMode: false,

poseRatingFilters: {
  sfw: true,
  ecchi: true,
  nsfw: false,
  extreme: false,
},

embedEnabled: true,
embedInput: "",
savedEmbeds: [],
selectedSavedEmbeds: [],
includeStyleTags: true,
  includeQualityTags: true,
  includePoseTags: true,
  includeBackgroundTags: true,
  },

  derived: {
    filteredCharacters: [],
    compatiblePresets: [],
  },
};

const STEP_ORDER = ["character", "style", "outfit", "scene", "prompt", "summary", "output"];

let ambientAudio = null;
let clickAudio = null;
let isAudioInitialized = false;
let characterSearchDebounce = null;

let audioEnabled = true;

const dom = {
  characterSearch: document.getElementById("characterSearch"),
  characterPicker: document.getElementById("characterPicker"),
  characterResults: document.getElementById("characterResults"),
  mediumFilter: document.getElementById("mediumFilter"),
  seriesFilter: document.getElementById("seriesFilter"),
  seriesPicker: document.getElementById("seriesPicker"),
  seriesSearch: document.getElementById("seriesSearch"),
  seriesResults: document.getElementById("seriesResults"),
  characterSelect: document.getElementById("characterSelect"),

  characterCardTitle: document.getElementById("characterCardTitle"),
  characterMediumChip: document.getElementById("characterMediumChip"),
  characterNamePreview: document.getElementById("characterNamePreview"),
  characterSeriesPreview: document.getElementById("characterSeriesPreview"),
  characterIdentityCount: document.getElementById("characterIdentityCount"),
  characterAppearanceCount: document.getElementById("characterAppearanceCount"),
  characterDebugBox: document.getElementById("characterDebugBox"),
  summaryCharacterData: document.getElementById("summaryCharacterData"),

  styleSelect: document.getElementById("styleSelect"),
  styleNameChip: document.getElementById("styleNameChip"),
  styleDescriptionPreview: document.getElementById("styleDescriptionPreview"),
  styleTagsPreview: document.getElementById("styleTagsPreview"),
  boostTagsPreview: document.getElementById("boostTagsPreview"),
  banTagsPreview: document.getElementById("banTagsPreview"),

  outfitModeRadios: document.querySelectorAll('input[name="outfitMode"]'),
  vanillaModePanel: document.getElementById("vanillaModePanel"),
  presetModePanel: document.getElementById("presetModePanel"),
  engineModePanel: document.getElementById("engineModePanel"),

  presetFamilySelect: document.getElementById("presetFamilySelect"),
  presetBehaviorSelect: document.getElementById("presetBehaviorSelect"),
  presetSelect: document.getElementById("presetSelect"),
  presetCount: document.getElementById("presetCount"),
  presetStatus: document.getElementById("presetStatus"),

  nsfwSlider: document.getElementById("nsfwSlider"),
  nsfwLabel: document.getElementById("nsfwLabel"),
  nsfwValue: document.getElementById("nsfwValue"),

  variationSlider: document.getElementById("variationSlider"),
  variationLabel: document.getElementById("variationLabel"),
  variationValue: document.getElementById("variationValue"),

  allowOuterwear: document.getElementById("allowOuterwear"),
  allowAccessories: document.getElementById("allowAccessories"),
  preferDressMode: document.getElementById("preferDressMode"),
  preferLayeredMode: document.getElementById("preferLayeredMode"),
  engineStatus: document.getElementById("engineStatus"),

  poseModeSelect: document.getElementById("poseModeSelect"),
backgroundModeSelect: document.getElementById("backgroundModeSelect"),
poseFamilySelect: document.getElementById("poseFamilySelect"),
backgroundStyleSelect: document.getElementById("backgroundStyleSelect"),

poseRatingSfw: document.getElementById("poseRatingSfw"),
poseRatingEcchi: document.getElementById("poseRatingEcchi"),
poseRatingNsfw: document.getElementById("poseRatingNsfw"),
poseRatingExtreme: document.getElementById("poseRatingExtreme"),

  includeStyleTags: document.getElementById("includeStyleTags"),
  includeBackgroundTags: document.getElementById("includeBackgroundTags"),
  includePoseTags: document.getElementById("includePoseTags"),
  includeQualityTags: document.getElementById("includeQualityTags"),
  qualityPresetSelect: document.getElementById("qualityPresetSelect"),
  enableEmbed: document.getElementById("enableEmbed"),
  embedInput: document.getElementById("embedInput"),
  savedEmbedList: document.getElementById("savedEmbedList"),
  saveEmbedButton: document.getElementById("saveEmbedButton"),
  clearEmbedButton: document.getElementById("clearEmbedButton"),
  embedStatusBox: document.getElementById("embedStatusBox"),

  summaryCharacter: document.getElementById("summaryCharacter"),
  summaryStyle: document.getElementById("summaryStyle"),
  summaryMode: document.getElementById("summaryMode"),
  summaryScene: document.getElementById("summaryScene"),
  summaryQualityPreset: document.getElementById("summaryQualityPreset"),
  summaryEmbeds: document.getElementById("summaryEmbeds"),
  summaryIncludeStyle: document.getElementById("summaryIncludeStyle"),
  summaryIncludeQuality: document.getElementById("summaryIncludeQuality"),
  summaryIncludePose: document.getElementById("summaryIncludePose"),
  summaryIncludeBackground: document.getElementById("summaryIncludeBackground"),
  summaryPromptConfig: document.getElementById("summaryPromptConfig"),

  promptOutputDisplay: document.getElementById("promptOutputDisplay"),
  promptOutput: document.getElementById("promptOutput"),
  outfitDebugBox: document.getElementById("outfitDebugBox"),
  sceneDebugBox: document.getElementById("sceneDebugBox"),

  primaryActionButton: document.getElementById("primaryActionButton"),
  generationStatus: document.getElementById("generationStatus"),
  randomCharacterButton: document.getElementById("randomCharacterButton"),
  randomBuildButton: document.getElementById("randomBuildButton"),
  darkBuildButton: document.getElementById("darkBuildButton"),
  copyButton: document.getElementById("copyButton"),

  tabHistory: document.getElementById("tabHistory"),
  historyModal: document.getElementById("historyModal"),
  historyBackdrop: document.getElementById("historyBackdrop"),
  historyContent: document.getElementById("historyContent"),
  clearHistoryButton: document.getElementById("clearHistoryButton"),
  closeHistoryButton: document.getElementById("closeHistoryButton"),

  backToLauncherBtn: document.getElementById("backToLauncherBtn"),
  moduleBtn: document.getElementById("moduleBtn"),
  activeModuleLabel: document.getElementById("activeModuleLabel"),
  globalModuleMenu: document.getElementById("globalModuleMenu"),

  workspaceTitle: document.getElementById("workspaceTitle"),
  outfitDetailToggle: document.getElementById("outfitDetailToggle"),
  sceneDetailToggle: document.getElementById("sceneDetailToggle"),
  wizardSteps: document.querySelectorAll(".wizard-step"),
  stepPanels: document.querySelectorAll(".workspace-step"),
};

const DATA_ROOT = "./Data/Database";

const DATA_PATHS = {
  charactersMaster: `${DATA_ROOT}/characters_master.json`,
  charactersRuntime: `${DATA_ROOT}/characters_runtime.json`,
  charactersIndex: `${DATA_ROOT}/characters_index.json`,
  styles: `${DATA_ROOT}/styles.json`,
  outfitPresets: `${DATA_ROOT}/outfit_preset.json`,
  fashionDb: `${DATA_ROOT}/fashion_db.json`,
  poseAction: `${DATA_ROOT}/pose_action.json`,
  backgroundDb: `${DATA_ROOT}/background_db.json`,
};

const QUALITY_PRESETS = {
  illustrious_anime: ["masterpiece", "best_quality", "highly_detailed", "absurdres", "anime_style", "RAW color", "flat lines"],
  illustrious_default: ["masterpiece", "best_quality", "highly_detailed", "absurdres"],
  NoobAI_default: ["masterpiece", "best quality", "newest", "absurdres", "highres", "very_awa"],
  None: [],
};

const SILHOUETTES = [
  {
    id: "covered_casual",
    label: "Covered Casual",
    weight: 1,
    revealMin: 0.0,
    revealMax: 0.28,
    freedomMin: 0.0,
    freedomMax: 0.55,
    styles: [
      "casual",
      "modern",
      "minimalist",
      "smart_casual",
      "academic"
    ],
    requiredSlots: ["top", "bottom", "footwear"],
    optionalSlots: ["outerwear", "accessories: legwear", "accessories", "jewelry"],
    slotWeights: {
      outerwear: 0.30,
      "accessories: legwear": 0.20,
      accessories: 0.28,
      jewelry: 0.20
    }
  },

  {
    id: "summer_light",
    label: "Summer Light",
    weight: 1,
    revealMin: 0.10,
    revealMax: 0.45,
    freedomMin: 0.0,
    freedomMax: 0.75,
    styles: [
      "summer",
      "beachwear",
      "travel",
      "boho",
      "soft_street"
    ],
    requiredSlots: ["top", "bottom", "footwear"],
    optionalSlots: ["onesies", "accessories: hair/head", "jewelry", "accessories"],
    slotWeights: {
      onesies: 0.22,
      "accessories: hair/head": 0.35,
      jewelry: 0.28,
      accessories: 0.24
    }
  },

  {
    id: "layered_streetwear",
    label: "Layered Streetwear",
    weight: 1,
    revealMin: 0.10,
    revealMax: 0.55,
    freedomMin: 0.25,
    freedomMax: 1.0,
    styles: [
      "streetwear",
      "soft_street",
      "grunge",
      "retro_90s",
      "y2k",
      "techwear"
    ],
    requiredSlots: ["top", "bottom", "footwear"],
    optionalSlots: ["outerwear", "accessories: waist", "accessories: face", "accessories", "jewelry"],
    slotWeights: {
      outerwear: 0.72,
      "accessories: waist": 0.35,
      "accessories: face": 0.22,
      accessories: 0.38,
      jewelry: 0.26
    }
  },

  {
    id: "smart_minimal",
    label: "Smart Minimal",
    weight: 1,
    revealMin: 0.0,
    revealMax: 0.38,
    freedomMin: 0.0,
    freedomMax: 0.70,
    styles: [
      "office",
      "business",
      "formal",
      "minimalist",
      "designer",
      "smart_casual"
    ],
    requiredSlots: ["top", "bottom", "footwear"],
    optionalSlots: ["outerwear", "accessories: legwear", "jewelry", "accessories"],
    slotWeights: {
      outerwear: 0.48,
      "accessories: legwear": 0.24,
      jewelry: 0.34,
      accessories: 0.18
    }
  },

  {
    id: "romantic_dress",
    label: "Romantic Dress",
    weight: 1,
    revealMin: 0.08,
    revealMax: 0.55,
    freedomMin: 0.0,
    freedomMax: 0.85,
    styles: [
      "romantic",
      "coquette",
      "formal",
      "cocktail",
      "luxury",
      "designer"
    ],
    requiredSlots: ["onesies", "footwear"],
    optionalSlots: ["outerwear", "accessories: legwear", "accessories: hair/head", "jewelry", "accessories"],
    slotWeights: {
      outerwear: 0.30,
      "accessories: legwear": 0.42,
      "accessories: hair/head": 0.34,
      jewelry: 0.36,
      accessories: 0.20
    }
  },

  {
    id: "sport_athleisure",
    label: "Sport Athleisure",
    weight: 1,
    revealMin: 0.05,
    revealMax: 0.48,
    freedomMin: 0.0,
    freedomMax: 0.75,
    styles: [
      "sport",
      "athleisure",
      "tennis",
      "golf",
      "dancewear",
      "skiwear"
    ],
    requiredSlots: ["top", "bottom", "footwear"],
    optionalSlots: ["outerwear", "accessories: legwear", "accessories: hair/head", "accessories"],
    slotWeights: {
      outerwear: 0.34,
      "accessories: legwear": 0.36,
      "accessories: hair/head": 0.22,
      accessories: 0.16
    }
  },

  {
    id: "revealing_partywear",
    label: "Revealing Partywear",
    weight: 1,
    revealMin: 0.42,
    revealMax: 0.90,
    freedomMin: 0.20,
    freedomMax: 1.0,
    styles: [
      "clubwear",
      "partywear",
      "evening",
      "stage",
      "idol",
      "designer",
      "y2k"
    ],
    requiredSlots: ["top", "bottom", "footwear"],
    optionalSlots: ["underwear", "accessories: legwear", "jewelry", "accessories", "outerwear"],
    slotWeights: {
      underwear: 0.34,
      "accessories: legwear": 0.52,
      jewelry: 0.34,
      accessories: 0.26,
      outerwear: 0.14
    }
  },

  {
    id: "underlayer_outerwear",
    label: "Underlayer Outerwear",
    weight: 1,
    revealMin: 0.52,
    revealMax: 1.0,
    freedomMin: 0.30,
    freedomMax: 1.0,
    styles: [
      "clubwear",
      "designer",
      "cyberpunk",
      "goth",
      "soft_goth",
      "partywear",
      "techwear"
    ],
    requiredSlots: ["underwear", "outerwear", "footwear"],
    optionalSlots: ["bottom", "accessories: legwear", "accessories: waist", "jewelry", "accessories"],
    slotWeights: {
      bottom: 0.48,
      "accessories: legwear": 0.55,
      "accessories: waist": 0.42,
      jewelry: 0.30,
      accessories: 0.26
    }
  },

  {
    id: "full_underwear",
    label: "Full Underwear",
    weight: 1,
    revealMin: 0.72,
    revealMax: 1.0,
    freedomMin: 0.0,
    freedomMax: 1.0,
    styles: [
      "sleepwear",
      "romantic",
      "coquette",
      "clubwear",
      "partywear",
      "luxury",
      "designer",
      "summer",
      "beachwear"
    ],
    requiredSlots: ["underwear"],
    optionalSlots: ["accessories: legwear", "jewelry", "accessories", "footwear", "outerwear"],
    slotWeights: {
      "accessories: legwear": 0.58,
      jewelry: 0.34,
      accessories: 0.22,
      footwear: 0.30,
      outerwear: 0.08
    }
  }
];

const BACKGROUND_THEME_MAP = {
  auto: [],
  urban: [
    "modern",
    "casual",
    "streetwear",
    "business",
    "sportswear",
    "school_uniform"
  ],
  interior: [
    "vanilla",
    "modern",
    "casual",
    "business",
    "victorian"
  ],
  nature: [
    "fantasy",
    "beach",
    "winter"
  ],
  luxury: [
    "formal",
    "royal",
    "victorian"
  ],
  fantasy: [
    "fantasy",
    "mage",
    "knight",
    "magical_girl",
    "royal"
  ],
  dark: [
    "dark_fantasy",
    "gothic",
    "horror",
    "occult",
    "eldritch"
  ],
  scifi: [
    "sci_fi",
    "cyberpunk",
    "space",
    "mecha_pilot",
    "steampunk"
  ],
  military: [
    "military",
    "post_apocalyptic",
    "knight"
  ],
  performance: [
    "idol",
    "formal",
    "magical_girl",
    "retro_80s",
    "y2k"
  ],
  seasonal: [
    "beach",
    "winter"
  ],
  retro: [
    "retro_80s",
    "y2k",
    "victorian",
    "steampunk"
  ],
  japanese: [
    "samurai",
    "ninja",
    "school_uniform"
  ],
  monochrome: [
    "monochrome"
  ]
};

const STYLE_TO_BACKGROUND_POOL = {
  modern: ["modern", "casual", "business"],
  casual: ["casual", "modern", "school_uniform"],
  streetwear: ["streetwear", "modern", "retro_80s", "y2k"],
  sportswear: ["sportswear", "modern", "casual"],
  formal: ["formal", "business", "royal"],
  business: ["business", "modern", "formal"],
  royal: ["royal", "formal", "fantasy"],
  fantasy: ["fantasy", "mage", "knight"],
  dark_fantasy: ["dark_fantasy", "occult", "eldritch", "gothic"],
  mage: ["mage", "fantasy", "occult"],
  knight: ["knight", "fantasy", "royal"],
  sci_fi: ["sci_fi", "space", "mecha_pilot"],
  cyberpunk: ["cyberpunk", "sci_fi"],
  military: ["military", "post_apocalyptic"],
  post_apocalyptic: ["post_apocalyptic", "military"],
  idol: ["idol", "y2k", "retro_80s"],
  magical_girl: ["magical_girl", "idol", "fantasy"],
  school_uniform: ["school_uniform", "casual", "modern"],
  gothic: ["gothic", "dark_fantasy", "victorian"],
  victorian: ["victorian", "formal", "gothic"],
  steampunk: ["steampunk", "victorian", "sci_fi"],
  horror: ["horror", "occult", "dark_fantasy"],
  occult: ["occult", "eldritch", "dark_fantasy"],
  eldritch: ["eldritch", "occult", "dark_fantasy"],
  beach: ["beach"],
  winter: ["winter"],
  retro_80s: ["retro_80s", "y2k"],
  y2k: ["y2k", "retro_80s", "modern"],
  samurai: ["samurai", "fantasy"],
  ninja: ["ninja", "samurai", "dark_fantasy"]
};

function clamp01(value) {
  const n = Number(value);
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function smoothstep(edge0, edge1, x) {
  if (edge0 === edge1) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function getRevealLevel() {
  const raw = Number(dom.nsfwSlider?.value || 0) / 100;

  // Courbe douce :
  // - bas du slider plus progressif
  // - milieu exploitable
  // - haut du slider plus sensible sans être brutal
  const curved =
    (raw * 0.55) +
    (raw * raw * 0.30) +
    (raw * raw * raw * 0.15);

  return clamp01(curved);
}

function getStylingFreedom() {
  const raw = Number(dom.variationSlider?.value || 0) / 100;

  // On veut éviter les gros paliers morts.
  // Donc on garde une vraie progression continue,
  // avec un léger boost au milieu/haut pour sentir davantage la différence.
  const curved =
    (raw * 0.50) +
    (Math.pow(raw, 1.35) * 0.30) +
    (Math.pow(raw, 2.2) * 0.20);

  return clamp01(curved);
}

function computeStyleAffinity(itemOrStyleList, selectedStyleId) {
  if (!itemOrStyleList || !selectedStyleId) return 0;

  const styles = Array.isArray(itemOrStyleList)
    ? itemOrStyleList
    : Array.isArray(itemOrStyleList.styles)
      ? itemOrStyleList.styles
      : Array.isArray(itemOrStyleList.styleTags)
        ? itemOrStyleList.styleTags
        : [];

  if (!styles.length) return 0;

  if (styles.includes(selectedStyleId)) return 1;

  // Bonus léger si le style sélectionné partage un "voisinage" lexical
  // ex: retro_90s / retro_2000s, clubwear / partywear, etc.
  const selectedWords = selectedStyleId.split(/[_-]+/).filter(Boolean);

  let best = 0;
  for (const style of styles) {
    const words = String(style).split(/[_-]+/).filter(Boolean);
    const overlap = words.filter((w) => selectedWords.includes(w)).length;
    if (!overlap) continue;

    const score = overlap / Math.max(words.length, selectedWords.length);
    if (score > best) best = score;
  }

  return best * 0.55;
}

function pickSilhouette(style) {
  const selectedStyleId = style?.id || "";
  const reveal = getRevealLevel();
  const freedom = getStylingFreedom();

  const candidates = SILHOUETTES.map((silhouette) => {
    const baseWeight = Number(silhouette.weight ?? 1) || 1;
    const affinity = computeStyleAffinity(silhouette.styles || [], selectedStyleId);

    const revealMin = Number(silhouette.revealMin ?? 0);
    const revealMax = Number(silhouette.revealMax ?? 1);
    const freedomMin = Number(silhouette.freedomMin ?? 0);
    const freedomMax = Number(silhouette.freedomMax ?? 1);

    // Compatibilité "fenêtre" douce
    const revealIn =
      smoothstep(revealMin - 0.18, revealMin + 0.08, reveal) *
      (1 - smoothstep(revealMax - 0.08, revealMax + 0.18, reveal));

    const freedomIn =
      smoothstep(freedomMin - 0.18, freedomMin + 0.08, freedom) *
      (1 - smoothstep(freedomMax - 0.08, freedomMax + 0.18, freedom));

    // Bonus de style :
    // - faible freedom = on respecte davantage le style choisi
    // - forte freedom = on laisse davantage vivre des silhouettes plus éloignées
    const styleBias = 1 + (affinity * (1.15 - freedom * 0.65));

    // Un peu de diversité continue :
    // plus la freedom est haute, plus les silhouettes marginales restent viables
    const diversityFloor = 0.18 + freedom * 0.42;

    const windowScore = Math.max(diversityFloor, revealIn * freedomIn);

    // Petit bonus spécifique pour full_underwear :
    // doit rester rare sauf reveal haut
    let specialBias = 1;
    if (silhouette.id === "full_underwear") {
      specialBias = 0.08 + smoothstep(0.70, 0.98, reveal) * 1.65;
    }

    // underlayer_outerwear devient nettement plus intéressant
    // quand reveal monte mais sans être exclusif
    if (silhouette.id === "underlayer_outerwear") {
      specialBias *= 0.75 + smoothstep(0.30, 0.90, reveal) * 0.95;
    }

    // layered silhouettes favorisées avec la freedom
    if (
      silhouette.id === "layered_streetwear" ||
      silhouette.id === "covered_casual"
    ) {
      specialBias *= 0.9 + smoothstep(0.15, 0.85, freedom) * 0.55;
    }

    // silhouettes plus sexy favorisées par reveal
    if (
      silhouette.id === "revealing_partywear" ||
      silhouette.id === "underlayer_outerwear"
    ) {
      specialBias *= 0.8 + smoothstep(0.22, 0.95, reveal) * 0.9;
    }

    const finalWeight = Math.max(
      0.001,
      baseWeight * windowScore * styleBias * specialBias
    );

    return {
      ...silhouette,
      _debug: {
        baseWeight,
        affinity,
        reveal,
        freedom,
        revealIn,
        freedomIn,
        styleBias,
        diversityFloor,
        windowScore,
        specialBias,
        finalWeight
      },
      weight: finalWeight
    };
  });

  return weightedPick(candidates);
}

function getFreedomExpandedPool(items, freedom) {
  if (!items || !items.length) return [];

  const sorted = items
    .slice()
    .sort((a, b) => (Number(b.weight || 1) - Number(a.weight || 1)));

  const minKeep = Math.min(3, sorted.length);
  const extra = Math.floor((sorted.length - minKeep) * freedom);
  const keepCount = Math.max(minKeep, minKeep + extra);

  return sorted.slice(0, keepCount);
}

function getSilhouetteSlotWeight(silhouette, slotName, fallback = 0) {
  return Number(silhouette?.slotWeights?.[slotName] ?? fallback) || 0;
}

function invalidateGeneratedScene() {
  state.ui.generatedScene = null;
}

function getAllPoseEntries() {
  return Array.isArray(state.data.poseAction?.entries)
    ? state.data.poseAction.entries
    : [];
}

function getPoseEntriesByFamily(family) {
  const entries = getAllPoseEntries();
  const enabledRatings = getEnabledPoseRatings();

  const filteredByRating = entries.filter((entry) => {
    const rating = safeText(entry.rating_group || "sfw").toLowerCase();
    return enabledRatings.includes(rating);
  });

  if (!family || family === "all") return filteredByRating;

  return filteredByRating.filter(
    (entry) => safeText(entry.family) === safeText(family)
  );
}

function getManualPoseEntry() {
  const manualId = safeText(state.ui.manualPoseId || "");
  if (!manualId) return null;

  return getAllPoseEntries().find(
    (entry) => safeText(entry.id) === manualId
  ) || null;
}

function clearManualPoseSelection() {
  state.ui.manualPoseId = "";
}

function getEnabledPoseRatings() {
  return Object.entries(state.ui.poseRatingFilters)
    .filter(([, enabled]) => !!enabled)
    .map(([rating]) => rating);
}

function selectManualPose(poseId) {
  state.ui.manualPoseId = safeText(poseId || "");
  invalidateGeneratedScene();

  const style = getSelectedStyle();
  const poseResult = buildPoseTags(style);
  const bgResult = buildBackgroundTags(style);

  state.ui.generatedScene = {
    pose: poseResult,
    background: bgResult
  };

  renderSceneBreakdown();
  updateSummary();
  setStatus("POSE SELECTED");
}

function renderManualPoseList() {
  if (!dom.sceneDebugBox) return;

  const family = safeText(dom.poseFamilySelect?.value || "all");
  const entries = getPoseEntriesByFamily(family);

  if (!entries.length) {
    dom.sceneDebugBox.innerHTML = `
      <div class="mini-status">
        No pose available for this family.
      </div>
    `;
    return;
  }

  const currentManualId = safeText(state.ui.manualPoseId || "");

  dom.sceneDebugBox.innerHTML = `
    <div class="scene-picker-grid">
      ${entries.map((entry) => {
        const entryId = safeText(entry.id);
        const isActive = entryId === currentManualId;

        return `
          <button
            type="button"
            class="scene-pick-btn${isActive ? " is-active" : ""}"
            data-pose-id="${escapeHtml(entryId)}"
            title="${escapeHtml(humanizeToken(entryId))}"
          >
            ${escapeHtml(humanizeToken(entryId))}
          </button>
        `;
      }).join("")}
    </div>
  `;

  dom.sceneDebugBox.querySelectorAll(".scene-pick-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectManualPose(btn.dataset.poseId || "");
    });
  });
}

function renderSceneBreakdown() {
  if (!dom.sceneDebugBox) return;

  const poseMode = safeText(dom.poseModeSelect?.value || "off");
  const bgMode = safeText(dom.backgroundModeSelect?.value || "off");

  if (poseMode === "manual" && !state.ui.manualPoseId) {
    renderManualPoseList();
    return;
  }

  if (bgMode === "manual" && !state.ui.manualBackgroundAnchor) {
  renderManualBackgroundList();
  return;
}

  const poseResult = state.ui.generatedScene?.pose || {
    tags: [],
    debugLines: ["Off"]
  };

  const bgResult = state.ui.generatedScene?.background || {
    tags: [],
    debugLines: ["Off"]
  };

const activeRatings = Object.entries(state.ui.poseRatingFilters || {})
  .filter(([k, v]) => v)
  .map(([k]) => k.toUpperCase());

    if (state.ui.sceneDetailMode) {
   const lines = [
  "POSE",
  ...(activeRatings.length ? [`Rating: ${activeRatings.join(" | ")}`] : []),
  ...(poseResult?.debugLines?.length ? poseResult.debugLines : ["Off"]),
  "",
  "BACKGROUND",
  ...(bgResult?.debugLines?.length ? bgResult.debugLines : ["Off"])
];

    dom.sceneDebugBox.textContent = lines.join("\n");
    return;
  }

  const poseTags = Array.isArray(poseResult?.tags) ? poseResult.tags : [];
  const bgTags = Array.isArray(bgResult?.tags) ? bgResult.tags : [];

  const lines = [
    "POSE",
    ...(poseTags.length ? poseTags.map((tag) => `• ${humanizeToken(tag)}`) : ["Off"]),
    "",
    "BACKGROUND",
    ...(bgTags.length ? bgTags.map((tag) => `• ${humanizeToken(tag)}`) : ["Off"])
  ];

  dom.sceneDebugBox.textContent = lines.join("\n");
}

function getAllBackgroundStyleKeys() {
  const dbStyles =
    state.data.backgroundDb?.styles &&
    typeof state.data.backgroundDb.styles === "object"
      ? Object.keys(state.data.backgroundDb.styles)
      : [];

  const keys = [...dbStyles];

  if (state.data.backgroundDb?.special_sets?.monochrome?.length) {
    keys.push("monochrome");
  }

  return Array.from(new Set(keys));
}

function getBackgroundEntriesForStyle(styleKey) {
  if (!styleKey) return [];

  if (styleKey === "monochrome") {
    return Array.isArray(state.data.backgroundDb?.special_sets?.monochrome)
      ? state.data.backgroundDb.special_sets.monochrome
      : [];
  }

  const stylePools = state.data.backgroundDb?.styles || {};
  return Array.isArray(stylePools[styleKey]) ? stylePools[styleKey] : [];
}

function clearManualBackgroundSelection() {
  state.ui.manualBackgroundAnchor = "";
}

function selectManualBackground(anchor) {
  state.ui.manualBackgroundAnchor = safeText(anchor || "");
  invalidateGeneratedScene();

  const style = getSelectedStyle();

  const poseResult = buildPoseTags(style);
  const bgResult = buildBackgroundTags(style);

  state.ui.generatedScene = {
    pose: poseResult,
    background: bgResult
  };

  renderSceneBreakdown();
  updateSummary();
  setStatus("BACKGROUND SELECTED");
}

function renderManualBackgroundList() {
  if (!dom.sceneDebugBox) return;

  const theme = safeText(dom.backgroundStyleSelect?.value || "auto");
  const style = getSelectedStyle();
  const stylePool = getBackgroundStylePoolFromTheme(theme, style?.id || "");

  let entries = [];

  stylePool.forEach((styleKey) => {
    entries = entries.concat(getBackgroundEntriesForStyle(styleKey));
  });

  const uniqueEntries = [];
  const seen = new Set();

  entries.forEach((entry) => {
    const anchor = safeText(entry.anchor);
    if (!anchor || seen.has(anchor)) return;
    seen.add(anchor);
    uniqueEntries.push(entry);
  });

  if (!uniqueEntries.length) {
    dom.sceneDebugBox.innerHTML = `
      <div class="mini-status">
        No background available.
      </div>
    `;
    return;
  }

  const current = safeText(state.ui.manualBackgroundAnchor || "");

  dom.sceneDebugBox.innerHTML = `
    <div class="scene-picker-grid">
      ${uniqueEntries.map((entry) => {
        const anchor = safeText(entry.anchor);
        const active = anchor === current;

        return `
          <button
            type="button"
            class="scene-pick-btn${active ? " is-active" : ""}"
            data-anchor="${escapeHtml(anchor)}"
            title="${escapeHtml(humanizeToken(anchor))}"
          >
            ${escapeHtml(humanizeToken(anchor))}
          </button>
        `;
      }).join("")}
    </div>
  `;

  dom.sceneDebugBox.querySelectorAll(".scene-pick-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectManualBackground(btn.dataset.anchor || "");
    });
  });
}

function getManualBackgroundEntry() {
  const manualAnchor = safeText(state.ui.manualBackgroundAnchor || "");
  if (!manualAnchor) return null;

  const styleKeys = getAllBackgroundStyleKeys();

  for (const key of styleKeys) {
    const entries = getBackgroundEntriesForStyle(key);
    const match = entries.find(
      (entry) => safeText(entry.anchor) === manualAnchor
    );
    if (match) return match;
  }

  return null;
}

function getBackgroundStylePoolFromCharacterStyle(selectedStyleId) {
  return STYLE_TO_BACKGROUND_POOL[selectedStyleId] || ["vanilla"];
}

function getBackgroundStylePoolFromTheme(themeId, selectedStyleId) {
  if (themeId === "all") {
    return getAllBackgroundStyleKeys();
  }

  if (!themeId || themeId === "auto") {
    return getBackgroundStylePoolFromCharacterStyle(selectedStyleId);
  }

  return BACKGROUND_THEME_MAP[themeId] || ["vanilla"];
}

// ===== ASSETS (prod/dev) =====
function getAssetsBaseUrl() {
  try {
    const fsNode = window.require?.('fs');
    const pathNode = window.require?.('path');

    if (fsNode && pathNode && typeof process !== 'undefined' && process?.resourcesPath) {
      const candidate = pathNode.join(process.resourcesPath, 'assets');
      if (fsNode.existsSync(candidate)) {
        return `file:///${String(candidate).replace(/\\/g, '/')}/`;
      }
    }
  } catch (_) {}

  return new URL('../../../assets/', document.baseURI).href;
}

function loadAudioPreference() {
  try {
    const saved = localStorage.getItem("acidfw_audio_enabled");
    if (saved === null) {
      audioEnabled = true;
    } else {
      audioEnabled = saved === "true";
    }
  } catch (_) {
    audioEnabled = true;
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

function initAudio() {
  if (isAudioInitialized) return;

  try {
    const audioPath = getAssetsBaseUrl();

    ambientAudio = new Audio(audioPath + "static.mp3");
    ambientAudio.loop = true;
    ambientAudio.volume = 0.12;

    clickAudio = new Audio(audioPath + "crt_click.mp3");
    clickAudio.volume = 0.28;

    isAudioInitialized = true;
    console.log("✅ Audio initialized");
  } catch (error) {
    console.warn("❌ Failed to initialize audio:", error);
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

  document.removeEventListener("click", enableAudio);
  document.removeEventListener("keydown", enableAudio);
  document.removeEventListener("touchstart", enableAudio);
}

window.addEventListener("message", (event) => {
  const data = event?.data;
  if (!data || data.type !== "ACID_AUDIO_STATE") return;

  audioEnabled = !!data.enabled;

  try {
    localStorage.setItem("acidfw_audio_enabled", String(audioEnabled));
  } catch (_) {}

  applyAudioState();

  console.log("🎛️ Audio state received from launcher:", audioEnabled);
});


// ── Prompt output renderer — coloured blocks ─────────────────────
const CB_BLOCK_COLORS = [
  "#c0a8ff",  // embeds      — violet
  "#7dc4a8",  // identity    — teal
  "#e0b870",  // outfit      — amber (CB orange tint)
  "#7de8e8",  // style       — cyan
  "#e07898",  // pose        — rose
  "#78b8e0",  // background  — sky
  "#a8c890",  // quality     — soft green
];

const CB_BLOCK_LABELS = [
  "EMBEDS", "CHARACTER", "OUTFIT", "STYLE", "POSE", "BACKGROUND", "QUALITY"
];

function renderPromptOutput(rawPrompt) {
  if (dom.promptOutput) dom.promptOutput.value = rawPrompt;

  const display = dom.promptOutputDisplay;
  if (!display) return;

  if (!rawPrompt) {
    display.innerHTML = '<span class="prompt-placeholder">Generated prompt will appear here...</span>';
    return;
  }

  const blocks = rawPrompt.split(",\n");

  display.innerHTML = blocks.map((block, i) => {
    const color = CB_BLOCK_COLORS[i] || "#dde5ed";
    const tags = block.split(",").map(t => t.trim()).filter(Boolean);
    const tagSpans = tags.map(t =>
      `<span class="prompt-tag" style="color:${color};">${escapeHtml(t)}</span>`
    ).join('<span class="prompt-comma">, </span>');
    return `<span class="prompt-block">${tagSpans}</span>`;
  }).join('<span class="prompt-nl">,<br/></span>');
}


// ── Quick build functions ─────────────────────────────────────────

function doRandomBuild() {
  // Random character from current filters
  const pool = getRandomCharacterPool();
  if (!pool.length) { setStatus("NO CHARACTERS IN FILTER", true); return; }
  const char = pickRandom(pool);
  if (!char) return;
  selectCharacterById(char.character);

  // Random style
  if (state.data.styles.length) {
    const s = pickRandom(state.data.styles);
    state.ui.selectedStyleId = s.id;
    if (dom.styleSelect) dom.styleSelect.value = s.id;
    updateStylePanel();
  }

  // Outfit: engine mode at low-medium reveal
  state.ui.outfitMode = "engine";
  document.querySelectorAll('input[name="outfitMode"]').forEach(r => {
    r.checked = r.value === "engine";
  });
  updateOutfitModePanels();

  // Pose: random, SFW + Ecchi only
  const savedFilters = { ...state.ui.poseRatingFilters };
  state.ui.poseRatingFilters = { sfw: true, ecchi: true, nsfw: false, extreme: false };
  if (dom.poseModeSelect) dom.poseModeSelect.value = "random";
  if (dom.backgroundModeSelect) dom.backgroundModeSelect.value = "random";

  // Unlock all and generate
  STEP_ORDER.forEach(s => unlockStep(s));
  invalidateGeneratedOutfit();
  previewOutfit();
  previewScene();
  generatePrompt();

  // Restore pose filters
  state.ui.poseRatingFilters = savedFilters;

  setCurrentStep("output");
  setStatus("RANDOM BUILD GENERATED");
}

function doDarkBuild() {
  // Random character
  const pool = getRandomCharacterPool();
  if (!pool.length) { setStatus("NO CHARACTERS IN FILTER", true); return; }
  const char = pickRandom(pool);
  if (!char) return;
  selectCharacterById(char.character);

  // Random style
  if (state.data.styles.length) {
    const s = pickRandom(state.data.styles);
    state.ui.selectedStyleId = s.id;
    if (dom.styleSelect) dom.styleSelect.value = s.id;
    updateStylePanel();
  }

  // Outfit: engine mode at high reveal
  state.ui.outfitMode = "engine";
  document.querySelectorAll('input[name="outfitMode"]').forEach(r => {
    r.checked = r.value === "engine";
  });
  updateOutfitModePanels();
  if (dom.nsfwSlider) dom.nsfwSlider.value = String(Math.floor(55 + Math.random() * 45));
  updateSliderDisplays();

  // Pose: NSFW + Extreme (weighted nsfw x2), no weapon
  const savedFilters = { ...state.ui.poseRatingFilters };
  state.ui.poseRatingFilters = { sfw: false, ecchi: false, nsfw: true, extreme: true };
  if (dom.poseModeSelect) dom.poseModeSelect.value = "random";
  if (dom.backgroundModeSelect) dom.backgroundModeSelect.value = "random";

  // Unlock all and generate
  STEP_ORDER.forEach(s => unlockStep(s));
  invalidateGeneratedOutfit();
  previewOutfit();

  // Weighted pose pick — nsfw x2 over extreme
  const allPoses = getAllPoseEntries().filter(entry => {
    const r = safeText(entry.rating_group || "sfw").toLowerCase();
    return r === "nsfw" || r === "extreme";
  });
  const WEIGHT_MAP = { nsfw: 2.0, extreme: 1.0 };
  if (allPoses.length) {
    const weighted = allPoses.map(p => ({
      ...p,
      weight: WEIGHT_MAP[safeText(p.rating_group || "").toLowerCase()] || 1.0
    }));
    const pickedPose = weightedPick(weighted);
    if (pickedPose) {
      state.ui.manualPoseId = pickedPose.id;
    }
  }

  previewScene();
  generatePrompt();

  // Restore
  state.ui.poseRatingFilters = savedFilters;

  setCurrentStep("output");
  setStatus("DARK BUILD GENERATED");
}

document.addEventListener("DOMContentLoaded", init);

async function init() {
  try {
    setStatus("LOADING...");
    loadAudioPreference();
    loadHistoryFromStorage();
    loadEmbedsFromStorage();
    bindEvents();
    document.addEventListener("click", enableAudio, { once: true });
    document.addEventListener("keydown", enableAudio, { once: true });
    document.addEventListener("touchstart", enableAudio, { once: true });

    initAudio();
    applyAudioState();

    await loadAllData();
    normalizeData();
    populateAllControls();
    restoreDefaults();
    updateAllPanels();
    renderHistory();
    setStatus("READY");
  } catch (error) {
    console.error("Initialization error:", error);
    setStatus("LOAD ERROR", true);
    renderPromptOutput(`Initialization error:\n${error.message}`);
  }
}

async function loadAllData() {
  const [
    charactersMaster,
    charactersRuntime,
    charactersIndex,
    styles,
    outfitPresets,
    fashionDb,
    poseAction,
    backgroundDb,
  ] = await Promise.all([
    fetchJsonSafe(DATA_PATHS.charactersMaster, []),
    fetchJsonSafe(DATA_PATHS.charactersRuntime, []),
    fetchJsonSafe(DATA_PATHS.charactersIndex, []),
    fetchJsonSafe(DATA_PATHS.styles, []),
    fetchJsonSafe(DATA_PATHS.outfitPresets, []),
    fetchJsonSafe(DATA_PATHS.fashionDb, []),
    fetchJsonSafe(DATA_PATHS.poseAction, null),
    fetchJsonSafe(DATA_PATHS.backgroundDb, null),
  ]);

  state.data.charactersMaster = charactersMaster;
  state.data.charactersRuntime = charactersRuntime;
  state.data.charactersIndex = charactersIndex;
  state.data.styles = styles;
  state.data.outfitPresets = outfitPresets;
  state.data.fashionDb = fashionDb;
  state.data.poseAction = poseAction;
  state.data.backgroundDb = backgroundDb;
}

async function fetchJsonSafe(path, fallback) {
  try {
    const res = await fetch(path);
    if (!res.ok) throw new Error(`Failed to fetch ${path} (${res.status})`);
    return await res.json();
  } catch (error) {
    console.warn(`Could not load ${path}:`, error);
    return fallback;
  }
}

function normalizeData() {
  state.data.charactersMaster = normalizeCharacters(state.data.charactersMaster, "master");
  state.data.charactersRuntime = normalizeCharacters(state.data.charactersRuntime, "runtime");
  state.data.charactersIndex = normalizeCharactersIndex(state.data.charactersIndex);
  state.data.styles = normalizeStyles(state.data.styles);
  state.data.outfitPresets = normalizePresets(state.data.outfitPresets);
  state.data.fashionDb = normalizeFashionDb(state.data.fashionDb);
}

function normalizeCharacters(raw, sourceName) {
  if (!raw) return [];

  if (Array.isArray(raw)) {
    return raw.map((entry) => normalizeCharacterEntry(entry, sourceName)).filter(Boolean);
  }

  if (sourceName === "runtime" && raw.characters && typeof raw.characters === "object" && !Array.isArray(raw.characters)) {
    return Object.entries(raw.characters)
      .map(([id, entry]) => normalizeCharacterEntry({ id, ...entry }, sourceName))
      .filter(Boolean);
  }

  if (Array.isArray(raw.characters)) {
    return raw.characters.map((entry) => normalizeCharacterEntry(entry, sourceName)).filter(Boolean);
  }

  return [];
}

function normalizeCharacterEntry(entry, sourceName) {
  if (!entry || typeof entry !== "object") return null;

  const characterId = entry.character || entry.id || entry.slug || entry.name || "";
  if (!characterId) return null;

  const meta = entry.meta || {};
  const tagBlock = entry.tags || {};

  const seriesValue = entry.series ?? meta.series ?? entry.franchise ?? "unknown_series";
  const mediumValue = entry.medium ?? entry.mediums ?? entry.media ?? meta.mediums ?? {
    primary: entry.medium_primary,
    secondary: entry.medium_secondary
  };

  const identityValue = entry.identity_tags ?? entry.identity ?? tagBlock.identity ?? [];
  const appearanceValue = entry.appearance_tags ?? entry.appearance ?? tagBlock.appearance ?? [];
  const outfitValue = entry.default_outfit_tags ?? entry.default_outfit ?? tagBlock.outfit ?? [];

  return {
    source: sourceName,
    character: safeText(characterId),
    displayName: cleanDisplayName(entry.display_name || entry.label || entry.name || humanizeToken(characterId)),
    series: normalizeSeries(seriesValue),
    mediums: normalizeMediums(mediumValue),
    identityTags: normalizeStringArray(identityValue),
    appearanceTags: normalizeStringArray(appearanceValue),
    defaultOutfitTags: normalizeStringArray(outfitValue),
    aliases: normalizeStringArray(entry.aliases || entry.search_terms),
    raw: entry,
  };
}

function normalizeCharactersIndex(raw) {
  if (!raw) return [];

  const arr =
    Array.isArray(raw) ? raw :
    Array.isArray(raw.characters) ? raw.characters :
    Array.isArray(raw.index) ? raw.index :
    [];

  return arr
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;

      const id =
        safeText(entry.character) ||
        safeText(entry.id) ||
        safeText(entry.slug) ||
        safeText(entry.name);

      if (!id) return null;

      return {
        character: id,
        displayName: cleanDisplayName(entry.display_name || entry.label || entry.name || humanizeToken(id)),
        series: normalizeSeries(entry.series || entry.franchise || ""),
        mediums: normalizeMediums({
          primary: entry.medium_primary,
          secondary: entry.medium_secondary
        }),
        aliases: normalizeStringArray(entry.aliases || entry.search_terms),
        raw: entry,
      };
    })
    .filter(Boolean);
}

function normalizeStyles(raw) {
  if (!raw) return [];
  const stylesArray = Array.isArray(raw) ? raw : Array.isArray(raw.styles) ? raw.styles : [];

  return stylesArray.map((style) => ({
    id: safeText(style.id || style.style || style.label || ""),
    label: safeText(style.label || humanizeToken(style.id || "")),
    description: safeText(style.description || ""),
    styleTags: normalizeStringArray(style.styleTags || style.style_tags),
    boostTags: normalizeStringArray(style.boostTags || style.boost_tags),
    banTags: normalizeStringArray(style.banTags || style.ban_tags),
    raw: style,
  })).filter((s) => s.id);
}

function normalizePresets(raw) {
  if (!raw) return [];

  const presetsArray =
    Array.isArray(raw) ? raw :
    Array.isArray(raw.presets) ? raw.presets :
    Array.isArray(raw.outfits) ? raw.outfits :
    [];

  return presetsArray.map((preset, index) => {
    const presetId = preset.id || preset.name || `preset_${index + 1}`;
    const family = safeText(preset.family || inferPresetFamily(presetId));

    return {
      id: safeText(presetId),
      label: safeText(preset.label || humanizeToken(presetId)),
      family,
      styleTags: family ? [family] : [],
      tags: normalizeStringArray(preset.tags || preset.outfit_tags),
      raw: preset,
    };
  }).filter((p) => p.id);
}

function normalizeFashionDb(raw) {
  if (!raw) return [];

  if (Array.isArray(raw)) {
    return raw.map((item) => ({
      tag: safeText(item.tag || ""),
      category: safeText(item.category || "misc"),
      styleTags: normalizeStringArray(item.styleTags || item.style_tags || item.styles),
      weight: Number(item.weight ?? 1) || 1,
      nsfwThreshold: Number(item.nsfwThreshold ?? item.nsfw_threshold ?? 0) || 0,
      raw: item,
    })).filter((item) => item.tag);
  }

  if (raw.categories && typeof raw.categories === "object") {
    const flat = [];
    Object.entries(raw.categories).forEach(([categoryName, items]) => {
      if (!Array.isArray(items)) return;
      items.forEach((item) => {
        flat.push({
          tag: safeText(item.tag || ""),
          category: safeText(categoryName || "misc"),
          styleTags: normalizeStringArray(item.styleTags || item.style_tags || item.styles),
          weight: Number(item.weight ?? 1) || 1,
          nsfwThreshold: Number(item.nsfwThreshold ?? item.nsfw_threshold ?? 0) || 0,
          raw: item,
        });
      });
    });
    return flat.filter((item) => item.tag);
  }

  return [];
}

function normalizeMediums(value) {
  if (Array.isArray(value)) {
    return value.map(safeText).filter(Boolean);
  }

  if (typeof value === "string" && value.trim()) {
    return [safeText(value)];
  }

  if (value && typeof value === "object") {
    const primary = safeText(value.primary || value.medium_primary || "");
    const secondary = Array.isArray(value.secondary)
      ? value.secondary.map(safeText).filter(Boolean)
      : Array.isArray(value.medium_secondary)
        ? value.medium_secondary.map(safeText).filter(Boolean)
        : [];

    return [primary, ...secondary].filter(Boolean);
  }

  return [];
}

function normalizeSeries(value) {
  if (Array.isArray(value)) return safeText(value[0] || "unknown_series") || "unknown_series";
  if (typeof value === "string" && value.trim()) return safeText(value);
  return "unknown_series";
}

function normalizeStringArray(value) {
  if (Array.isArray(value)) return value.map(safeText).filter(Boolean);
  return [];
}

function populateAllControls() {
  populateMediumFilter();
  populateSeriesFilter();
  populateCharacterSelect();
  populateStyleSelect();
  populatePresetFamilies();
  populatePoseFamilies();
  populateBackgroundStyles();
}

function populateMediumFilter() {
  const allMediums = new Set();
  getAllCharacters().forEach((char) => char.mediums.forEach((medium) => allMediums.add(medium)));

  const mediums = ["all", ...Array.from(allMediums).sort()];
  dom.mediumFilter.innerHTML = mediums
    .map((medium) => {
      const label = medium === "all" ? "All media" : humanizeToken(medium);
      return `<option value="${escapeHtml(medium)}">${escapeHtml(label)}</option>`;
    })
    .join("");
}

function getAvailableSeriesList() {
  const selectedMedium = safeText(dom.mediumFilter?.value || "all");
  const allSeries = new Set();

  getAllCharacters().forEach((char) => {
    if (selectedMedium !== "all" && !char.mediums.includes(selectedMedium)) {
      return;
    }

    if (char.series) {
      allSeries.add(char.series);
    }
  });

  return ["", ...Array.from(allSeries).sort()];
}


function populateSeriesFilter(syncInput = true) {
  const seriesList = getAvailableSeriesList();
  const currentSeries = safeText(state.ui.selectedSeries || dom.seriesFilter?.value || "");
  const availableSeries = new Set(seriesList.filter(Boolean));

  if (dom.seriesFilter) {
    dom.seriesFilter.innerHTML = seriesList
      .map((series) => {
        const label = !series ? "No filter" : humanizeToken(series);
        return `<option value="${escapeHtml(series)}">${escapeHtml(label)}</option>`;
      })
      .join("");

    if (currentSeries && availableSeries.has(currentSeries)) {
      dom.seriesFilter.value = currentSeries;
      state.ui.selectedSeries = currentSeries;
    } else {
      dom.seriesFilter.value = "";
      state.ui.selectedSeries = "";
    }
  }

  renderSeriesResults(seriesList);

  if (syncInput) {
    syncSeriesSearchLabel();
  }
}



function renderSeriesResults(seriesList) {
  if (!dom.seriesResults) return;

  const query = safeText(dom.seriesSearch?.value || "").toLowerCase();

  const filtered = seriesList.filter((series) => {
    if (!series) return !query;
    return humanizeToken(series).toLowerCase().includes(query);
  });

  if (!filtered.length) {
    dom.seriesResults.innerHTML = `<div class="character-result-empty">No licence matches your search.</div>`;
    return;
  }

  dom.seriesResults.innerHTML = filtered.map((series) => {
    const isActive = (dom.seriesFilter?.value || "") === series;
    const label = !series ? "No filter" : humanizeToken(series);

    return `
      <button
        type="button"
        class="character-result-item${isActive ? " active" : ""}"
        data-series-id="${escapeHtml(series)}"
      >
        <span class="character-result-name">${escapeHtml(label)}</span>
      </button>
    `;
  }).join("");

  dom.seriesResults.querySelectorAll(".character-result-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      const seriesId = btn.dataset.seriesId ?? "";
      selectSeriesById(seriesId);
      closeSeriesResults();
    });
  });
}

function openSeriesResults() {
  if (!dom.seriesResults || !dom.seriesSearch) return;

  closeCharacterResults();
  positionFloatingResults(dom.seriesSearch, dom.seriesResults);
  bringResultsToFront(dom.seriesResults);
  dom.seriesResults.classList.remove("hidden");
}

function closeSeriesResults() {
  if (!dom.seriesResults) return;
  dom.seriesResults.classList.add("hidden");
  dom.seriesResults.classList.remove("is-front");
}

function syncSeriesSearchLabel() {
  if (!dom.seriesSearch || !dom.seriesFilter) return;

  const selected = dom.seriesFilter.value || "";
  dom.seriesSearch.value = selected ? humanizeToken(selected) : "";
}

function selectSeriesById(seriesId) {
  const value = safeText(seriesId || "");

  state.ui.selectedSeries = value;

  if (dom.seriesFilter) {
    dom.seriesFilter.value = value;
  }

  syncSeriesSearchLabel();
  populateCharacterSelect();
  handleCharacterFiltering();
}


function populateCharacterSelect() {
  const filtered = getFilteredCharacters();
  state.derived.filteredCharacters = filtered;

  const options = ['<option value="">Select a character...</option>'];
  filtered.forEach((char) => {
    options.push(
      `<option value="${escapeHtml(char.character)}">${escapeHtml(char.displayName)} — ${escapeHtml(humanizeToken(char.series))}</option>`
    );
  });

  dom.characterSelect.innerHTML = options.join("");
  renderCharacterResults(filtered);
}

function renderCharacterResults(filtered) {
  if (!dom.characterResults) return;

  if (!filtered.length) {
    dom.characterResults.innerHTML = `<div class="character-result-empty">No character matches your filters.</div>`;
    return;
  }

  dom.characterResults.innerHTML = filtered.map((char) => `
    <button
      type="button"
      class="character-result-item${char.character === state.ui.selectedCharacterId ? " active" : ""}"
      data-character-id="${escapeHtml(char.character)}"
    >
      <span class="character-result-name">${escapeHtml(char.displayName)}</span>
      <span class="character-result-meta">
        ${escapeHtml(humanizeToken(char.series))}
        ${char.mediums?.length ? ` • ${escapeHtml(char.mediums.map(humanizeToken).join(" / "))}` : ""}
      </span>
    </button>
  `).join("");

  dom.characterResults.querySelectorAll(".character-result-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      const characterId = btn.dataset.characterId || "";
      selectCharacterById(characterId);
      closeCharacterResults();
    });
  });
}

function openCharacterResults() {
  if (!dom.characterResults || !dom.characterSearch) return;

  closeSeriesResults();
  positionFloatingResults(dom.characterSearch, dom.characterResults);
  bringResultsToFront(dom.characterResults);
  dom.characterResults.classList.remove("hidden");
}

function closeCharacterResults() {
  if (!dom.characterResults) return;
  dom.characterResults.classList.add("hidden");
  dom.characterResults.classList.remove("is-front");
}

function syncCharacterSearchLabel() {
  const char = getSelectedCharacter();
  if (!dom.characterSearch) return;

  if (!char) {
    dom.characterSearch.value = "";
    return;
  }

  dom.characterSearch.value = `${char.displayName} — ${humanizeToken(char.series)}`;
}

function selectCharacterById(characterId) {
  state.ui.selectedCharacterId = characterId || "";
  if (dom.characterSelect) {
    dom.characterSelect.value = state.ui.selectedCharacterId || "";
  }

  syncCharacterSearchLabel();
  populateCharacterSelect();
  updateCharacterPanel();
  updateSummary();
  updateWizardState();
  closeCharacterResults();
}

function populateStyleSelect() {
  dom.styleSelect.innerHTML = `<option value="">Select a style...</option>`;

  state.data.styles.forEach(style => {
    const opt = document.createElement("option");
    opt.value = style.id;
    opt.textContent = style.label;
    dom.styleSelect.appendChild(opt);
  });
}

function populatePresetFamilies() {
  const families = new Set(["all"]);
  state.data.outfitPresets.forEach((preset) => {
    if (preset.family) families.add(preset.family);
  });

  dom.presetFamilySelect.innerHTML = Array.from(families)
    .map((family) => {
      const label = family === "all" ? "All families" : humanizeToken(family);
      return `<option value="${escapeHtml(family)}">${escapeHtml(label)}</option>`;
    })
    .join("");
}

function populatePresetSelect() {
  const selectedFamily = safeText(dom.presetFamilySelect.value || "all");

  let presets = state.data.outfitPresets.slice();

  if (selectedFamily !== "all") {
    presets = presets.filter((preset) => preset.family === selectedFamily);
  }

  state.derived.compatiblePresets = presets;
  dom.presetCount.textContent = String(presets.length);

  const manualMode = dom.presetBehaviorSelect.value === "manual";
  dom.presetSelect.disabled = !manualMode;

  const options = ['<option value="">Select a preset...</option>'];
  presets.forEach((preset) => {
    options.push(`<option value="${escapeHtml(preset.id)}">${escapeHtml(preset.label)}</option>`);
  });

  dom.presetSelect.innerHTML = options.join("");
  dom.presetStatus.textContent = `Available presets: ${presets.length}`;
}

function populatePoseFamilies() {
  const families = Array.isArray(state.data.poseAction?.families) ? state.data.poseAction.families : [];
  const options = ['<option value="all">All families</option>'];

  families.forEach((family) => {
    options.push(`<option value="${escapeHtml(family)}">${escapeHtml(humanizeToken(family))}</option>`);
  });

  dom.poseFamilySelect.innerHTML = options.join("");
}

function populateBackgroundStyles() {
  const themeKeys = Object.keys(BACKGROUND_THEME_MAP);

  const options = [
    `<option value="all">All styles</option>`,
    ...themeKeys.map((themeId) => {
      const label = themeId === "auto" ? "Auto from selected style" : humanizeToken(themeId);
      return `<option value="${escapeHtml(themeId)}">${escapeHtml(label)}</option>`;
    })
  ];

  dom.backgroundStyleSelect.innerHTML = options.join("");
}

function closeModuleMenu() {
  if (!dom.globalModuleMenu) return;
  dom.globalModuleMenu.hidden = true;
  dom.moduleBtn?.setAttribute("aria-expanded", "false");
}

function openModuleMenu() {
  if (!dom.globalModuleMenu || !dom.moduleBtn) return;
  const btnRect = dom.moduleBtn.getBoundingClientRect();
  dom.globalModuleMenu.style.top = `${btnRect.bottom + 6}px`;
  dom.globalModuleMenu.style.right = `${window.innerWidth - btnRect.right}px`;
  dom.globalModuleMenu.hidden = false;
  dom.moduleBtn.setAttribute("aria-expanded", "true");
}

function toggleModuleMenu() {
  if (!dom.globalModuleMenu) return;
  if (dom.globalModuleMenu.hidden) openModuleMenu();
  else closeModuleMenu();
}

async function loadAndRenderModuleMenu() {
  if (!dom.globalModuleMenu) return;

  // Try to load registry.json from app root (one level up from this module)
  let modules = [];
  try {
    const res = await fetch("../registry.json");
    if (res.ok) {
      const registry = await res.json();
      // registry entries have paths relative to app root (e.g. "Arcane Forge/index.html")
      // From this module (Character Builder/), prefix with "../" to go up one level
      modules = (registry.modules || []).map(m => ({
        id: m.id,
        label: (m.name || m.id).toUpperCase(),
        path: m.entry ? `../${m.entry}` : null,
      })).filter(m => m.path);
    }
  } catch (_) {}

  // Fallback if registry not available
  if (!modules.length) {
    modules = [
      { id: "monstergirl",     label: "MONSTER GIRL",     path: "../monstergirl/index.html" },
      { id: "characterbuilder",label: "CHARACTER BUILDER", path: "./index.html" },
      { id: "arcaneforge",     label: "ARCANE FORGE",      path: "../Arcane Forge/index.html" },
    ];
  }

  dom.globalModuleMenu.innerHTML = modules.map((m) => `
    <button
      type="button"
      class="moduleItem${m.id === state.ui.activeModuleId ? " active" : ""}"
      data-module-id="${escapeHtml(m.id)}"
      data-module-path="${escapeHtml(m.path)}"
    >
      ${escapeHtml(m.label)}
    </button>
  `).join("");

  dom.globalModuleMenu.querySelectorAll(".moduleItem").forEach((btn) => {
    btn.addEventListener("click", () => {
      const moduleId = btn.dataset.moduleId;
      const modulePath = btn.dataset.modulePath;
      closeModuleMenu();
      if (!moduleId || !modulePath) return;
      if (moduleId === state.ui.activeModuleId) return;
      window.location.href = modulePath;
    });
  });
}

function renderModuleMenu() {
  // Async wrapper — fire and forget
  loadAndRenderModuleMenu();
}

function goBackToLauncher() {
  const inIframe = window.parent && window.parent !== window;
  if (inIframe) {
    window.parent.postMessage({ type: "ACID_BACK_TO_MENU" }, "*");
    return;
  }
  window.location.href = "../../index.html";
}

function invalidateGeneratedOutfit() {
  state.ui.generatedOutfit = null;
}

function syncDetailToggleButtons() {
  if (dom.outfitDetailToggle) {
    dom.outfitDetailToggle.classList.toggle("active", !!state.ui.outfitDetailMode);
    dom.outfitDetailToggle.setAttribute("aria-pressed", state.ui.outfitDetailMode ? "true" : "false");
  }

  if (dom.sceneDetailToggle) {
    dom.sceneDetailToggle.classList.toggle("active", !!state.ui.sceneDetailMode);
    dom.sceneDetailToggle.setAttribute("aria-pressed", state.ui.sceneDetailMode ? "true" : "false");
  }
}

function syncPoseRatingToggleState() {
  const mapping = [
    ["sfw", dom.poseRatingSfw],
    ["ecchi", dom.poseRatingEcchi],
    ["nsfw", dom.poseRatingNsfw],
    ["extreme", dom.poseRatingExtreme],
  ];

  mapping.forEach(([key, el]) => {
    if (!el) return;

    el.checked = !!state.ui.poseRatingFilters[key];

    const card = el.closest(".toggle-card");
    if (!card) return;

    card.classList.toggle("active", !!state.ui.poseRatingFilters[key]);
  });
}

function syncPromptToggleState() {
  const mapping = [
    dom.includeStyleTags,
    dom.includeQualityTags,
    dom.includePoseTags,
    dom.includeBackgroundTags
  ];

  mapping.forEach((el) => {
    if (!el) return;

    const card = el.closest(".toggle-card");
    if (!card) return;

    card.classList.toggle("active", !!el.checked);
  });
}

function bindEvents() {
  dom.characterSearch?.addEventListener("focus", () => {
    if (!state.ui.selectedCharacterId) {
      dom.characterSearch.value = "";
    }
    populateCharacterSelect();
    openCharacterResults();
  });

  dom.characterSearch?.addEventListener("input", () => {
  state.ui.selectedCharacterId = "";
  if (dom.characterSelect) dom.characterSelect.value = "";

  clearTimeout(characterSearchDebounce);
  characterSearchDebounce = setTimeout(() => {
    handleCharacterFiltering();
  }, 120);
});

  dom.mediumFilter?.addEventListener("change", () => {
  state.ui.selectedMedium = dom.mediumFilter.value || "all";
  populateSeriesFilter();
  handleCharacterFiltering();
});


  dom.seriesSearch?.addEventListener("focus", () => {
  renderSeriesResults(getAvailableSeriesList());
  openSeriesResults();
});

dom.seriesSearch?.addEventListener("input", () => {
  const raw = dom.seriesSearch.value || "";

  // Si le champ est vidé → on supprime le filtre licence
  if (!raw.trim()) {
    state.ui.selectedSeries = "";

    if (dom.seriesFilter) {
      dom.seriesFilter.value = "";
    }

    handleCharacterFiltering();
  }

  renderSeriesResults(getAvailableSeriesList());
  openSeriesResults();
});



  dom.seriesFilter?.addEventListener("change", () => {
  state.ui.selectedSeries = dom.seriesFilter?.value || "";
  syncSeriesSearchLabel();
  handleCharacterFiltering();
});

  dom.characterSelect?.addEventListener("change", () => {
    selectCharacterById(dom.characterSelect.value);
  });

  dom.styleSelect?.addEventListener("change", () => {
    state.ui.selectedStyleId = dom.styleSelect.value;
    invalidateGeneratedOutfit();
    updateStylePanel();
    updateSummary();
    populatePresetSelect();
    updateWizardState();
    dom.outfitDebugBox.textContent = "No outfit generated yet.";
  });

  dom.outfitModeRadios.forEach((radio) => {
    radio.addEventListener("change", () => {
      state.ui.outfitMode = getSelectedOutfitMode();
      invalidateGeneratedOutfit();
      updateOutfitModePanels();
      updateSummary();
      dom.outfitDebugBox.textContent = "No outfit generated yet.";
    });
  });

  dom.presetFamilySelect?.addEventListener("change", () => {
    invalidateGeneratedOutfit();
    populatePresetSelect();
    dom.outfitDebugBox.textContent = "No outfit generated yet.";
  });

  dom.presetBehaviorSelect?.addEventListener("change", () => {
    state.ui.presetBehavior = dom.presetBehaviorSelect.value;
    invalidateGeneratedOutfit();
    populatePresetSelect();
    dom.outfitDebugBox.textContent = "No outfit generated yet.";
  });

  dom.presetSelect?.addEventListener("change", () => {
    state.ui.selectedPresetId = dom.presetSelect.value;
    invalidateGeneratedOutfit();
    dom.outfitDebugBox.textContent = "No outfit generated yet.";
  });

  dom.nsfwSlider?.addEventListener("input", () => {
    invalidateGeneratedOutfit();
    updateSliderDisplays();
    dom.outfitDebugBox.textContent = "No outfit generated yet.";
  });

  dom.variationSlider?.addEventListener("input", () => {
    invalidateGeneratedOutfit();
    updateSliderDisplays();
    dom.outfitDebugBox.textContent = "No outfit generated yet.";
  });

  [
    dom.allowOuterwear,
    dom.allowAccessories
  ].forEach((el) => {
    el?.addEventListener("change", () => {
      invalidateGeneratedOutfit();
      syncEngineToggleState();
      dom.outfitDebugBox.textContent = "No outfit generated yet.";
    });
  });

  dom.preferDressMode?.addEventListener("change", () => {
    if (dom.preferDressMode.checked) {
      dom.preferLayeredMode.checked = false;
    }
    invalidateGeneratedOutfit();
    syncEngineToggleState();
    dom.outfitDebugBox.textContent = "No outfit generated yet.";
  });

  dom.preferLayeredMode?.addEventListener("change", () => {
    if (dom.preferLayeredMode.checked) {
      dom.preferDressMode.checked = false;
    }
    invalidateGeneratedOutfit();
    syncEngineToggleState();
    dom.outfitDebugBox.textContent = "No outfit generated yet.";
  });

    dom.poseModeSelect?.addEventListener("change", () => {
    clearManualPoseSelection();
    invalidateGeneratedScene();
    renderSceneBreakdown();
    updateSummary();
  });

  dom.backgroundModeSelect?.addEventListener("change", () => {
    clearManualBackgroundSelection();
    invalidateGeneratedScene();
    renderSceneBreakdown();
    updateSummary();
  });

  dom.poseFamilySelect?.addEventListener("change", () => {
    clearManualPoseSelection();
    invalidateGeneratedScene();
    renderSceneBreakdown();
  });

  dom.backgroundStyleSelect?.addEventListener("change", () => {
  clearManualBackgroundSelection();
  invalidateGeneratedScene();
  renderSceneBreakdown();
  updateSummary();
});


[
  ["sfw", dom.poseRatingSfw],
  ["ecchi", dom.poseRatingEcchi],
  ["nsfw", dom.poseRatingNsfw],
  ["extreme", dom.poseRatingExtreme],
].forEach(([key, el]) => {
  el?.addEventListener("change", () => {
    state.ui.poseRatingFilters[key] = !!el.checked;

    syncPoseRatingToggleState();
    clearManualPoseSelection();
    invalidateGeneratedScene();
    renderSceneBreakdown();
    updateSummary();
  });
});

  dom.includePoseTags?.addEventListener("change", () => {
    clearManualPoseSelection();
    invalidateGeneratedScene();
    renderSceneBreakdown();
    updateSummary();
  });

  dom.includeBackgroundTags?.addEventListener("change", () => {
    invalidateGeneratedScene();
    renderSceneBreakdown();
    updateSummary();
  });

    dom.outfitDetailToggle?.addEventListener("click", () => {
    state.ui.outfitDetailMode = !state.ui.outfitDetailMode;
    syncDetailToggleButtons();

    if (state.ui.currentStep === "outfit") {
      if (state.ui.generatedOutfit) {
        previewOutfit();
      } else {
        dom.outfitDebugBox.textContent = "No outfit generated yet.";
      }
    }

    setStatus(state.ui.outfitDetailMode ? "OUTFIT ADV ON" : "OUTFIT ADV OFF");
  });

  dom.sceneDetailToggle?.addEventListener("click", () => {
    state.ui.sceneDetailMode = !state.ui.sceneDetailMode;
    syncDetailToggleButtons();

    if (state.ui.currentStep === "scene") {
      renderSceneBreakdown();
    }

    setStatus(state.ui.sceneDetailMode ? "SCENE ADV ON" : "SCENE ADV OFF");
  });

dom.enableEmbed?.addEventListener("change", () => {
  state.ui.embedEnabled = !!dom.enableEmbed.checked;
  syncEmbedUi();
  setStatus(state.ui.embedEnabled ? "EMBED ON" : "EMBED OFF");
});

dom.embedInput?.addEventListener("input", () => {
  const embeds = normalizeEmbedList(dom.embedInput.value || "");
  state.ui.embedInput = embeds.join("; ");
  updateEmbedStatusBox();
});

// savedEmbedSelect removed — now per-row list

// loadEmbedButton/deleteEmbedButton removed — now per-row
dom.saveEmbedButton?.addEventListener("click", saveCurrentEmbed);
dom.clearEmbedButton?.addEventListener("click", clearActiveEmbeds);

[
  ["includeStyleTags", dom.includeStyleTags],
  ["includeQualityTags", dom.includeQualityTags],
  ["includePoseTags", dom.includePoseTags],
  ["includeBackgroundTags", dom.includeBackgroundTags],
].forEach(([key, el]) => {
  el?.addEventListener("change", () => {
    state.ui[key] = !!el.checked;
    syncPromptToggleState();
  });
});

  dom.primaryActionButton?.addEventListener("click", handlePrimaryAction);
  dom.randomBuildButton?.addEventListener("click", doRandomBuild);
  dom.darkBuildButton?.addEventListener("click", doDarkBuild);
  dom.copyButton?.addEventListener("click", copyPrompt);
  dom.randomCharacterButton?.addEventListener("click", handleSecondaryAction);

  dom.tabHistory?.addEventListener("click", openHistoryModal);
  dom.historyBackdrop?.addEventListener("click", closeHistoryModal);
  dom.closeHistoryButton?.addEventListener("click", closeHistoryModal);
  dom.clearHistoryButton?.addEventListener("click", clearHistory);

  dom.backToLauncherBtn?.addEventListener("click", goBackToLauncher);

  dom.moduleBtn?.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleModuleMenu();
  });

  document.addEventListener("click", (e) => {
    if (!dom.seriesPicker || !dom.seriesResults) return;
    if (!dom.seriesPicker.contains(e.target)) {
      closeSeriesResults();
    }
  });

  dom.seriesSearch?.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeSeriesResults();
      dom.seriesSearch.blur();
    }
  });

  document.addEventListener("click", (e) => {
    if (!dom.globalModuleMenu || dom.globalModuleMenu.hidden) return;
    if (!dom.globalModuleMenu.contains(e.target) && !dom.moduleBtn?.contains(e.target)) {
      closeModuleMenu();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModuleMenu();
  });

  window.addEventListener("resize", () => {
    if (dom.characterResults && !dom.characterResults.classList.contains("hidden")) {
      positionFloatingResults(dom.characterSearch, dom.characterResults);
    }

    if (dom.seriesResults && !dom.seriesResults.classList.contains("hidden")) {
      positionFloatingResults(dom.seriesSearch, dom.seriesResults);
    }

    if (!dom.globalModuleMenu?.hidden) openModuleMenu();
  });

  window.addEventListener("scroll", () => {
    if (dom.characterResults && !dom.characterResults.classList.contains("hidden")) {
      positionFloatingResults(dom.characterSearch, dom.characterResults);
    }

    if (dom.seriesResults && !dom.seriesResults.classList.contains("hidden")) {
      positionFloatingResults(dom.seriesSearch, dom.seriesResults);
    }
  }, true);

  dom.wizardSteps.forEach((btn) => {
    btn.addEventListener("click", () => {
      const step = btn.dataset.step;
      if (!step) return;
      if (btn.disabled) return;
      setCurrentStep(step);
    });
  });

  document.addEventListener("click", (e) => {
    if (!dom.characterPicker || !dom.characterResults) return;
    if (!dom.characterPicker.contains(e.target)) {
      closeCharacterResults();
    }
  });

  dom.characterSearch?.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeCharacterResults();
      dom.characterSearch.blur();
    }
  });

    document.addEventListener("click", (e) => {
    const target = e.target.closest(
      'button, .toggle-card, .segmented-option, .scene-pick-btn, .character-result-item'
    );
    if (!target) return;
    playClickSound();
  });
}
function syncEngineToggleState() {
  const toggles = [
    dom.allowOuterwear,
    dom.allowAccessories,
    dom.preferDressMode,
    dom.preferLayeredMode
  ];

  toggles.forEach((toggle) => {
    if (!toggle) return;

    const container = toggle.closest(".toggle-card");

    if (toggle.checked) {
      container?.classList.add("active");
    } else {
      container?.classList.remove("active");
    }
  });
}

function restoreDefaults() {
  state.ui.selectedStyleId = "";
  if (dom.styleSelect) {
    dom.styleSelect.value = "";
  }

  state.ui.outfitMode = getSelectedOutfitMode();
  updateSliderDisplays();
    if (dom.seriesFilter) {
  dom.seriesFilter.value = "";
}
state.ui.selectedSeries = "";

  if (dom.backgroundStyleSelect && !dom.backgroundStyleSelect.value) {
  dom.backgroundStyleSelect.value = "all";
}


  syncSeriesSearchLabel();
  syncCharacterSearchLabel();
  closeCharacterResults();
  closeSeriesResults();
  clearManualPoseSelection();
  clearManualBackgroundSelection();
  syncEngineToggleState();
  syncDetailToggleButtons();
  syncPoseRatingToggleState();
  if (dom.includeStyleTags) dom.includeStyleTags.checked = !!state.ui.includeStyleTags;
  if (dom.includeQualityTags) dom.includeQualityTags.checked = !!state.ui.includeQualityTags;
  if (dom.includePoseTags) dom.includePoseTags.checked = !!state.ui.includePoseTags;
  if (dom.includeBackgroundTags) dom.includeBackgroundTags.checked = !!state.ui.includeBackgroundTags;
  syncPromptToggleState();
  state.ui.selectedSavedEmbeds = [];
  populateSavedEmbedsSelect();
  syncEmbedUi();
}

function updateAllPanels() {
  updateCharacterPanel();
  updateStylePanel();
  updateOutfitModePanels();
  populatePresetSelect();
  updateSummary();
  updateWizardState();

  if (dom.activeModuleLabel) {
    dom.activeModuleLabel.textContent = "CHARACTER BUILDER";
  }

  if (dom.outfitDetailToggle) {
    dom.outfitDetailToggle.classList.add("hidden");
  }

  if (dom.sceneDetailToggle) {
    dom.sceneDetailToggle.classList.add("hidden");
  }

  renderModuleMenu();
  syncEngineToggleState();
  syncDetailToggleButtons();
  syncPoseRatingToggleState();
  renderSceneBreakdown();
  populateSavedEmbedsSelect();
  syncEmbedUi();
}

function handleCharacterFiltering() {
  state.ui.selectedMedium = dom.mediumFilter.value || "all";
  state.ui.selectedSeries = dom.seriesFilter?.value || "";

  syncSeriesSearchLabel();
  populateCharacterSelect();

  const currentExists = state.derived.filteredCharacters.some(
    (char) => char.character === state.ui.selectedCharacterId
  );

  if (!currentExists) {
    state.ui.selectedCharacterId = "";
    if (dom.characterSelect) dom.characterSelect.value = "";
  }

  if (!state.ui.selectedCharacterId) {
    updateCharacterPanel();
    updateSummary();
    updateWizardState();
  } else {
    syncCharacterSearchLabel();
    updateCharacterPanel();
    updateSummary();
    updateWizardState();
  }

  if (document.activeElement === dom.characterSearch) {
    openCharacterResults();
  }
}


function getFilteredCharacters() {
  const query = safeText(dom.characterSearch?.value || "").toLowerCase();
  const medium = safeText(dom.mediumFilter?.value || "all");
  const series = safeText(dom.seriesFilter?.value || "");

  return getAllCharacters()
    .filter((char) => {
      if (medium !== "all" && !char.mediums.includes(medium)) return false;
      if (series && char.series !== series) return false;
      if (!query) return true;

      return char._search.includes(query);
    })
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
}

function getRandomCharacterPool() {
  const medium = safeText(dom.mediumFilter?.value || "all");
  const series = safeText(dom.seriesFilter?.value || "");

  return getAllCharacters()
    .filter((char) => {
      if (medium !== "all" && !char.mediums.includes(medium)) return false;
      if (series && char.series !== series) return false;
      return true;
    })
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
}

function getAllCharacters() {
  const runtimeMap = new Map();
  state.data.charactersRuntime.forEach((char) => runtimeMap.set(char.character, char));

  const masterMap = new Map();
  state.data.charactersMaster.forEach((char) => masterMap.set(char.character, char));

  const indexMap = new Map();
  state.data.charactersIndex.forEach((char) => indexMap.set(char.character, char));

  const allIds = new Set([...masterMap.keys(), ...runtimeMap.keys(), ...indexMap.keys()]);

  return Array.from(allIds).map((id) => {
  const master = masterMap.get(id);
  const runtime = runtimeMap.get(id);
  const index = indexMap.get(id);

  const displayName =
    runtime?.displayName ||
    master?.displayName ||
    index?.displayName ||
    cleanDisplayName(humanizeToken(id));

  const series =
    runtime?.series ||
    master?.series ||
    index?.series ||
    "unknown_series";

  const mediums =
    runtime?.mediums?.length
      ? runtime.mediums
      : master?.mediums?.length
        ? master.mediums
        : (index?.mediums || []);

  const aliases =
    runtime?.aliases?.length
      ? runtime.aliases
      : master?.aliases?.length
        ? master.aliases
        : (index?.aliases || []);

  const characterObj = {
    character: id,
    displayName,
    series,
    mediums,

    identityTags:
      runtime?.identityTags?.length
        ? runtime.identityTags
        : (master?.identityTags || []),

    appearanceTags:
      runtime?.appearanceTags?.length
        ? runtime.appearanceTags
        : (master?.appearanceTags || []),

    defaultOutfitTags:
      runtime?.defaultOutfitTags?.length
        ? runtime.defaultOutfitTags
        : (master?.defaultOutfitTags || []),

    aliases,

    raw: { master, runtime, index },
  };

  characterObj._search = [
    characterObj.character,
    characterObj.displayName,
    characterObj.series,
    ...characterObj.aliases,
    ...characterObj.mediums,
  ]
    .join(" ")
    .toLowerCase();

  return characterObj;
});
}

function updateCharacterPanel() {
  const char = getSelectedCharacter();

  if (!char) {
    dom.characterCardTitle.textContent = "NO CHARACTER LOADED";
    dom.characterMediumChip.textContent = "—";
    dom.characterNamePreview.textContent = "—";
    dom.characterSeriesPreview.textContent = "—";
    dom.characterDebugBox.textContent = "Waiting for character selection...";
    dom.summaryCharacterData.textContent = "Waiting for character selection...";
    return;
  }

  dom.characterCardTitle.textContent = char.displayName.toUpperCase();
  dom.characterMediumChip.textContent = char.mediums.length ? char.mediums.map(humanizeToken).join(" / ") : "Unknown";
  dom.characterNamePreview.textContent = char.displayName;
  dom.characterSeriesPreview.textContent = humanizeToken(char.series);

  const dataText = [
    `Character: ${char.displayName}`,
    `Licence: ${humanizeToken(char.series)}`,
    `Identity Tags: ${char.identityTags.join(", ") || "—"}`,
    `Appearance Tags: ${char.appearanceTags.join(", ") || "—"}`,
    `Default Outfit: ${char.defaultOutfitTags.join(", ") || "—"}`,
  ].join("\n");

  dom.characterDebugBox.textContent = dataText;
  dom.summaryCharacterData.textContent = dataText;
}

function updateStylePanel() {
  const style = getSelectedStyle();

  if (!style) {
    dom.styleNameChip.textContent = "NONE";
    dom.styleDescriptionPreview.textContent = "—";
    renderTagList(dom.styleTagsPreview, []);
    renderTagList(dom.boostTagsPreview, []);
    renderTagList(dom.banTagsPreview, []);
    return;
  }

  dom.styleNameChip.textContent = style.label.toUpperCase();
  dom.styleDescriptionPreview.textContent = style.description || "No description.";
  renderTagList(dom.styleTagsPreview, style.styleTags);
  renderTagList(dom.boostTagsPreview, style.boostTags);
  renderTagList(dom.banTagsPreview, style.banTags);
}

function renderTagList(container, tags) {
  if (!container) return;

  if (!tags || !tags.length) {
    container.innerHTML = `<span class="tag empty">none</span>`;
    return;
  }

  container.innerHTML = tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("");
}

function updateOutfitModePanels() {
  const mode = getSelectedOutfitMode();
  dom.vanillaModePanel.classList.toggle("active", mode === "vanilla");
  dom.presetModePanel.classList.toggle("active", mode === "preset");
  dom.engineModePanel.classList.toggle("active", mode === "engine");
}

function updateSliderDisplays() {
  const nsfw = Number(dom.nsfwSlider?.value || 0);
  const variation = Number(dom.variationSlider?.value || 50);

  dom.nsfwValue.textContent = `${nsfw}%`;
  dom.variationValue.textContent = `${variation}%`;

  dom.nsfwLabel.textContent =
    nsfw <= 15 ? "SAFE" :
    nsfw <= 35 ? "MILD" :
    nsfw <= 60 ? "SUGGESTIVE" :
    nsfw <= 80 ? "SPICY" :
    "EXPLICIT";

  dom.variationLabel.textContent =
    variation <= 25 ? "CONTROLLED" :
    variation <= 60 ? "BALANCED" :
    variation <= 85 ? "VARIED" :
    "CHAOTIC";
}

function updateSummary() {
  const char = getSelectedCharacter();
  const style = getSelectedStyle();

  dom.summaryCharacter.textContent = char ? char.displayName : "NONE";
  dom.summaryStyle.textContent = style ? style.label.toUpperCase() : "NONE";
  dom.summaryMode.textContent = getSelectedOutfitMode().toUpperCase();

  const poseMode = safeText(dom.poseModeSelect?.value || "off");
  const bgMode = safeText(dom.backgroundModeSelect?.value || "off");

  dom.summaryScene.textContent =
    poseMode === "off" && bgMode === "off"
      ? "OFF"
      : `${poseMode.toUpperCase()} / ${bgMode.toUpperCase()}`;

  const qualityValue = safeText(dom.qualityPresetSelect?.value || "None");
  dom.summaryQualityPreset.textContent = humanizeToken(qualityValue).toUpperCase();

  const activeEmbeds = state.ui.embedEnabled
    ? normalizeEmbedList(state.ui.embedInput)
    : [];

  dom.summaryEmbeds.textContent = activeEmbeds.length
    ? activeEmbeds.join(", ")
    : "NONE";

  dom.summaryIncludeStyle.textContent = dom.includeStyleTags?.checked ? "ON" : "OFF";
  dom.summaryIncludeQuality.textContent = dom.includeQualityTags?.checked ? "ON" : "OFF";
  dom.summaryIncludePose.textContent = dom.includePoseTags?.checked ? "ON" : "OFF";
  dom.summaryIncludeBackground.textContent = dom.includeBackgroundTags?.checked ? "ON" : "OFF";

  const configLines = [
    `Quality preset: ${humanizeToken(qualityValue)}`,
    `Embeddings enabled: ${state.ui.embedEnabled ? "YES" : "NO"}`,
    `Active embeddings: ${activeEmbeds.length ? activeEmbeds.join(", ") : "none"}`,
    `Style tags: ${dom.includeStyleTags?.checked ? "ON" : "OFF"}`,
    `Quality tags: ${dom.includeQualityTags?.checked ? "ON" : "OFF"}`,
    `Pose tags: ${dom.includePoseTags?.checked ? "ON" : "OFF"}`,
    `Background tags: ${dom.includeBackgroundTags?.checked ? "ON" : "OFF"}`
  ];

  if (dom.summaryPromptConfig) {
    dom.summaryPromptConfig.textContent = configLines.join("\n");
  }
}

function updateWizardState() {
  let maxUnlocked = 0;
  if (state.ui.selectedCharacterId) maxUnlocked = 1;
  if (state.ui.selectedCharacterId && state.ui.selectedStyleId) maxUnlocked = 5;

  state.ui.maxUnlockedStepIndex = maxUnlocked;

  dom.wizardSteps.forEach((btn) => {
    const step = btn.dataset.step;
    const idx = STEP_ORDER.indexOf(step);

    btn.classList.remove("active", "done", "locked");
    btn.disabled = idx > maxUnlocked;

    if (idx > maxUnlocked) btn.classList.add("locked");
    else if (step === state.ui.currentStep) btn.classList.add("active");
    else btn.classList.add("done");
  });

    setCurrentStep(state.ui.currentStep, true);
    updatePrimaryActionButton();
    updateSecondaryActionButton();
}

function setCurrentStep(step, silent = false) {
  if (!STEP_ORDER.includes(step)) return;

  const requestedIdx = STEP_ORDER.indexOf(step);
  if (requestedIdx > state.ui.maxUnlockedStepIndex && step !== "output") return;

  state.ui.currentStep = step;

  dom.wizardSteps.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.step === step);
  });

  dom.stepPanels.forEach((panel) => {
    panel.classList.toggle("active", panel.dataset.stepPanel === step);
  });

  if (dom.workspaceTitle) {
    dom.workspaceTitle.textContent = humanizeToken(step).toUpperCase();
  }

  if (dom.outfitDetailToggle) {
    dom.outfitDetailToggle.classList.toggle("hidden", step !== "outfit");
  }

  if (dom.sceneDetailToggle) {
    dom.sceneDetailToggle.classList.toggle("hidden", step !== "scene");
  }

  if (dom.copyButton) {
    dom.copyButton.classList.toggle("hidden", step !== "output");
  }

  if (!silent) {
    updatePrimaryActionButton();
    updateSecondaryActionButton();
  }
}

function updateSecondaryActionButton() {
  const step = state.ui.currentStep;
  if (!dom.randomCharacterButton) return;

  if (step === "character") {
    dom.randomCharacterButton.textContent = "RANDOM CHARACTER";
    dom.randomCharacterButton.disabled = false;
    dom.randomCharacterButton.classList.remove("hidden");
    return;
  }

  if (step === "style") {
    dom.randomCharacterButton.textContent = "RANDOM STYLE";
    dom.randomCharacterButton.disabled = false;
    dom.randomCharacterButton.classList.remove("hidden");
    return;
  }

  if (step === "outfit") {
    dom.randomCharacterButton.textContent = "GENERATE OUTFIT";
    dom.randomCharacterButton.disabled = false;
    dom.randomCharacterButton.classList.remove("hidden");
    return;
  }

  if (step === "scene") {
    dom.randomCharacterButton.textContent = "GENERATE SCENE";
    dom.randomCharacterButton.disabled = false;
    dom.randomCharacterButton.classList.remove("hidden");
    return;
  }

  dom.randomCharacterButton.classList.add("hidden");
  dom.randomCharacterButton.disabled = true;
}

function updatePrimaryActionButton() {
  const step = state.ui.currentStep;

  if (step === "summary") {
    dom.primaryActionButton.textContent = "GENERATE";
    return;
  }

  if (step === "output") {
    dom.primaryActionButton.textContent = "BACK TO SUMMARY";
    return;
  }

  dom.primaryActionButton.textContent = "CONFIRM";
}

function handlePrimaryAction() {
  const step = state.ui.currentStep;

  if (step === "character") {
    if (!getSelectedCharacter()) {
      setStatus("SELECT CHARACTER", true);
      return;
    }
    unlockStep("style");
    setCurrentStep("style");
    setStatus("CHARACTER CONFIRMED");
    return;
  }

  if (step === "style") {
    if (!getSelectedStyle()) {
      setStatus("SELECT STYLE", true);
      return;
    }
    unlockStep("outfit");
    setCurrentStep("outfit");
    setStatus("STYLE CONFIRMED");
    return;
  }

  if (step === "outfit") {
    unlockStep("scene");
    setCurrentStep("scene");
    setStatus("OUTFIT CONFIRMED");
    return;
  }

    if (step === "scene") {
    if (!state.ui.generatedScene) {
      previewScene();
    }
    unlockStep("prompt");
    setCurrentStep("prompt");
    setStatus("SCENE CONFIRMED");
    return;
  }

  if (step === "prompt") {
    unlockStep("summary");
    updateSummary();
    setCurrentStep("summary");
    setStatus("OPTIONS CONFIRMED");
    return;
  }

  if (step === "summary") {
    generatePrompt();
    setCurrentStep("output");
    setStatus("GENERATED");
    return;
  }

  if (step === "output") {
    setCurrentStep("summary");
    return;
  }
}

function unlockStep(step) {
  const idx = STEP_ORDER.indexOf(step);
  if (idx < 0) return;
  state.ui.maxUnlockedStepIndex = Math.max(state.ui.maxUnlockedStepIndex, idx);
  updateWizardState();
}

function inferGenderTagFromAppearance(appearanceTags) {
  const tags = Array.isArray(appearanceTags) ? appearanceTags : [];
  const joined = tags.join(" ").toLowerCase();

  if (
    joined.includes("no humans") ||
    joined.includes("no human") ||
    joined.includes("nonhuman") ||
    joined.includes("non-human")
  ) {
    return null;
  }

  if (
    joined.includes("breast") ||
    joined.includes("boobs") ||
    joined.includes("girl") ||
    joined.includes("female")
  ) {
    return "1girl";
  }

  return "1boy";
}

function getCharacterSeriesTag(character) {
  if (!character) return "";

  const rawSeries =
    safeText(character?.raw?.runtime?.raw?.series) ||
    safeText(character?.raw?.master?.raw?.series) ||
    safeText(character?.raw?.index?.raw?.series) ||
    safeText(character?.series);

  return rawSeries;
}

function generatePrompt() {
  try {

    const character = getSelectedCharacter();
    if (!character) {
      setStatus("NO CHARACTER", true);
      renderPromptOutput("Please select a character first.");
      return;
    }

    const style = getSelectedStyle();
if (!style) {
  setStatus("NO STYLE", true);
  return;
}
    const outfitMode = getSelectedOutfitMode();

    const appearanceTags = dedupeTags(character.appearanceTags || []);
    const identityBaseTags = dedupeTags(character.identityTags || []);

    const genderTag = inferGenderTagFromAppearance(appearanceTags);
    const seriesTag = getCharacterSeriesTag(character);

    const identityTags = dedupeTags([
      "solo",
      genderTag,
      character.displayName,
      seriesTag,
      ...identityBaseTags,
      ...appearanceTags,
    ]);

    let outfitTags = [];
    let outfitDebug = [];

    const cachedOutfit = state.ui.generatedOutfit;

    if (cachedOutfit && cachedOutfit.mode === outfitMode && Array.isArray(cachedOutfit.tags)) {
      outfitTags = dedupeTags(cachedOutfit.tags);
      outfitDebug = outfitTags.length ? [...outfitTags] : [];
    } else if (outfitMode === "vanilla") {
      outfitTags = dedupeTags(character.defaultOutfitTags);
      outfitDebug = [...outfitTags];

      state.ui.generatedOutfit = {
        mode: outfitMode,
        tags: [...outfitTags],
        debugLines: [...outfitDebug],
        silhouette: null
      };
    } else if (outfitMode === "preset") {
      const presetResult = resolvePresetOutfit();
      outfitTags = dedupeTags(presetResult.tags);
      outfitDebug = [...outfitTags];

      state.ui.generatedOutfit = {
        mode: outfitMode,
        tags: [...outfitTags],
        debugLines: [...outfitDebug],
        presetLabel: presetResult.label || "",
        silhouette: null
      };
    } else {
      const engineResult = generateFashionEngineOutfit(style);
      outfitTags = dedupeTags(engineResult.tags);
      outfitDebug = [...outfitTags];

      state.ui.generatedOutfit = {
        mode: outfitMode,
        tags: [...outfitTags],
        debugLines: engineResult.debugLines || [],
        silhouette: engineResult.silhouette || null
      };
    }

    const styleTags = style && dom.includeStyleTags.checked
      ? dedupeTags([...style.styleTags, ...style.boostTags])
      : [];

    let poseResult = state.ui.generatedScene?.pose || null;
    let backgroundResult = state.ui.generatedScene?.background || null;

    if (!poseResult || !backgroundResult) {
      poseResult = buildPoseTags(style);
      backgroundResult = buildBackgroundTags(style);

      state.ui.generatedScene = {
        pose: poseResult,
        background: backgroundResult
      };
    }

    const poseTags = Array.isArray(poseResult?.tags) ? poseResult.tags : [];
    const backgroundTags = Array.isArray(backgroundResult?.tags) ? backgroundResult.tags : [];

    const qualityTags = dom.includeQualityTags.checked
      ? (QUALITY_PRESETS[dom.qualityPresetSelect.value] || [])
      : [];

    const embedLine =
      state.ui.embedEnabled && state.ui.embedInput
        ? formatEmbedTag(state.ui.embedInput)
        : null;

    const finalSections = [
      embedLine,
      identityTags.length ? identityTags : null,
      outfitTags.length ? outfitTags : null,
      styleTags.length ? styleTags : null,
      poseTags.length ? poseTags : null,
      backgroundTags.length ? backgroundTags : null,
      qualityTags.length ? qualityTags : null,
    ].filter(Boolean);

    const prompt = formatPrompt(finalSections);
    renderPromptOutput(prompt);
    dom.outfitDebugBox.textContent = outfitDebug.join("\n") || "No outfit breakdown.";

    addHistoryEntry({
      timestamp: new Date().toISOString(),
      character: character.displayName,
      style: style?.label || "None",
      mode: outfitMode,
      prompt,
    });
  } catch (error) {
    console.error("Generation error:", error);
    renderPromptOutput(`Generation error:\n${error.message}`);
    dom.outfitDebugBox.textContent = `Generation error:\n${error.stack || error.message}`;
    setStatus("GEN ERROR", true);
  }
}

function resolvePresetOutfit() {
  const presets = state.derived.compatiblePresets || [];
  if (!presets.length) return { label: "", tags: [] };

  const behavior = dom.presetBehaviorSelect.value;

  if (behavior === "manual") {
    const selected = presets.find((p) => p.id === dom.presetSelect.value);
    return selected ? { label: selected.label, tags: selected.tags } : { label: "", tags: [] };
  }

  const randomPreset = pickRandom(presets);
  return randomPreset ? { label: randomPreset.label, tags: randomPreset.tags } : { label: "", tags: [] };
}

function generateFashionEngineOutfit(style) {
  const freedom = getStylingFreedom();
  const reveal = getRevealLevel();
  const silhouette = pickSilhouette(style);

  if (!silhouette) {
    return {
      tags: [],
      debugLines: ["No silhouette selected."]
    };
  }

  const byCategory = groupBy(state.data.fashionDb.slice(), (item) => item.category);

  const selectedStyleId = style?.id || "";
  const allowOuterwear = !!dom.allowOuterwear?.checked;
  const allowAccessories = !!dom.allowAccessories?.checked;
  const preferDress = !!dom.preferDressMode?.checked;
  const preferLayered = !!dom.preferLayeredMode?.checked;

  function styleWeightedPool(categoryName, fallbackWeight = 1) {
    const source = byCategory[categoryName] || [];
    if (!source.length) return [];

    return source.map((item) => {
      const affinity = computeStyleAffinity(item, selectedStyleId);
      const baseWeight = Number(item.weight ?? 1) || 1;

      const weight =
        baseWeight *
        (0.72 + affinity * (1.10 - freedom * 0.35));

      return {
        ...item,
        weight: Math.max(0.001, weight)
      };
    });
  }

  function pickFromSlot(categoryName, required = false, fallbackWeight = 0.2) {
    const basePool = styleWeightedPool(categoryName, fallbackWeight);
    if (!basePool.length) return null;

    const expandedPool = getFreedomExpandedPool(basePool, freedom);

    if (!required) {
      const chance = getSilhouetteSlotWeight(silhouette, categoryName, fallbackWeight);
      if (Math.random() > chance) return null;
    }

    return weightedPick(expandedPool);
  }

  let onePiece = null;
  let top = null;
  let bottom = null;
  let underwear = null;
  let outerwear = null;
  let footwear = null;
  let legwear = null;

  const silhouetteRequires = new Set(silhouette.requiredSlots || []);

  const wantsOnesie =
    silhouetteRequires.has("onesies") ||
    silhouetteRequires.has("onesie") ||
    (preferDress && Math.random() < (0.55 + freedom * 0.25));

  const wantsLayered =
    silhouetteRequires.has("top") ||
    silhouetteRequires.has("bottom") ||
    (preferLayered && !wantsOnesie);

  if (wantsOnesie) {
    onePiece = pickFromSlot("onesies", true);
  }

  if (!onePiece || wantsLayered) {
    if (silhouetteRequires.has("top")) {
      top = pickFromSlot("top", true);
    } else if (!onePiece) {
      top = pickFromSlot("top", true);
    }

    if (silhouetteRequires.has("bottom")) {
      bottom = pickFromSlot("bottom", true);
    } else if (!onePiece) {
      bottom = pickFromSlot("bottom", true);
    }
  }

  if (silhouetteRequires.has("underwear")) {
    underwear = pickFromSlot("underwear", true);
  } else {
    const underwearChance =
      getSilhouetteSlotWeight(silhouette, "underwear", 0) *
      (0.35 + reveal * 0.95);

    if (underwearChance > 0 && Math.random() < underwearChance) {
      underwear = pickFromSlot("underwear", true);
    }
  }

  if (allowOuterwear) {
    const outerwearRequired = silhouetteRequires.has("outerwear");
    outerwear = pickFromSlot(
      "outerwear",
      outerwearRequired,
      getSilhouetteSlotWeight(silhouette, "outerwear", 0.22)
    );
  }

  footwear = pickFromSlot("footwear", true);

  legwear = pickFromSlot(
    "accessories: legwear",
    false,
    getSilhouetteSlotWeight(silhouette, "accessories: legwear", 0.18)
  );

  const accessoryCategoryNames = [
    "accessories: hair/head",
    "accessories: face",
    "accessories: neck",
    "accessories: shoulders",
    "accessories: arms",
    "accessories: hands",
    "accessories: chest/torso",
    "accessories: waist",
    "jewelry: face",
    "jewelry: neck",
    "jewelry: hands"
  ];

  let accessories = [];

  if (allowAccessories) {
    const accessoryPools = accessoryCategoryNames.flatMap((categoryName) => {
      const basePool = styleWeightedPool(categoryName);
      return getFreedomExpandedPool(basePool, freedom);
    });

    const accessoryMin = freedom >= 0.72 ? 2 : freedom >= 0.38 ? 1 : 0;
    const accessoryMax = freedom >= 0.86 ? 5 : freedom >= 0.55 ? 4 : 3;

    accessories = pickMultiple(accessoryPools, accessoryMin, accessoryMax);
  }

  const rawTags = [
    onePiece?.tag,
    top?.tag,
    bottom?.tag,
    underwear?.tag,
    outerwear?.tag,
    legwear?.tag,
    footwear?.tag,
    ...accessories.map((a) => a.tag)
  ];

  const tags = dedupeTags(rawTags.filter(Boolean));

  const debugLines = [
    `Silhouette: ${humanizeToken(silhouette.label || silhouette.id || "unknown")}`,
    `Reveal: ${Math.round(reveal * 100)}%`,
    `Styling Freedom: ${Math.round(freedom * 100)}%`,
    "",
    `One-piece: ${onePiece?.tag || "—"}`,
    `Top: ${top?.tag || "—"}`,
    `Bottom: ${bottom?.tag || "—"}`,
    `Underwear: ${underwear?.tag || "—"}`,
    `Outerwear: ${outerwear?.tag || "—"}`,
    `Legwear: ${legwear?.tag || "—"}`,
    `Footwear: ${footwear?.tag || "—"}`,
    `Accessories: ${accessories.map((a) => a.tag).join(", ") || "—"}`
  ];

  return { tags, debugLines, silhouette };
}

function previewOutfit() {
  const character = getSelectedCharacter();
  const style = getSelectedStyle();
  const mode = getSelectedOutfitMode();

  if (!character) {
    setStatus("NO CHARACTER", true);
    return;
  }

  let tags = [];
  let debug = [];
  let payload = {
    mode,
    tags: [],
    debugLines: [],
    silhouette: null
  };

  if (mode === "vanilla") {
    tags = dedupeTags(character.defaultOutfitTags);
        debug = state.ui.outfitDetailMode
      ? [
          "MODE: VANILLA",
          `TAG COUNT: ${tags.length}`,
          "",
          ...(tags.length ? tags.map((tag) => `• ${tag}`) : ["—"])
        ]
      : (tags.length ? tags.map((tag) => `• ${humanizeToken(tag)}`) : ["—"]);

    payload = {
      mode,
      tags,
      debugLines: debug,
      silhouette: null
    };
  } else if (mode === "preset") {
    const result = resolvePresetOutfit();
    tags = dedupeTags(result.tags);
        debug = state.ui.outfitDetailMode
      ? [
          "MODE: PRESET",
          `PRESET: ${result.label || "Unknown"}`,
          `TAG COUNT: ${tags.length}`,
          "",
          ...(tags.length ? tags.map((tag) => `• ${tag}`) : ["—"])
        ]
      : (tags.length ? tags.map((tag) => `• ${humanizeToken(tag)}`) : ["—"]);

    payload = {
      mode,
      tags,
      debugLines: debug,
      presetLabel: result.label || "",
      silhouette: null
    };
  } else {
    const result = generateFashionEngineOutfit(style);
    tags = dedupeTags(result.tags);

        if (state.ui.outfitDetailMode) {
      debug = result.debugLines?.length
        ? result.debugLines
        : ["No outfit generated."];
    } else {
      debug = tags.length
        ? tags.map((tag) => `• ${humanizeToken(tag)}`)
        : ["No outfit generated."];
    }

    payload = {
      mode,
      tags,
      debugLines: result.debugLines || [],
      silhouette: result.silhouette || null
    };
  }

  state.ui.generatedOutfit = payload;
  dom.outfitDebugBox.textContent = debug.join("\n");
  setStatus("OUTFIT GENERATED");
}

function previewScene() {
  const style = getSelectedStyle();

  const poseResult = buildPoseTags(style);
  const bgResult = buildBackgroundTags(style);

  const poseTags = Array.isArray(poseResult?.tags) ? poseResult.tags : [];
  const bgTags = Array.isArray(bgResult?.tags) ? bgResult.tags : [];

  state.ui.generatedScene = {
    pose: poseResult || { tags: [], debugLines: ["Pose: Off"] },
    background: bgResult || { tags: [], debugLines: ["Background: Off"] }
  };

    renderSceneBreakdown();
  setStatus("SCENE GENERATED");
}

function buildPoseTags(style) {
  if (!dom.includePoseTags?.checked) {
    return {
      tags: [],
      debugLines: ["Disabled"]
    };
  }

  const mode = safeText(dom.poseModeSelect?.value || "off");
  if (mode === "off") {
    return {
      tags: [],
      debugLines: ["Off"]
    };
  }

  const family = safeText(dom.poseFamilySelect?.value || "all");
  let pool = getPoseEntriesByFamily(family);

  if (!pool.length) {
    return {
      tags: [],
      debugLines: ["No pose available"]
    };
  }

    let picked = null;

  if (mode === "manual") {
    picked = getManualPoseEntry();

    if (picked && family !== "all" && safeText(picked.family) !== family) {
      picked = null;
    }

    if (!picked) {
      return {
        tags: [],
        debugLines: [
          `Mode: ${humanizeToken(mode)}`,
          `Family: ${humanizeToken(family || "all")}`,
          "No manual pose selected"
        ]
      };
    }
  } else {
    picked = weightedPick(
      pool.map((entry) => ({
        ...entry,
        weight: Number(entry.weight ?? 1) || 1
      }))
    );
  }

  if (!picked) {
    return {
      tags: [],
      debugLines: ["No pose selected"]
    };
  }

  const pickedMood =
  Array.isArray(picked.moods) && picked.moods.length
    ? pickRandom(picked.moods)
    : null;

const tags = dedupeTags([
  ...(Array.isArray(picked.tags) ? picked.tags : []),
  pickedMood
].filter(Boolean));


  return {
  entry: picked,
  tags,
  debugLines: [
    `Mode: ${humanizeToken(mode)}`,
    `Family: ${humanizeToken(picked.family || family || "all")}`,
    `Pose: ${humanizeToken(picked.id || picked.label || "unnamed_pose")}`,
    pickedMood ? `Mood: ${humanizeToken(pickedMood)}` : "Mood: none",
    ...tags.map((tag) => `• ${humanizeToken(tag)}`)
  ]
};

}

function buildBackgroundTags(style) {
  if (!dom.includeBackgroundTags?.checked) {
    return {
      tags: [],
      debugLines: ["Disabled"]
    };
  }

  const mode = safeText(dom.backgroundModeSelect?.value || "off");
  if (mode === "off") {
    return {
      tags: [],
      debugLines: ["Off"]
    };
  }

  const selectedTheme = safeText(dom.backgroundStyleSelect?.value || "auto");
  const selectedStyleId = style?.id || "";

  const candidateStyleKeys = getBackgroundStylePoolFromTheme(selectedTheme, selectedStyleId)
    .filter((key) => getBackgroundEntriesForStyle(key).length);

  if (!candidateStyleKeys.length) {
    return {
      tags: [],
      debugLines: ["No background pool available"]
    };
  }

  let chosenStyleKey = null;
  let pool = [];

  if (mode === "manual") {
  const manualEntry = getManualBackgroundEntry();

  if (!manualEntry) {
    return {
      tags: [],
      debugLines: ["No manual background selected"]
    };
  }

  const matchedStyleKey = candidateStyleKeys.find((key) =>
    getBackgroundEntriesForStyle(key).some(
      (entry) => safeText(entry.anchor) === safeText(manualEntry.anchor)
    )
  );

  chosenStyleKey = matchedStyleKey || "manual";
  pool = [manualEntry];
} else {
  chosenStyleKey = pickRandom(candidateStyleKeys);
  pool = getBackgroundEntriesForStyle(chosenStyleKey);
}


  if (!pool.length) {
    return {
      tags: [],
      debugLines: ["No background entry available"]
    };
  }

  const picked = weightedPick(
    pool.map((entry) => ({
      ...entry,
      weight: Number(entry.weight ?? 1) || 1
    }))
  );

  if (!picked) {
    return {
      tags: [],
      debugLines: ["No background selected"]
    };
  }

  const detailPick = picked.background_detail_pick || { min: 1, max: 2 };
  const micropropPick = picked.microprop_pick || { min: 0, max: 2 };

  const detailCount = randomInt(detailPick.min ?? 1, detailPick.max ?? 2);
  const microCount = randomInt(micropropPick.min ?? 0, micropropPick.max ?? 2);

  const details = pickMultiple(
    (picked.background_details || []).map((tag) => ({ tag, weight: 1 })),
    detailCount,
    detailCount
  ).map((x) => x.tag);

  const props = pickMultiple(
    (picked.microprops || []).map((tag) => ({ tag, weight: 1 })),
    microCount,
    microCount
  ).map((x) => x.tag);

  // First tag gets " background" suffix per AF convention
  const anchorWithSuffix = picked.anchor ? picked.anchor + " background" : null;
  const tags = dedupeTags([anchorWithSuffix, ...details, ...props].filter(Boolean));

  return {
    entry: picked,
    styleKey: chosenStyleKey,
    tags,
    debugLines: [
      `Mode: ${humanizeToken(mode)}`,
      `Theme: ${humanizeToken(selectedTheme)}`,
      `Pool: ${humanizeToken(chosenStyleKey)}`,
      `Background: ${humanizeToken(picked.anchor || "unnamed_background")}`,
      ...tags.map((tag) => `• ${humanizeToken(tag)}`)
    ]
  };
}

function formatPrompt(sections) {
  // Join tags within each block with ", " and blocks with ",\n" for readability
  return sections
    .map((section) => {
      if (!section) return null;
      if (Array.isArray(section)) {
        const line = section.filter(Boolean).map((x) => String(x).trim()).filter(Boolean).join(", ");
        return line || null;
      }
      return String(section).trim() || null;
    })
    .filter(Boolean)
    .join(",\n");
}

async function copyPrompt() {
  const text = (dom.promptOutput?.value || "").trim();
  if (!text) {
    setStatus("NOTHING TO COPY", true);
    return;
  }

  try {
    await navigator.clipboard.writeText(text);
    setStatus("COPIED");
  } catch (error) {
    console.error("Clipboard error:", error);
    setStatus("COPY FAILED", true);
  }
}

function pickRandomStyle() {

  if (!state.data.styles.length) {
    setStatus("NO STYLES", true);
    return;
  }

  const randomStyle = pickRandom(state.data.styles);
  if (!randomStyle) return;

  state.ui.selectedStyleId = randomStyle.id;
  dom.styleSelect.value = randomStyle.id;

  updateStylePanel();
  updateSummary();
  populatePresetSelect();
  updateWizardState();
  setStatus("STYLE RANDOMIZED");
}

function pickRandomCharacter() {

  const pool = getRandomCharacterPool();

  if (!pool.length) {
    setStatus("NO CHARACTER IN FILTER", true);
    return;
  }

  const randomChar = pickRandom(pool);
  if (!randomChar) return;

  selectCharacterById(randomChar.character);
  populatePresetSelect();
  setStatus("RANDOMIZED");
}

function handleSecondaryAction() {
  const step = state.ui.currentStep;

  if (step === "character") {
    pickRandomCharacter();
    return;
  }

  if (step === "style") {
    pickRandomStyle();
    return;
  }

  if (step === "outfit") {
    previewOutfit();
    return;
  }

  if (step === "scene") {
    previewScene();
    return;
  }

  if (step === "prompt") {
    setStatus("NO SECONDARY ACTION");
    return;
  }

  if (step === "summary") {
    setStatus("READY TO GENERATE");
    return;
  }

  if (step === "output") {
    setStatus("PROMPT READY");
    return;
  }
}


function addHistoryEntry(entry) {
  state.ui.history.unshift(entry);
  state.ui.history = state.ui.history.slice(0, 50);
  saveHistoryToStorage();
  renderHistory();
}

function renderHistory() {
  if (!state.ui.history.length) {
    dom.historyContent.innerHTML = `<div class="history-empty">No generations yet.</div>`;
    return;
  }

  dom.historyContent.innerHTML = state.ui.history
    .map((item, index) => {
      const date = new Date(item.timestamp);
      return `
        <div class="meta-card" style="margin-bottom:12px;">
          <div class="meta-card-title">ENTRY ${index + 1}</div>
          <div class="meta-card-body">
            <strong>Character:</strong> ${escapeHtml(item.character)}<br>
            <strong>Style:</strong> ${escapeHtml(item.style)}<br>
            <strong>Mode:</strong> ${escapeHtml(item.mode)}<br>
            <strong>Time:</strong> ${escapeHtml(date.toLocaleString())}<br><br>
            <strong>Prompt:</strong><br>
            <div style="white-space: pre-wrap;">${escapeHtml(item.prompt)}</div>
          </div>
        </div>
      `;
    })
    .join("");
}

function openHistoryModal() {
  dom.historyModal.classList.remove("hidden");
}

function closeHistoryModal() {
  dom.historyModal.classList.add("hidden");
}

function clearHistory() {
  state.ui.history = [];
  saveHistoryToStorage();
  renderHistory();
}

function saveHistoryToStorage() {
  localStorage.setItem("acid_character_builder_history", JSON.stringify(state.ui.history));
}

function loadHistoryFromStorage() {
  try {
    const raw = localStorage.getItem("acid_character_builder_history");
    state.ui.history = raw ? JSON.parse(raw) : [];
  } catch {
    state.ui.history = [];
  }
}

function saveEmbedsToStorage() {
  localStorage.setItem(
    "acid_character_builder_saved_embeds",
    JSON.stringify(state.ui.savedEmbeds)
  );
}

function loadEmbedsFromStorage() {
  try {
    const raw = localStorage.getItem("acid_character_builder_saved_embeds");
    if (raw) {
      const parsed = JSON.parse(raw) || [];
      // Migrate old string[] to new {name, forRandom, forDark}[] format
      state.ui.savedEmbeds = parsed.map(e =>
        typeof e === "string"
          ? { name: e, forRandom: false, forDark: false }
          : e
      );
    } else {
      state.ui.savedEmbeds = [];
    }
  } catch {
    state.ui.savedEmbeds = [];
  }
}

function normalizeEmbedList(value) {
  return String(value || "")
    .split(/[;,]+/)
    .map((part) => safeText(part))
    .map((part) => part.replace(/^<embed:/i, "").replace(/>$/g, "").trim())
    .filter(Boolean);
}

function formatEmbedTag(value) {
  const embeds = Array.isArray(value) ? value : normalizeEmbedList(value);
  return embeds.map((embed) => `<embed:${embed}>`).join(", ");
}

function populateSavedEmbedsSelect() {
  renderSavedEmbedList();
}

function renderSavedEmbedList() {
  const list = dom.savedEmbedList;
  if (!list) return;
  list.innerHTML = "";

  if (!state.ui.savedEmbeds.length) {
    list.innerHTML = '<div class="embed-empty">No saved embeds.</div>';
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
      syncEmbedUi();
      if (dom.embedStatusBox) dom.embedStatusBox.textContent = `Loaded: ${emb.name}`;
    });

    // Random (green) checkbox
    const rLabel = document.createElement("label");
    rLabel.className = "embed-flag-label green";
    rLabel.title = "Include in Random build";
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
    dLabel.title = "Include in Dark build";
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

function updateEmbedStatusBox() {
  if (!dom.embedStatusBox) return;

  if (!state.ui.embedEnabled) {
    dom.embedStatusBox.textContent = "Embed output: none";
    return;
  }

  const embeds = normalizeEmbedList(state.ui.embedInput);
  const formatted = formatEmbedTag(embeds);

  dom.embedStatusBox.textContent = formatted
    ? `Embed output: ${formatted}`
    : "Embed output: none";
}

function syncEmbedUi() {
  if (dom.enableEmbed) {
    dom.enableEmbed.checked = !!state.ui.embedEnabled;
    const card = dom.enableEmbed.closest(".toggle-card");
    card?.classList.toggle("active", !!state.ui.embedEnabled);
  }

  if (dom.embedInput) {
    dom.embedInput.value = normalizeEmbedList(state.ui.embedInput).join("; ");
    dom.embedInput.disabled = !state.ui.embedEnabled;
  }

  if (dom.saveEmbedButton) {
    dom.saveEmbedButton.disabled = !state.ui.embedEnabled;
  }

  if (dom.clearEmbedButton) {
    dom.clearEmbedButton.disabled = !state.ui.embedEnabled;
  }

  updateEmbedStatusBox();
}

function saveCurrentEmbed() {
  const embeds = normalizeEmbedList(dom.embedInput?.value || "");

  if (!embeds.length) {
    setStatus("NO EMBED NAME", true);
    return;
  }

  let addedCount = 0;

  embeds.forEach((embed) => {
    if (!state.ui.savedEmbeds.some(x => x.name === embed)) {
      state.ui.savedEmbeds.push({ name: embed, forRandom: false, forDark: false });
      addedCount++;
    }
  });

  state.ui.savedEmbeds.sort((a, b) => a.name.localeCompare(b.name));
  saveEmbedsToStorage();
  renderSavedEmbedList();

  state.ui.embedInput = embeds.join("; ");
  syncEmbedUi();

  setStatus(addedCount > 0 ? "EMBEDS SAVED" : "EMBEDS ALREADY SAVED");
}

function loadSelectedEmbed() {
  // Now handled per-row via ↑ button in renderSavedEmbedList
}

function deleteSelectedEmbeds() {
  // Now handled per-row via ✕ button in renderSavedEmbedList
}

function clearActiveEmbeds() {
  state.ui.embedInput = "";
  state.ui.selectedSavedEmbeds = [];

  if (dom.embedInput) {
    dom.embedInput.value = "";
  }

  if (dom.savedEmbedSelect) {
    Array.from(dom.savedEmbedSelect.options).forEach((option) => {
      option.selected = false;
    });
  }

  syncEmbedUi();
  setStatus("EMBEDS CLEARED");
}

function getSelectedCharacter() {
  if (!state.ui.selectedCharacterId) return null;
  return getAllCharacters().find((char) => char.character === state.ui.selectedCharacterId) || null;
}

function getSelectedStyle() {
  if (!state.ui.selectedStyleId) return null;
  return state.data.styles.find((style) => style.id === state.ui.selectedStyleId) || null;
}

function getSelectedOutfitMode() {
  const checked = Array.from(dom.outfitModeRadios).find((radio) => radio.checked);
  return checked ? checked.value : "vanilla";
}

function setStatus(text, isError = false) {
  dom.generationStatus.textContent = text;
  dom.generationStatus.classList.toggle("is-danger", !!isError);
}

function cleanDisplayName(value) {
  return String(value || "")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function safeText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function humanizeToken(value) {
  return safeText(value)
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

function inferPresetFamily(presetId) {
  const token = safeText(presetId);
  if (!token.includes("__")) return "general";
  return token.split("__")[0] || "general";
}

function dedupeTags(tags) {
  return Array.from(new Set(tags.filter(Boolean).map((t) => safeText(t)).filter(Boolean)));
}

function pickRandom(arr) {
  if (!arr || !arr.length) return null;
  return arr[Math.floor(Math.random() * arr.length)];
}

function weightedPick(arr) {
  if (!arr || !arr.length) return null;

  const totalWeight = arr.reduce((sum, item) => sum + Math.max(1, Number(item.weight || 1)), 0);
  let roll = Math.random() * totalWeight;

  for (const item of arr) {
    roll -= Math.max(1, Number(item.weight || 1));
    if (roll <= 0) return item;
  }

  return arr[arr.length - 1] || null;
}

function pickMultiple(arr, minCount = 0, maxCount = 2) {
  if (!arr || !arr.length) return [];

  const maxSafe = Math.min(maxCount, arr.length);
  const count = randomInt(minCount, maxSafe);

  const pool = arr.slice();
  const picked = [];

  while (picked.length < count && pool.length) {
    const item = weightedPick(pool);
    if (!item) break;

    picked.push(item);

    const idx = pool.findIndex((x) => x.tag === item.tag);
    if (idx >= 0) pool.splice(idx, 1);
  }

  return picked;
}

function randomInt(min, max) {
  if (max < min) return min;
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function groupBy(arr, fn) {
  return arr.reduce((acc, item) => {
    const key = fn(item);
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});
}

function positionFloatingResults(inputEl, resultsEl) {
  if (!inputEl || !resultsEl) return;

  const rect = inputEl.getBoundingClientRect();
  const gap = 8;
  const viewportPadding = 12;
  const preferredMaxHeight = 260;

  let left = rect.left;
  let top = rect.bottom + gap;
  let width = rect.width;

  const spaceBelow = window.innerHeight - rect.bottom - viewportPadding;
  const spaceAbove = rect.top - viewportPadding;

  let maxHeight = Math.min(preferredMaxHeight, Math.max(120, spaceBelow - gap));

  // Si pas assez de place dessous, on ouvre au-dessus
  if (spaceBelow < 180 && spaceAbove > spaceBelow) {
    maxHeight = Math.min(preferredMaxHeight, Math.max(120, spaceAbove - gap));
    top = Math.max(viewportPadding, rect.top - maxHeight - gap);
  }

  // Empêche le menu de sortir à droite
  if (left + width > window.innerWidth - viewportPadding) {
    left = Math.max(viewportPadding, window.innerWidth - viewportPadding - width);
  }

  resultsEl.style.left = `${left}px`;
  resultsEl.style.top = `${top}px`;
  resultsEl.style.width = `${width}px`;
  resultsEl.style.maxHeight = `${maxHeight}px`;
}

function bringResultsToFront(activeResults) {
  [dom.seriesResults, dom.characterResults].forEach((el) => {
    if (!el) return;
    el.classList.remove("is-front");
  });

  if (activeResults) {
    activeResults.classList.add("is-front");
  }
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}