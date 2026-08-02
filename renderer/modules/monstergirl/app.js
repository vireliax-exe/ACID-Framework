/* ACID Framework - renderer/app.js
   Version finale - Avec Character Lock et dropdown global
*/

(() => {
  'use strict';

// =====================================================
// V4.3+ Single-file Modular Layout (futureproof)
// This file remains ONE app.js, but engines are grouped
// in clearly marked blocks. Each engine block begins with
// a "COPY WITH" comment listing what to copy into another
// module later.
// =====================================================



  // ===== UTILITAIRES =====
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  
  const pick = (arr) => arr && arr.length ? arr[Math.floor(Math.random() * arr.length)] : null;
  const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  
const TECH_TIER_BY_THEME = {
  SLICE_OF_LIFE: "low",
  MODERN_URBAN: "mid",
  DARK_GOTHIC: "low",
  HIGH_FANTASY: "low",
  CYBERPUNK: "high",
  FUTURISTIC_SCI_FI: "high"
};
const inferTechTier = (themeId) => {
  const t = (TECH_TIER_BY_THEME && TECH_TIER_BY_THEME[themeId]) || "mid";
  if (t === "high") return 85;
  if (t === "low") return 25;
  return 55; // mid
};
  const pickByThreshold = (arr, threshold, key = 'threshold') => {
    if (!arr || arr.length === 0) return null;

    const eligible = arr.filter(item => (item?.[key] ?? item?.threshold ?? 0) <= threshold);

    if (eligible.length === 0) {
      // fallback: pick among the minimum-threshold group
      const minThreshold = Math.min(...arr.map(item => (item?.[key] ?? item?.threshold ?? 0)));
      const mins = arr.filter(item => (item?.[key] ?? item?.threshold ?? 0) === minThreshold);
      return pick(mins);
    }

    // Weighted pick without expanding an array
    let total = 0;
    for (const it of eligible) {
      const w = Number(it?.weight ?? 1);
      if (Number.isFinite(w) && w > 0) total += w;
    }
    if (total <= 0) return pick(eligible);

    let r = Math.random() * total;
    for (const it of eligible) {
      const w = Number(it?.weight ?? 1);
      if (!Number.isFinite(w) || w <= 0) continue;
      r -= w;
      if (r <= 0) return it;
    }
    return eligible[eligible.length - 1] || null;
  };

const pickByWeight = (arr, defaultWeight = 1) => {
  if (!arr) return null;

  // Tolerate { ... } objects by using their values
  const list = Array.isArray(arr)
    ? arr
    : (typeof arr === "object" ? Object.values(arr) : []);

  if (!Array.isArray(list) || list.length === 0) return null;

  let total = 0;
  for (const it of list) {
    const w = Number(it?.weight ?? defaultWeight);
    if (Number.isFinite(w) && w > 0) total += w;
  }
  if (total <= 0) return list[Math.floor(Math.random() * list.length)] || null;

  let r = Math.random() * total;
  for (const it of list) {
    const w = Number(it?.weight ?? defaultWeight);
    if (!Number.isFinite(w) || w <= 0) continue;
    r -= w;
    if (r <= 0) return it;
  }
  return list[list.length - 1] || null;
};

const pickWeighted = (items, getWeight) => {
  if (!items) return null;
  const list = Array.isArray(items) ? items : Object.values(items);
  if (!Array.isArray(list) || list.length === 0) return null;

  let total = 0;
  const weights = list.map((it) => {
    const w = Number(getWeight ? getWeight(it) : (it?.weight ?? 1));
    const ww = Number.isFinite(w) && w > 0 ? w : 0;
    total += ww;
    return ww;
  });

  if (total <= 0) return list[Math.floor(Math.random() * list.length)] || null;

  let r = Math.random() * total;
  for (let i = 0; i < list.length; i++) {
    r -= weights[i];
    if (r <= 0) return list[i];
  }
  return list[list.length - 1] || null;
};

  // ===== MORPH WEIGHTING (bodymorph heavy bias) =====
  // Keeps heavy morph tags from being ignored by the model.
  // Tiers tuned to match your previous outputs:
  // - light  : 1 + 0.35*m01  (cap 1.35)
  // - medium : 1 + 0.55*m01  (cap 1.55)
  // - heavy  : 1 + 0.85*m01  (cap 1.85)
  const morphWeight = (tag, monsterPct, tier = 'heavy') => {
    if (!tag) return null;
    // If already weighted or wrapped, don't touch
    if (tag.startsWith('(') || tag.includes(':')) return tag;
    const m01 = Math.max(0, Math.min(1, (monsterPct || 0) / 100));
    const scales = { light: 0.35, medium: 0.55, heavy: 0.85 };
    const caps   = { light: 1.35, medium: 1.55, heavy: 1.85 };
    const s = scales[tier] ?? scales.heavy;
    const cap = caps[tier] ?? caps.heavy;
    let w = 1 + (s * m01);
    if (w <= 1.01) return tag;
    if (w > cap) w = cap;
    return `(${tag}:${w.toFixed(2)})`;
  };


  const safeText = (x) => {
    if (x == null) return '';
    if (typeof x === 'string') return x;
    if (typeof x === 'number' || typeof x === 'boolean') return String(x);
    if (Array.isArray(x)) return x.map(safeText).filter(Boolean).join(', ');
    if (typeof x === 'object') {
      return x.text || x.name || x.label || '';
    }
    return '';
  };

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

    const loadAudioPreference = () => {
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
  };

  const applyAudioState = () => {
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
};

// ===== GESTION AUDIO =====
  let ambientAudio = null;
  let clickAudio = null;
  let isAudioInitialized = false;
  let audioEnabled = true;

  const initAudio = () => {
    if (isAudioInitialized) return;

    try {
      const audioPath = getAssetsBaseUrl();

      ambientAudio = new Audio(audioPath + 'static.mp3');
      ambientAudio.loop = true;
      ambientAudio.volume = 0.15;

      clickAudio = new Audio(audioPath + 'crt_click.mp3');
      clickAudio.volume = 0.4;

      isAudioInitialized = true;
      console.log('✅ Audio initialized');
    } catch (error) {
      console.warn('❌ Failed to initialize audio:', error);
    }
  };

  const playClickSound = () => {
  if (!audioEnabled || !clickAudio) return;

  try {
    const click = clickAudio.cloneNode();
    click.volume = clickAudio.volume;
    click.play().catch(() => {});
  } catch (_) {}
};

  const enableAudio = () => {
  if (!isAudioInitialized) initAudio();
  applyAudioState();

  document.removeEventListener('click', enableAudio);
  document.removeEventListener('keydown', enableAudio);
  document.removeEventListener('touchstart', enableAudio);
};

window.addEventListener('message', (event) => {
  const data = event?.data;
  if (!data || data.type !== 'ACID_AUDIO_STATE') return;

  audioEnabled = !!data.enabled;

  try {
    localStorage.setItem('acidfw_audio_enabled', String(audioEnabled));
  } catch (_) {}

  applyAudioState();

  console.log('🎛️ Audio state received from launcher:', audioEnabled);
});

  // ===== CHARGEMENT JSON =====
  let fs = null, path = null;
  try {
    fs = window.require?.('fs');
    path = window.require?.('path');
  } catch (_) {}

  const loadJSON = async (relPath) => {
    try {
      if (fs && path && typeof __dirname === 'string') {
        const abs = path.resolve(__dirname, relPath);
        const raw = await fs.promises.readFile(abs, 'utf8');
        return JSON.parse(raw);
      }
      const res = await fetch(relPath);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    } catch (error) {
      console.warn(`Failed to load ${relPath}:`, error);
      return null;
    }
  };

  // ===== ESTIMATION TOKENS =====
  const estimateTokens = (text) => {
    if (!text) return 0;
    const words = text.split(/[\s,]+/).length;
    return Math.ceil(words * 0.75);
  };

  const optimizePrompt = (prompt, maxTokens = 75) => {
    // De-duplicate comma-separated tags line-by-line while preserving order.
    const dedupeCommaTags = (line) => {
      // Keep control lines intact
      const t = line.trim();
      if (!t) return line;
      if (t.startsWith('Prompt:')) return line;
      if (t.startsWith('<segment:')) return line;
      if (t.startsWith('<break>')) return line;
      if (t.startsWith('monster_intensity:') || t.startsWith('suggestive_intensity:')) return line;
      // Lines with embedded segment instructions (no commas) are fine
      if (!line.includes(',')) return line;

      // Split by commas, trim, dedupe exact matches
      const parts = line.split(',').map(p => p.trim()).filter(Boolean);
      const seen = new Set();
      const out = [];
      for (const p of parts) {
        if (seen.has(p)) continue;
        seen.add(p);
        out.push(p);
      }
      return out.join(', ');
    };

    const normalizedLines = prompt.split('\n').map(dedupeCommaTags);
    const normalizedPrompt = normalizedLines.join('\n');

    const estimatedTokens = estimateTokens(normalizedPrompt);
    if (estimatedTokens <= maxTokens) return normalizedPrompt;

    // If still too long, apply light truncation on specific long lines.
    const optimized = [];
    for (const line of normalizedLines) {
      if (line.startsWith('MORPHOLOGY:') && line.length > 100) {
        optimized.push(line.substring(0, 100) + '...');
      } else if (line.startsWith('SKIN:') && line.length > 80) {
        optimized.push(line.substring(0, 80) + '...');
      } else {
        optimized.push(line);
      }
    }

    return optimized.join('\n');
  };
 

  // ===== VALIDATION DES TAGS =====
  const tagBlacklist = [
    'score_9', 'score_8', 'score_7', 'score_6', '8k', '4k', 
    'hdr', 'high quality', 'detailed', 'many', 'highres'
  ];

  const tagAliases = {
    'femboy': 'otoko_no_ko',
    'muscular': 'toned',
    'clavicle': 'collarbone',
    'sharp teeth': 'shark_teeth',
    'v-line': 'groin',
    'abs': 'toned',
    'pointy ears': 'pointed_ears'
  };

  const validateTag = (tag) => {
    if (!tag) return '';
    let cleaned = tag.toLowerCase().trim();
    
    for (const [bad, good] of Object.entries(tagAliases)) {
      if (cleaned.includes(bad)) {
        cleaned = cleaned.replace(bad, good);
      }
    }
    
    if (tagBlacklist.includes(cleaned)) return '';
    
    return cleaned;
  };


  // ===== BACKGROUND V2 (richer environments, 6-9 tags, safe for subject) =====
  // Expects background_v2.json in database folder. If missing, falls back to theme.lighting/backgrounds/props.
  const buildBackgroundV2Tags = (themeId, backgroundV2Data, fallbackTheme, monsterPct = 50) => {
    const out = [];
    const cfg = (backgroundV2Data && typeof backgroundV2Data === 'object') ? backgroundV2Data : null;
    const packs = cfg?.packs || cfg?.themes || cfg?.backgrounds || null;

    // Helper to pick from array of strings/objects
    const pickTag = (arr) => {
      const it = pickByWeight(Array.isArray(arr) ? arr : []);
      const t = safeText(it);
      return validateTag(t) || t;
    };

    // If cfg not loaded, fallback legacy
    if (!cfg || !packs) {
      const lighting = safeText(pick(fallbackTheme?.lighting));
      const bg = safeText(pick(fallbackTheme?.backgrounds));
      const props = safeText(pick(fallbackTheme?.props));
      return [lighting, bg, props].filter(Boolean);
    }

    // Determine pack by theme id, with soft fallback to "default"
    const pack = packs[themeId] || packs[themeId?.toLowerCase?.()] || packs.default || packs.DEFAULT || null;

    // If pack missing, fallback legacy
    if (!pack) {
      const lighting = safeText(pick(fallbackTheme?.lighting));
      const bg = safeText(pick(fallbackTheme?.backgrounds));
      const props = safeText(pick(fallbackTheme?.props));
      return [lighting, bg, props].filter(Boolean);
    }

    // Target count (B preset: 6-9 tags)
    const minT = Number(cfg.target_tags_min ?? 6);
    const maxT = Number(cfg.target_tags_max ?? 9);
    const target = randInt(Math.max(3, minT), Math.max(Math.max(3, minT), maxT));

    // Optional safe boosters (do NOT use background_focus)
    const boosters = Array.isArray(cfg.safe_boosters) ? cfg.safe_boosters : ['detailed_background', 'complex_background', 'depth_of_field'];

    // Pull layers: location / structure / lighting / atmosphere / props / foreground
    const layers = [
      pack.locations,
      pack.structures,
      pack.lighting,
      pack.atmosphere,
      pack.props,
      pack.foreground
    ];

    for (const layer of layers) {
      if (out.length >= target) break;
      if (Array.isArray(layer) && layer.length) {
        const t = safeText(pickByWeight(layer));
        if (t) out.push(t);
      }
    }

    // Fill until target using a mixed pool
    const pool = []
      .concat(Array.isArray(pack.locations) ? pack.locations : [])
      .concat(Array.isArray(pack.structures) ? pack.structures : [])
      .concat(Array.isArray(pack.lighting) ? pack.lighting : [])
      .concat(Array.isArray(pack.atmosphere) ? pack.atmosphere : [])
      .concat(Array.isArray(pack.props) ? pack.props : [])
      .concat(Array.isArray(pack.foreground) ? pack.foreground : []);

    while (out.length < target && pool.length) {
      const t = safeText(pickByWeight(pool));
      if (t) out.push(t);
      if (out.length > 30) break;
    }

    // Add 0-1 booster sometimes
    if (boosters.length && Math.random() < 0.6) {
      out.push(pick(boosters));
    }

    // Light bleed (15%) at monster==100 only: add a tag from a random other pack to keep surprises
    if (Number(monsterPct) === 100 && Math.random() < 0.15) {
      const keys = Object.keys(packs).filter(k => k && k !== themeId && k.toLowerCase?.() !== 'default');
      const other = keys.length ? packs[pick(keys)] : null;
      if (other) {
        const otherPool = []
          .concat(Array.isArray(other.locations) ? other.locations : [])
          .concat(Array.isArray(other.props) ? other.props : [])
          .concat(Array.isArray(other.atmosphere) ? other.atmosphere : []);
        const t = safeText(pickByWeight(otherPool));
        if (t) out.push('eldritch_bleed', t);
      }
    }

    // Clean: validate, de-dupe, cap
    const seen = new Set();
    const clean = [];
    for (const raw of out) {
      const tag = validateTag(safeText(raw));
      if (!tag) continue;
      if (seen.has(tag)) continue;
      seen.add(tag);
      clean.push(tag);
      if (clean.length >= 12) break;
    }

    return clean;
  };

// ===== THEME COHERENCY (tech_tier) HELPERS =====
const getThemeTechWindow = (db, themeId, fallback = { min: 0, max: 100 }) => {
  const win = db?.theme_coherency?.windows?.[themeId];
  if (!win) return fallback;
  const min = Number(win.min);
  const max = Number(win.max);
  if (Number.isFinite(min) && Number.isFinite(max) && min <= max) return { min, max };
  return fallback;
};

const getDefaultTechTierIfMissing = (db, fallback = 50) => {
  const v = db?.theme_coherency?.default_tech_tier_if_missing;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

// Return true if an item passes coherency given mode + window.
// mode: "unlocked" | "biased" | "locked"
const passesTechCoherency = ({ tier, window, mode }) => {
  if (mode === "unlocked") return true;

  const t = Number(tier);
  const min = Number(window.min);
  const max = Number(window.max);

  if (!Number.isFinite(t)) return true; // fail-open (we'll supply defaults anyway)

  // locked: strict window
  if (mode === "locked") return (t >= min && t <= max);

  // biased: window always passes, outside passes with decreasing probability
  if (t >= min && t <= max) return true;

  // distance from window
  const d = t < min ? (min - t) : (t - max);

  // Simple step curve (tunable)
  // 0..5 => 80%, 6..10 => 60%, 11..15 => 40%, 16..20 => 20%, >20 => 0%
  let p = 0;
  if (d <= 5) p = 0.80;
  else if (d <= 10) p = 0.60;
  else if (d <= 15) p = 0.40;
  else if (d <= 20) p = 0.20;
  else p = 0.0;

  return Math.random() < p;
};

// Filters an array of items (either strings or {text, ...}) by tech coherency.
// If item is a string => treated as "no tech_tier" and uses default.
const filterByTechCoherency = (arr, db, themeId, mode) => {
  if (!Array.isArray(arr) || !arr.length) return arr;

  const window = getThemeTechWindow(db, themeId);
  const defTier = getDefaultTechTierIfMissing(db, 50);

  const passed = arr.filter(item => {
    if (typeof item === "string") {
      return passesTechCoherency({ tier: defTier, window, mode });
    }
    const tier = (item && typeof item === "object") ? (item.tech_tier ?? defTier) : defTier;
    return passesTechCoherency({ tier, window, mode });
  });

  // fail-open: if we filtered everything, return original (avoid empty generation)
  return passed.length ? passed : arr;
};

  // ===== ACID FASHION ENGINE V3.5 (layered outfits) =====
  const buildOutfitSystemV3 = (theme, monsterPct, suggestivePct, rating, bodyTypeTag = '') => {
      const db = state.data.clothing_system_v2;
      if (!db) return [];
  
      const themeId = theme?.id || theme || '';
      const m01 = clamp01((monsterPct || 0) / 100);
      const s01 = clamp01((suggestivePct || 0) / 100);
      const tech = (typeof inferTechTier === 'function') ? inferTechTier(themeId) : (TECH_TIER_BY_THEME?.[themeId] ?? 50);

      // ===== CLOTHES THEME MODE (3-state) =====
// expected values: "unlocked" | "biased" | "locked"
const clothesThemeMode = (state.clothesThemeMode || "biased");

// Try to find theme-specific pools inside clothing_system_v2.json (supports several possible structures)
const themeKey = String(themeId || "").toUpperCase();
const themeDb =
  (db.themes && (db.themes[themeKey] || db.themes[themeId])) ||
  (db.by_theme && (db.by_theme[themeKey] || db.by_theme[themeId])) ||
  (db.theme_overrides && (db.theme_overrides[themeKey] || db.theme_overrides[themeId])) ||
  null;

// returns an array pool for a given layer key depending on mode
const getLayer = (key) => {
  const globalPool = (db.layers && db.layers[key]) || db[key] || [];
  const themePool  = (themeDb && ((themeDb.layers && themeDb.layers[key]) || themeDb[key])) || [];

  // Helper local: applique le filtre tech_tier au pool choisi
  const applyCoherency = (pool) => {
    // db = clothing_system_v2 (contient theme_coherency.windows + default)
    return filterByTechCoherency(pool, db, themeId, clothesThemeMode);
  };

  // 1) UNLOCKED: ignore theme pools
  if (clothesThemeMode === "unlocked") {
    return applyCoherency(globalPool); // <- oui, même en unlocked ça ne fait rien (passesTechCoherency retourne true)
  }

  // 2) LOCKED: theme only (fallback if missing)
  if (clothesThemeMode === "locked") {
    const pool = (themePool && themePool.length) ? themePool : globalPool;
    return applyCoherency(pool);
  }

  // 3) BIASED (default): prefer theme pool but allow escape sometimes
  if (themePool && themePool.length) {
    const biasChance = 0.70; // 70% thème / 30% global
    const pool = (Math.random() < biasChance) ? themePool : globalPool;
    return applyCoherency(pool);
  }

  return applyCoherency(globalPool);
};
  
  // ---- DEBUG (toggle)
const DEBUG_FASHION = true;
const dbg = (...args) => { if (DEBUG_FASHION) console.log("[FASHION]", ...args); };

      // 0 = "no fashion sense", 1 = coordinated
      const fashionSense = clamp01((Math.random() * 0.8) + 0.2 + 0.12 * s01);
      // 0 = propre, 1 = n'importe quoi (mais jamais 0 -> toujours un peu de "vie")
      const fashionChaos = clamp01(0.15 + (1 - fashionSense) * 0.65);

      // --- Silhouette Sets (bias packs, NOT strict rules)
const sets = Array.isArray(db.silhouette_sets) ? db.silhouette_sets : [];
const pickedSet = sets.length ? pickByWeight(sets.map(s => ({
  id: s.id,
  weight: Number(s.weight ?? 1),
  bias: s.bias || {}
}))) : null;

const setBias = pickedSet?.bias || null;

      let out = [];
      const seen = new Set();
  
      const push = (tag) => {
        const t = validateTag(safeText(tag));
        if (!t || seen.has(t)) return;
        seen.add(t);
        out.push(t);
      };
  
      const pickW = (arr) => {
        const it = pickByWeight(arr || []);
        return it ? it.text : null;
      };
  
      const randomFromArr = (arr) => (Array.isArray(arr) && arr.length) ? arr[Math.floor(Math.random() * arr.length)] : null;
  
  const pickBiased = (layerKey, weightedPool) => {
  const pool = weightedPool || [];

  // Si pas de set, fallback normal
  const biasedList = (setBias && Array.isArray(setBias[layerKey])) ? setBias[layerKey] : null;
  if (!biasedList || !biasedList.length) return pickW(pool);

  // "Bias, puis sabotage"
  // - fashionSense haut => on suit plus souvent le set
  // - fashionChaos haut => on ignore plus souvent le set
  const followChance = clamp01(0.30 + fashionSense * 0.55 - fashionChaos * 0.35);

  if (Math.random() < followChance) {
    // On prend un tag du bias (tag direct, pas pondéré)
    return randomFromArr(biasedList) || pickW(pool);
  }

  // sabotage / normal
  return pickW(pool);
};

      // --- Accessory slotting (soft): prevents triple gloves etc when fashionSense is high
      const accSlotOf = (tag) => {
        if (!tag) return "misc";
        const t = tag;
  
        // head
        if (["cap","hat","beret","beanie","goggles","glasses","sunglasses","headphones","hair_ornament","ribbon","flower_accessory","hair_flower","hairclip","hairpin","tiara","crown","hood"].includes(t)) return "head";
        // neck
        if (["choker","necklace","pendant","scarf","collar"].includes(t)) return "neck";
        // hands/arms
        if (["gloves","fingerless_gloves","long_gloves","arm_guards","bracers","gauntlets"].includes(t)) return "hands";
        // waist/hips
        if (["belt","chain_belt","waist_belt","hip_belt"].includes(t)) return "waist";
        // legs
        if (["garter_belt","thigh_strap","leg_strap","leg_warmers","garter_straps"].includes(t)) return "legs";
        // body layering
        if (["straps","harness","chains","body_chain","shoulder_strap","chest_strap"].includes(t)) return "body";
        // jewelry misc
        if (["earrings","multiple_earrings","ring","bracelet","multiple_bracelets"].includes(t)) return "jewelry";
        return "misc";
      };
  
      const usedSlots = new Set();
      const pushAccessorySmart = (tag, opts = {}) => {
  const { allowDuplicateSlot = false } = opts;
  const slot = accSlotOf(tag);

  if (!allowDuplicateSlot && usedSlots.has(slot) && fashionSense > 0.45) {
    // small chance to keep the "no fashion sense" vibe even when coordinated
    if (Math.random() < 0.12) push(tag);
    return;
  }

  usedSlots.add(slot);
  push(tag);
};
  
      // =========================
      // 1) STYLE DIRECTION (directional, but not absolute)
      // =========================
      const pickWeightedId = (pairs) => {
        const it = pickByWeight((pairs || []).map(([id, w]) => ({ id, weight: w })));
        return it ? it.id : (pairs && pairs.length ? pairs[0][0] : "street");
      };
  
      let style;
      if (tech > 70) {
        style = pickWeightedId([
          ["techwear", 4],
          ["combat", 3],
          ["elegant", 2],
          ["corrupted", 1]
        ]);
      } else if (tech > 40) {
        style = pickWeightedId([
          ["street", 4],
          ["minimal", 2],
          ["combat", 2],
          ["elegant", 2]
        ]);
      } else {
        style = pickWeightedId([
          ["mystical", 4],
          ["elegant", 3],
          ["combat", 2],
          ["corrupted", 1]
        ]);
      }
    dbg("theme", themeId, "style", style);
    dbg("fashionSense", fashionSense.toFixed(2), "fashionChaos", fashionChaos.toFixed(2), "suggestive", s01.toFixed(2));
    dbg("silhouette_set", pickedSet?.id || "NONE");

      // =========================
      // 2) SILHOUETTE (dominant direction, still allows variety)
      // =========================
      const silhouetteMap = {
        combat: ["armor", "battle_ready", "tactical_gear", "layered_outfit"],
        street: ["streetwear", "oversized_clothing", "layered_outfit"],
        elegant: ["elegant_outfit", "flowing_clothes", "minimalist_outfit"],
        mystical: ["fantasy_attire", "flowing_clothes", "layered_outfit"],
        techwear: ["futuristic_clothing", "layered_outfit", "tight_clothing"],
        gothic: ["gothic_fashion"],
        minimal: ["minimalist_outfit"],
        corrupted: ["asymmetrical_clothing", "layered_outfit"]
      };
  
      const silhouetteChoices = silhouetteMap[style] || (db.silhouette || []).map(s => s.text);
      let silhouette = randomFromArr(silhouetteChoices) || pickW(db.silhouette);

const setSil = (setBias && Array.isArray(setBias.silhouette)) ? setBias.silhouette : null;
if (setSil && setSil.length) {
  // même logique "bias puis sabotage"
  const followChance = clamp01(0.35 + fashionSense * 0.55 - fashionChaos * 0.35);
  if (Math.random() < followChance) silhouette = randomFromArr(setSil) || silhouette;
}

push(silhouette);
  
// =========================
// 2.5) ONEPIECE (optional, keeps chaos, supports silhouette_sets)
// =========================
const onepieceArr = getLayer("onepiece");

let useOnepiece = false;
if (onepieceArr && onepieceArr.length) {
  const baseChance = 0.18;
  const styleBoost = (style === "elegant") ? 0.10 : (style === "minimal") ? -0.05 : 0.0;
  const senseBoost = (fashionSense > 0.65) ? 0.06 : 0.0;
  const chaosBoost = (fashionChaos > 0.70) ? 0.05 : 0.0;

  const chance = clamp01(baseChance + styleBoost + senseBoost + chaosBoost);
  useOnepiece = Math.random() < chance;
}

let onepiece = null;
if (useOnepiece) {
  onepiece = pickBiased("onepiece", onepieceArr);
  if (onepiece) push(onepiece);
}

dbg("onepiece", onepiece ? onepiece : "NONE");

// =========================
// 3) BASE LAYERS
// =========================
if (!onepiece) {
  push(pickBiased("base_top", getLayer("base_top")));
  push(pickBiased("bottom",   getLayer("bottom")));
}
      // =========================
      // 4) OUTERWEAR (soft reroll for high fashionSense in modern urban)
      // =========================
      const outerArr = getLayer("outerwear");
      const onepieceOuterFactor = onepiece ? 0.75 : 1.0;
      const outerChance = (0.6 - 0.2 * m01) * onepieceOuterFactor;
      let outer = (style !== "minimal" && Math.random() < outerChance) ? pickBiased("outerwear", outerArr) : null;
  
      if (outer && themeId === "MODERN_URBAN" && fashionSense > 0.6) {
        if (["cape", "cloak", "hooded_cloak"].includes(outer) && Math.random() < 0.8) {
          // reroll once to urban-friendly outerwear (still not guaranteed)
          outer = randomFromArr(["open_jacket", "oversized_jacket", "long_coat", "trench_coat"]) || outer;
        }
      }
      if (outer) push(outer);

      dbg("outerwear", outer ? outer : "NONE", "outerChance", (outerChance ?? null));
  
      // =========================
      // 5) FOOTWEAR (no hard filters, soft bias when coordinated)
      // =========================
      const footwearArrRaw = getLayer("footwear");
      const footwearChoices = footwearArrRaw.map(x => x.text).filter(Boolean);
      let footwear = pickBiased("footwear", footwearArrRaw) || randomFromArr(footwearChoices) || pickW(footwearArrRaw);
  
      if (style === "combat" && fashionSense > 0.55 && Math.random() < 0.65) {
        footwear = randomFromArr(["combat_boots", "armored_boots", "knee_boots", "ankle_boots"]) || footwear;
      } else if (style === "techwear" && fashionSense > 0.55 && Math.random() < 0.55) {
        footwear = randomFromArr(["armored_boots", "combat_boots", "platform_shoes"]) || footwear;
      } else if (style === "street" && fashionSense > 0.55 && Math.random() < 0.55) {
        footwear = randomFromArr(["sneakers", "ankle_boots", "combat_boots"]) || footwear;
      }
      push(footwear);
  
      // =========================
      // 6) LEGWEAR (progressive w/ suggestive + silhouette bias)
      // =========================
const legwearArr = getLayer("legwear");

if (Math.random() < (0.35 + 0.25 * s01)) {
  push(pickBiased("legwear", legwearArr));
}

// progression suggestive intacte (ne passe PAS par bias volontairement)
if (s01 > 0.40 && Math.random() < 0.55) push("thighhighs");
if (s01 > 0.65 && Math.random() < 0.45) push("garter_straps");
  
// =========================
// 7) ACCESSORIES (slot-based + skip + over-accessorized)
// =========================
const accCfg = db.accessory_generation || {};
const slotSkip = typeof accCfg.slot_pick_skip_chance === "number" ? accCfg.slot_pick_skip_chance : 0.10;

const extraMin = typeof accCfg.over_accessorized_extra_picks_min === "number" ? accCfg.over_accessorized_extra_picks_min : 1;
const extraMax = typeof accCfg.over_accessorized_extra_picks_max === "number" ? accCfg.over_accessorized_extra_picks_max : 6;
const preferExistingSlotChance =
  typeof accCfg.over_accessorized_prefer_existing_slot_chance === "number"
    ? accCfg.over_accessorized_prefer_existing_slot_chance
    : 0.60;

// helper local: shuffle
const shuffleArr = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// slots disponibles
const accObj = db.accessories;
const slotNames = (accObj && typeof accObj === "object")
  ? Object.keys(accObj).filter(k => Array.isArray(accObj[k]) && accObj[k].length)
  : [];

if (slotNames.length) {
  // combien de slots on inclut ? 0..tous
  let slotsCount = Math.floor(Math.random() * (slotNames.length + 1));

  // biais léger: si fashionSense est haut, un peu moins d'extrêmes (mais possible)
  if (fashionSense > 0.7 && Math.random() < 0.6) {
    slotsCount = Math.max(
      0,
      Math.min(slotNames.length, Math.round(slotNames.length * (0.25 + Math.random() * 0.35)))
    );
  }

  // biais chaos: si fashionChaos est haut, parfois 0 slot ou full slots
  if (fashionChaos > 0.6 && Math.random() < 0.35) {
    slotsCount = (Math.random() < 0.5) ? 0 : slotNames.length;
  }

  const chosenSlots = shuffleArr(slotNames).slice(0, slotsCount);

  let accPicked = 0;
  let accSkipped = 0;
  let accExtras = 0;

  const pickFromSlot = (slot, allowDuplicateSlot = false) => {
    // skip (ou config)
    if (Math.random() < slotSkip) { accSkipped++; return; }

    const it = pickByWeight(accObj[slot]);
    const tag = it ? it.text : null;
    if (tag) {
      accPicked++;
      pushAccessorySmart(tag, { allowDuplicateSlot });
    }
  };

  // 1 pick par slot sélectionné
  for (const slot of chosenSlots) pickFromSlot(slot, false);

  // mini-profil over_accessorized (plus probable avec chaos)
  const overAccessorized = Math.random() < (0.10 + fashionChaos * 0.25);

  if (overAccessorized) {
    const extras =
      extraMin + Math.floor(Math.random() * (Math.max(extraMin, extraMax) - extraMin + 1));
    accExtras = extras;

    for (let i = 0; i < extras; i++) {
      const preferExisting = chosenSlots.length && Math.random() < preferExistingSlotChance;
      const slot = preferExisting
        ? chosenSlots[Math.floor(Math.random() * chosenSlots.length)]
        : slotNames[Math.floor(Math.random() * slotNames.length)];

      // allowDuplicateSlot=true => 2+ picks dans le même slot possible
      pickFromSlot(slot, true);
    }
  }

  // ✅ Debug summary (once per generation)
  dbg("accessories", {
    slotsTotal: slotNames.length,
    slotsChosen: chosenSlots.length,
    skipped: accSkipped,
    picked: accPicked,
    extras: accExtras
  });
}  

const normalizeMaterialTag = (tag) => {
  if (!tag) return tag;

  const FABRIC_MAP = {
    cotton: "cotton_fabric",
    silk: "silk_fabric",
    satin: "satin_fabric",
    velvet: "velvet_fabric",
    lace: "lace_fabric",
    knit: "knit_fabric",
    holographic: "holographic_fabric",
    transparent: "transparent_fabric",
    suede: "suede_fabric",
    linen: "linen_fabric",
    wool: "wool_fabric",
    canvas: "canvas_fabric"
  };

  const SAFE_AS_IS = new Set([
    "denim",
    "leather",
    "latex",
    "rubber",
    "chainmail",
    "carbon_fiber",
    "fur_trim",
    "spandex"
  ]);

  if (FABRIC_MAP[tag]) return FABRIC_MAP[tag];
  if (SAFE_AS_IS.has(tag)) return tag;

  return tag;
};
      // =========================
      // 8) MATERIAL + PATTERN (tech-aware filtering)
      // =========================
      const matsRaw = db.detail?.materials || db.materials || [];
      const mats = matsRaw.filter(m => {
        const t = m?.text;
        if (!t) return false;
        if (tech > 70) return !["silk","velvet","chainmail","satin","cotton"].includes(t);
        if (tech < 40) return !["holographic","carbon_fiber","latex","transparent_panels"].includes(t);
        return true;
      });
  
      const pats = db.detail?.patterns || db.patterns || [];
  
      if (Math.random() < 0.50) {
       const mat = pickW(mats);
       push(normalizeMaterialTag(mat));
      }
      if (Math.random() < 0.30) push(pickW(pats));
  
      // =========================
      // 9) CORRUPTION TIERS (tech aware)
      // =========================
      if (m01 > 0.55 && Math.random() < (0.20 + 0.35 * m01)) push("torn_clothing");
      if (m01 > 0.68 && Math.random() < (0.18 + 0.30 * m01)) push("corrupted_fabric");
  
      if (m01 > 0.82 && Math.random() < (0.12 + 0.25 * m01)) {
        if (tech > 60) push("biomechanical_clothing");
        else push("organic_armor");
      }
  
      // =========================
      // 10) MORPHOLOGY nudges (soft, not forcing)
      // =========================
      const bt = String(bodyTypeTag || '').toLowerCase();
      if (bt.includes("voluptuous") && Math.random() < 0.30) push("corset");
      if (bt.includes("athletic") && Math.random() < 0.25) push("tactical_gear");
  
      // =========================
      // 11) SOFT ANTI-CONTRADICTIONS (only when coordinated)
      // =========================
      if (fashionSense > 0.55) {
  // avoid multiple glove-types
  const gloveTags = ["gloves", "fingerless_gloves", "long_gloves"];
  const presentGloves = gloveTags.filter(t => seen.has(t));
  if (presentGloves.length > 1) {
    const keep = randomFromArr(presentGloves);
    // Filtrer out pour ne garder que le gant choisi
    out = out.filter(tag => {
      const t = String(tag || "");
      return !gloveTags.includes(t) || t === keep;
    });
    // Mettre à jour seen pour rester cohérent (optionnel mais prudent)
    seen.clear();
    out.forEach(t => seen.add(t));
  }
}
// =========================
// 11B) THEME SIGNATURE (Option A - soft glue)
// Adds 1–2 theme markers if none are present, especially in LOCKED mode
// =========================
{
  const mode = (state.clothesThemeMode || "biased"); // unlocked | biased | locked
  const themeKey = String(themeId || "").toUpperCase();

  // Theme signature pool can live in different places depending on your JSON
  const sigPool =
    (db.theme_signature && (db.theme_signature[themeKey] || db.theme_signature[themeId])) ||
    (themeDb && themeDb.theme_signature) ||
    [];

  const hasSignature = Array.isArray(sigPool) && sigPool.length
    ? out.some(t => sigPool.some(sig => String(t || "").includes(String(sig))))
    : true; // if no pool, do nothing

  if (!hasSignature && Array.isArray(sigPool) && sigPool.length) {
    // Locked: always add at least one signature
    if (mode === "locked") {
      push(pickW(sigPool));
      // Optional: sometimes add a 2nd one if monster is high (keeps vibes strong)
      if (m01 > 0.55 && Math.random() < 0.40) push(pickW(sigPool));
    }
    // Biased: only sometimes add one (soft hint)
    else if (mode === "biased") {
      if (Math.random() < 0.35) push(pickW(sigPool));
    }
  }
}
      // ===== CLOTHES THEME MODE FILTER (3-state) =====
      const mode = (state.clothesThemeMode || "biased"); // unlocked | biased | locked

      // Helper: remove tags from out in-place (out is const)
      const dropIfMatches = (forbiddenList) => {
        if (!Array.isArray(forbiddenList) || !forbiddenList.length) return;
        for (let i = out.length - 1; i >= 0; i--) {
          const tag = String(out[i] || "");
          if (forbiddenList.some(f => tag.includes(f))) {
            out.splice(i, 1);
          }
        }
      };


      // =========================
      // 12) SFW safeguard (no "conservative_dress")
      // =========================
      if (rating === "general" && s01 < 0.10) push("fully_clothed");
  
      return out;
    }

  // ===== ELDRITCH DEPTH ENGINE (80–99 progressive, 100 overdrive with bleed) =====

// Helper: sample n unique items from array
const sampleMany = (arr, n) => {
  const a = (arr || []).slice();
  const out = [];
  for (let i = 0; i < n && a.length; i++) {
    const j = Math.floor(Math.random() * a.length);
    out.push(a.splice(j, 1)[0]);
  }
  return out;
};

// Adaptive domain weights based on theme & tech
const getEldritchDomainWeights = (themeId, tech) => {
  const t = String(themeId || '').toUpperCase();

  let weights = [
    { id: 'cosmic',    weight: 2 },
    { id: 'void',      weight: 2 },
    { id: 'flesh',     weight: 2 },
    { id: 'runic',     weight: 2 },
    { id: 'biomech',   weight: 2 },
    { id: 'insectoid', weight: 2 },
    { id: 'crystal',   weight: 2 },
    // Ajouts suggérés pour plus de variété
    { id: 'eldritch',  weight: 1.5 },
    { id: 'abyssal',   weight: 1.5 },
    { id: 'decay',     weight: 1.5 },
    { id: 'parasite',  weight: 1 },
    { id: 'fractal',   weight: 1 }
  ];

  const boost = (id, amt) => {
    const it = weights.find(x => x.id === id);
    if (it) it.weight += amt;
  };

  if (t.includes('CYBER') || t.includes('FUTURISTIC') || t.includes('SCI_FI')) {
    boost('biomech', 5);
    boost('cosmic', 4);
    boost('fractal', 3);
    boost('void', 2);
  } else if (t.includes('DARK') || t.includes('GOTHIC')) {
    boost('flesh', 5);
    boost('runic', 4);
    boost('void', 3);
    boost('eldritch', 3);
    boost('decay', 2);
  } else if (t.includes('FANTASY') || t.includes('MYTH') || t.includes('MEDIEVAL')) {
    boost('runic', 5);
    boost('flesh', 4);
    boost('eldritch', 3);
    boost('insectoid', 2);
  } else if (t.includes('BIO_PRIMITIVE') || t.includes('CATACLYSM')) {
    boost('decay', 5);
    boost('parasite', 4);
    boost('flesh', 3);
    boost('abyssal', 2);
  } else if (t.includes('MODERN') || t.includes('URBAN') || t.includes('SLICE')) {
    boost('void', 4);
    boost('uncanny', 3);
    boost('decay', 2);
  }

  // Tech tilt
  if (tech >= 70) {
    boost('biomech', 3);
    boost('fractal', 2);
    boost('cosmic', 1);
  }
  if (tech <= 35) {
    boost('runic', 2);
    boost('flesh', 2);
    boost('decay', 1);
  }

  return weights;
};

// Profile roll (beauty / uncanny / hard)
const rollEldritchProfile = () => {
  const r = Math.random();
  if (r < 0.40) return 'beauty';     // un peu plus fréquent pour éviter trop de chaos
  if (r < 0.70) return 'uncanny';
  return 'hard';
};

// Main function
const buildEldritchCorruption = (themeId, monsterPct, suggestivePct, rating, scheme, outfitTags, bodyDetails, faceDetails, bgTags) => {
  const db = state.data.eldritch;
  if (!db) return { global: [], body: [], face: [], bg: [], replaceOutfit: null, meta: null };

  const tech = inferTechTier(themeId);
  const mPct = (monsterPct || 0);
  const s01 = clamp01((suggestivePct || 0) / 100);

  const res = { global: [], body: [], face: [], bg: [], replaceOutfit: null, meta: {} };

  // ────────────────────────────────────────────────
  // 80–99 : Progressive corruption (subtile, contrôlée)
  // ────────────────────────────────────────────────
  if (mPct >= 80 && mPct < 100) {
    const m01 = clamp01(mPct / 100);
    const prog = (m01 - 0.8) / 0.19; // 0..1

    const structuralChance = 0.20 + 0.45 * prog;  // réduit un peu pour moins de chaos
    const chromaChance    = 0.25 + 0.40 * prog;
    const syncChance      = 0.20 + 0.30 * prog;

    if (Math.random() < structuralChance) res.global.push(pick(db.progressive.structural) || 'corrupted_fabric');
    if (Math.random() < chromaChance)    res.global.push(pick(db.progressive.chroma)    || 'unnatural_glow');

    if (scheme?.accent && Math.random() < syncChance) {
      res.body.push(pick(db.progressive.morph_sync) || 'glowing_tattoos');
      res.global.push('accent_glow');
    }

    // Réalité qui tremble seulement très haut
    if (prog > 0.70 && Math.random() < 0.40) {
      res.global.push(pick(db.progressive.reality) || 'subtle_reality_bend');
    }

    res.meta.mode = 'progressive';
    return res;
  }

  // ────────────────────────────────────────────────
  // 100% : Overdrive complet (domaine + profile + bleed)
  // ────────────────────────────────────────────────
  if (mPct === 100) {
    let profile = rollEldritchProfile();

    // Si rating soft → forcer beauty et adoucir
    if (rating === 'general' || rating === 'sensitive' || s01 < 0.4) {
      profile = 'beauty';
      res.meta.profile_forced = true;
    }

    const BLEED = 0.15;

    const weights = getEldritchDomainWeights(themeId, tech);
    let domain = pickWeighted(weights) || 'cosmic';

    let secondary = null;
    if (Math.random() < BLEED) {
      const pool = weights.map(w => w.id).filter(id => id !== domain);
      secondary = pool[Math.floor(Math.random() * pool.length)] || null;
    }

    res.meta.mode     = 'overdrive';
    res.meta.domain   = domain;
    res.meta.secondary = secondary;
    res.meta.profile  = profile;

    const dom = db.domains?.[domain] || {};
    const sec = secondary ? (db.domains?.[secondary] || {}) : null;

    // Toujours : base reality break (mais soft)
    res.global.push('eldritch_presence', 'reality_bleed');

    // Limites strictes par profile
    const maxPicks = {
      beauty:   { structural: 2, chroma: 2, morph: 2, bg: 2 },
      uncanny:  { structural: 3, chroma: 3, morph: 3, bg: 2 },
      hard:     { structural: 4, chroma: 4, morph: 5, bg: 3 }
    }[profile];

    const addPack = (pack, target = 'global', maxOverride = null) => {
      const arr = pack || [];
      if (!arr.length) return;
      const max = maxOverride ?? maxPicks[target === 'global' ? 'structural' : target === 'body' ? 'morph' : 'bg'];
      const n = Math.min(1 + Math.floor(Math.random() * max), max);
      const picks = sampleMany(arr, n);
      res[target].push(...picks);
    };

    // Domain principal
    addPack(dom.structural, 'global');
    addPack(dom.chroma,    'global');
    addPack(dom.morph,     'body');
    addPack(dom.bg,        'bg');

    // Secondary bleed (très limité)
    if (sec) {
      addPack(sec.chroma, 'global', 1);
      addPack(sec.morph,  'body',   1);
      if (Math.random() < 0.40) addPack(sec.bg, 'bg', 1);
      res.global.push('eldritch_bleed');
    }

    // Stabilisateurs selon profile
    if (profile === 'beauty') {
      res.global.push('beautifully_corrupted', 'ethereal_horror', 'coherent_eldritch_form', 'detailed_horror_anatomy');
    } else if (profile === 'uncanny') {
      res.global.push('uncanny_valley', 'subtle_wrongness', 'almost_human', 'coherent_eldritch_form');
    } else { // hard
      res.global.push('cosmic_horror', 'body_horror', 'grotesque', 'true_abomination');
      // Limite stricte des disrupteurs hard
      const hardDisruptors = ['reality_distortion', 'non_euclidean_anatomy', 'anatomical_impossibility', 'warped_perspective', 'impossible_geometry'];
      res.global = res.global.filter((tag, idx, self) =>
        !hardDisruptors.includes(tag) || self.filter(t => hardDisruptors.includes(t)).length <= 2
      );
    }

    // Overrides thématiques
    if (Math.random() < 0.70) res.global.push('clothing_merging_with_flesh');
    if (tech > 60 && Math.random() < 0.50) res.global.push('biomechanical_clothing');
    if (tech <= 60 && Math.random() < 0.50) res.global.push('organic_armor');

    if (scheme?.accent && Math.random() < 0.65) res.global.push('accent_glow');

    // Palette limitée pour cohérence
    if (Math.random() < 0.55) res.global.push('limited_palette');

    return res;
  }

  return res;
};


  // ===== ÉTAT GLOBAL =====
  const state = {
    activeModuleId: 'monstergirl',
    registry: null,
    moduleMeta: null,
    data: {
      archetypes: [],
      facial_features: {},
      body_parts: {},
      hair: { hair_styles: [], hair_colors: [] },
      eye_colors: { eye_colors: [] },
      skins: { skin_textures: [], skin_colors: [], skin_markings: [] },
      morphology: { body_types: [], chest_sizes: [], proportions: [] },
      style: { pose_camera: [], expressions: [] },
      themes: { themes: [] },
      personality: null,
      pose: null,
      cinematography: null,
      actions:null,
      backgroundV2: null,
      clothing_system_v2: null,
      outfit_colors: null,
      eldritch: null},
    // Character lock
    lockedCharacter: null,
    isCharacterLocked: false,
    clothesThemeMode: 'biased',
    embedEnabled: true,
    embedInput: '',
    savedEmbeds: [],
    lastTags: {},
    history: [],
    maxHistory: 10
  };

  // ===== RÉFÉRENCES DOM =====
  const el = {};


  // ===== MAIN MENU (WIP) MODAL =====
  const showMainMenuWip = () => {
    if (!el.wipModal) return;
    el.wipModal.hidden = false;
  };

  const hideMainMenuWip = () => {
    if (!el.wipModal) return;
    el.wipModal.hidden = true;
  };

  const initElements = () => {
    el.tabGen = $('#tabGenTop');
    el.tabHist = $('#tabHistTop');
    el.viewGen = $('#viewGen');
    el.viewHist = $('#viewHist');

    el.monsterSlider = $('#monsterSlider');
    el.nsfwSlider = $('#nsfwSlider');
    el.monsterVal = $('#monsterVal');
    el.nsfwVal = $('#nsfwVal');
    el.monsterMode = $('#monsterMode');
    el.nsfwMode = $('#nsfwMode');
    el.monsterFill = $('#monsterShell .rangeFill');
    el.nsfwFill = $('#nsfwShell .rangeFill');

    el.themes = $('#themes');
    el.clothesThemeMode = $('#clothesThemeMode');
    el.clothesThemeTooltip = $('#clothesThemeTooltip');
    el.output = $('#output');
    el.generateBtn = $('#generateBtn');
    el.copyBtn = $('#copyBtn');
    el.meta = $('#meta');
    el.lockBtn = $('#lockBtn');

    el.historyList = $('#historyList');
    el.historyHint = $('#historyHint');

    el.embedEnabled  = $('#embedEnabled');
    el.embedInput    = $('#embedInput');
    el.outputDisplay = $('#outputDisplay');
    el.moduleBtn = $('#moduleBtn');
    el.activeModuleLabel = $('#activeModuleLabel');
    el.moduleWrap = $('#moduleWrap');
    
    el.copyBtn2 = $('#copyBtn2');
    
    // Menu global
    el.globalModuleMenu = $('#globalModuleMenu');

    // Back to main menu (WIP)
    el.backToMainBtn = $('#backToMainBtn');
    el.wipModal = $('#mainMenuWipModal');
    el.wipCloseBtn = $('#wipCloseBtn');
  };


// ===== CLOTHES THEME MODE (3-state) =====
// state.clothesThemeMode: "unlocked" | "biased" | "locked"
const setClothesThemeMode = (mode) => {
  const allowed = new Set(["unlocked", "biased", "locked"]);
  const next = allowed.has(mode) ? mode : "biased";
  state.clothesThemeMode = next;

  if (el.clothesThemeMode) {
    el.clothesThemeMode.dataset.mode = next;
    // Optional: update aria-label so it's readable
    el.clothesThemeMode.setAttribute("aria-label", `Clothes theme mode: ${next}`);
  }

  try { localStorage.setItem("acid_clothesThemeMode", next); } catch (e) {}
};

const initClothesThemeMode = () => {
  // Load persisted value
  try {
    const saved = localStorage.getItem("acid_clothesThemeMode");
    if (saved) state.clothesThemeMode = saved;
  } catch (e) {}

  if (!el.clothesThemeMode) return;

  // Click = cycle
  el.clothesThemeMode.addEventListener("click", () => {
    const cur = state.clothesThemeMode || "biased";
    const next = cur === "unlocked" ? "biased" : (cur === "biased" ? "locked" : "unlocked");
    setClothesThemeMode(next);
  });

  // Keyboard accessibility
  el.clothesThemeMode.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      el.clothesThemeMode.click();
    }
  });

  // Tooltip on hover (after 1s), no extra "i" button
  let ttTimer = null;

  const openTT = () => {
    if (!el.clothesThemeTooltip) return;
    const cur = state.clothesThemeMode || "biased";

    const lines = [
      "<b>CLOTHES THEME MODE</b>",
      "",
      "🔓 <b>UNLOCKED</b> : freestyle (pas de filtre).",
      "🜂 <b>BIASED</b> : préfère le thème (filtre léger).",
      "🔒 <b>LOCKED</b> : strict thème (filtre fort).",
      "",
      `Mode actuel : <b>${cur.toUpperCase()}</b>`
    ];

    el.clothesThemeTooltip.innerHTML = lines.join("<br>");
    el.clothesThemeTooltip.classList.add("show");
  };

  const closeTT = () => {
    if (!el.clothesThemeTooltip) return;
    if (ttTimer) { clearTimeout(ttTimer); ttTimer = null; }
    el.clothesThemeTooltip.classList.remove("show");
  };

  const hookHover = (target) => {
    target.addEventListener("mouseenter", () => {
      if (ttTimer) clearTimeout(ttTimer);
      ttTimer = setTimeout(openTT, 1000);
    });
    target.addEventListener("mouseleave", closeTT);
    target.addEventListener("click", closeTT);
    target.addEventListener("blur", closeTT);
  };

  hookHover(el.clothesThemeMode);

  // Set initial state
  setClothesThemeMode(state.clothesThemeMode || "biased");
};

  // ===== INITIALISATION DES STYLES DE VUE =====
  const initViewStyles = () => {
    if (el.viewGen) {
      el.viewGen.style.display = 'flex';
      el.viewGen.style.flex = '1';
      el.viewGen.style.minHeight = '0';
      el.viewGen.style.height = '100%';
    }
    
    if (el.viewHist) {
      el.viewHist.style.display = 'none';
      el.viewHist.style.flex = '1';
      el.viewHist.style.minHeight = '0';
      el.viewHist.style.flexDirection = 'column';
      el.viewHist.style.height = '100%';
    }
  };

  // ===== COHERENCE RULESETS (FACE) =====
const INSECT_JAWS = new Set([
  "mandibles",
  "insect_mandibles",
  "chelicerae"
]);

const ELDRITCH_FOREHEADS = new Set([
  "third_eye_forehead",
  "multiple_eyes_forehead",
  "cosmic_void_forehead",
  "transparent_forehead"
]);

// Tout ce qui est "trop humain" côté brow/forehead
const HUMAN_FOREHEADS = new Set([
  "human_forehead",
  "smooth_forehead",
  "wide_forehead",
  "narrow_forehead",
  "high_forehead"
]);

const pickByThresholdFiltered = (arr, threshold, excludeTexts = null, key = 'threshold') => {
  if (!arr || arr.length === 0) return null;

  const exclude = excludeTexts instanceof Set ? excludeTexts : new Set(excludeTexts || []);
  const eligible = arr.filter(item => {
    const t = safeText(item);
    const th = (item?.[key] ?? item?.threshold ?? 0);
    return th <= threshold && !exclude.has(t);
  });

  if (eligible.length === 0) {
    // fallback: pick among the minimum-threshold group (but still respecting exclude)
    const minThreshold = Math.min(...arr.map(item => (item?.[key] ?? item?.threshold ?? 0)));
    const mins = arr.filter(item => (item?.[key] ?? item?.threshold ?? 0) === minThreshold)
                    .filter(item => !exclude.has(safeText(item)));
    return mins.length ? pick(mins) : null;
  }

  // Weighted pick without expanding an array
  let total = 0;
  for (const it of eligible) {
    const w = Number(it?.weight ?? 1);
    if (Number.isFinite(w) && w > 0) total += w;
  }
  if (total <= 0) return pick(eligible);

  let r = Math.random() * total;
  for (const it of eligible) {
    const w = Number(it?.weight ?? 1);
    if (!Number.isFinite(w) || w <= 0) continue;
    r -= w;
    if (r <= 0) return it;
  }
  return eligible[eligible.length - 1] || null;
};

const rerollThreshold = (arr, threshold, excludeSet, attempts = 3) => {
  let picked = null;
  for (let i = 0; i < attempts; i++) {
    picked = pickByThresholdFiltered(arr, threshold, excludeSet);
    if (picked) return picked;
  }
  return picked; // peut être null si pool vide
};

// ===== MATERIAL PICK HELPERS =====
const tagsToText = (arr) => (arr || []).filter(Boolean).join(' ').toLowerCase();

const inferRequiredMaterials = (tagsText) => {
  const req = new Set();
  const has = (needle) => tagsText.includes(needle);

  // FOX => fur
  if (has('fox')) req.add('fur');

  // WINGS logic (nuancé)
  if (has('wings')) {
    // Avian/angel => feathers
    if (has('feather') || has('avian') || has('bird') || has('angel')) req.add('feathers');

    // Dragon => scales
    if (has('dragon') || has('draconic')) req.add('scales');

    // Bat/insect wings: on ne force rien (pas de "feathers" absurdes)
  }

  // Direct cues
  if (has('scales') || has('scaled')) req.add('scales');
  if (has('feathers') || has('plumage')) req.add('feathers');
  if (has('fur') || has('furry')) req.add('fur');

  return req;
};

// ===== POV / FACE CLEANUP HELPERS =====
const POV_FACE_FOCUS_TAGS = new Set([
  "sharp_focus_on_face",
  "sharp_focus_on_eyes",
  "focus_on_face",
  "focus_on_eyes",
]);

const isBackViewPOV = (tags = []) => {
  const t = (tags || []).filter(Boolean).map(x => String(x).trim());
  // Selon ta DB cinematography: shot_type peut contenir "from_behind" et "over_the_shoulder"【turn3:10†cinematography.json†L48-L58】
  // On ne "casse" le visage que si c'est réellement une vue de derrière.
  return t.includes("from_behind");
};

const cleanupFaceForBackView = (faceDetails, poseLikeTags) => {
  // 1) supprimer les détails visage
  if (Array.isArray(faceDetails)) faceDetails.length = 0;

  // 2) enlever les tags de focus visage si présents (sinon contradiction : from_behind + focus_on_face)
  if (Array.isArray(poseLikeTags)) {
    for (let i = poseLikeTags.length - 1; i >= 0; i--) {
      const tag = String(poseLikeTags[i] || "").trim();
      if (POV_FACE_FOCUS_TAGS.has(tag)) poseLikeTags.splice(i, 1);
    }
  }
};

// ===== POV / FACE VISIBILITY (HARD / SOFT) =====
const POV_FACE_VISIBILITY = {
  HIDE: new Set(["from_behind"]),               // HARD: face invisible
  PARTIAL: new Set(["over_the_shoulder", "profile_view"]), // SOFT: face partiellement visible
  FULL: new Set(["three_quarter_angle", "front_view", "close_up", "extreme_close_up"])
};

// Retourne: "hide" | "partial" | "full"
const getFaceVisibilityFromPOV = (tags = []) => {
  const t = (tags || []).filter(Boolean).map(x => String(x).trim());

  // Priorité: HIDE > PARTIAL > FULL
  for (const k of t) if (POV_FACE_VISIBILITY.HIDE.has(k)) return "hide";
  for (const k of t) if (POV_FACE_VISIBILITY.PARTIAL.has(k)) return "partial";
  for (const k of t) if (POV_FACE_VISIBILITY.FULL.has(k)) return "full";

  // fallback: si rien n’est reconnu, on n’applique pas de filtre
  return "full";
};

// SOFT filter: conserve uniquement ce qui a du sens si le visage est partiellement visible
// -> On garde: couleurs des yeux + expressions
// -> On retire: jaw types / brow/forehead types / snout/muzzle (trop “structurel”)
const filterFaceDetailsForPartialPOV = (faceDetails) => {
  if (!Array.isArray(faceDetails) || !faceDetails.length) return;

  const keep = [];
  for (const raw of faceDetails) {
    const tag = String(raw || "").trim();

    // Keep eye colors
    if (tag.includes("_eyes") || tag.includes("eye_color")) { keep.push(raw); continue; }

    // Keep expressions if you ever store them in faceDetails (souvent c’est dans poseAndMood, mais au cas où)
    if (tag.includes("expression") || tag.includes("smile") || tag.includes("frown") || tag.includes("wink")) {
      keep.push(raw);
      continue;
    }

    // Drop structural face anatomy (jaw/brow/forehead/snout/muzzle/nose etc.)
    // NB: tes tags faceDetails actuels contiennent typiquement (square_jaw:...), (feathered_brow:...), (reptilian_muzzle:...)
    // donc ce filtre protège la cohérence.
  }

  faceDetails.length = 0;
  keep.forEach(x => faceDetails.push(x));
};

// BONUS: si close_up/extreme_close_up => on s’assure que les tags de focus visage ne sont pas supprimés par erreur
const ensureFaceFocusForCloseups = (poseLikeTags = []) => {
  const t = (poseLikeTags || []).filter(Boolean).map(x => String(x).trim());
  if (!t.includes("close_up") && !t.includes("extreme_close_up")) return;

  // Ajoute un focus léger si absent
  if (!t.includes("sharp_focus_on_face")) poseLikeTags.push("sharp_focus_on_face");
};

  // ===== ONGLETS =====
  const setTab = (tab) => {
    const isGen = tab === 'gen';
    
    if (el.viewGen) {
      el.viewGen.classList.toggle('active', isGen);
      el.viewGen.style.display = isGen ? 'flex' : 'none';
    }
    
    if (el.viewHist) {
      el.viewHist.classList.toggle('active', !isGen);
      el.viewHist.style.display = !isGen ? 'flex' : 'none';
    }
    
    if (el.tabGen) {
      el.tabGen.classList.toggle('active', isGen);
    }
    
    if (el.tabHist) {
      el.tabHist.classList.toggle('active', !isGen);
    }
    
    if (!isGen) {
      renderHistory();
    }
  };

  const bindTabs = () => {
    el.tabGen?.addEventListener('click', () => setTab('gen'));
    el.tabHist?.addEventListener('click', () => setTab('hist'));
  };

  // ===== SLIDERS =====
  const updateSliders = () => {
    const m = parseInt(el.monsterSlider?.value ?? '50', 10);
    const s = parseInt(el.nsfwSlider?.value ?? '30', 10);

    if (el.monsterVal) el.monsterVal.textContent = `${m}%`;
    if (el.nsfwVal) el.nsfwVal.textContent = `${s}%`;

    if (el.monsterMode) {
      if (m < 20) el.monsterMode.textContent = 'HUMANOID';
      else if (m < 40) el.monsterMode.textContent = 'KEMONOMIMI';
      else if (m < 60) el.monsterMode.textContent = 'HYBRID';
      else if (m < 80) el.monsterMode.textContent = 'MONSTER';
      else el.monsterMode.textContent = 'ELDRITCH';
    }

    if (el.nsfwMode) {
      if (s < 15) el.nsfwMode.textContent = 'GENERAL (SFW)';
      else if (s < 30) el.nsfwMode.textContent = 'SENSITIVE';
      else if (s < 50) el.nsfwMode.textContent = 'QUESTIONABLE';
      else if (s < 75) el.nsfwMode.textContent = 'ECCHI';
      else el.nsfwMode.textContent = 'EXPLICIT 18+';
    }

    if (el.monsterFill) el.monsterFill.style.width = `${m}%`;
    if (el.nsfwFill) el.nsfwFill.style.width = `${s}%`;
    if (el.meta) el.meta.textContent = `MONSTER ${m}% | SUGGESTIVE ${s}%`;
  };

  const bindSliders = () => {
    el.monsterSlider?.addEventListener('input', updateSliders);
    el.monsterSlider?.addEventListener('input', updateGenerateGlow);
    el.nsfwSlider?.addEventListener('input', updateSliders);
    el.nsfwSlider?.addEventListener('input', updateGenerateGlow);  
  };

  // ===== THÈMES =====
  const getEnabledThemes = () => {
    // In precise graft mode, read from pgThemes; otherwise from main themes
    const isPrecise = document.getElementById('app')?.dataset.mode === 'precise';
    const container = isPrecise
      ? (document.getElementById('pgThemes') || el.themes)
      : el.themes;
    const checks = $$('input[type="checkbox"][data-theme]', container);
    return checks.filter(c => c.checked).map(c => c.value);
  };

  const renderThemes = (themesArr) => {
    const containers = [el.themes, document.getElementById('pgThemes')].filter(Boolean);
    if (!containers.length) return;

    const buildItem = (t) => {
      const id = t.id || t.key || t.value;
      const label = t.name || t.id || 'Unknown';
      if (!id) return null;
      const item = document.createElement('label');
      item.className = 'themeItem';
      item.innerHTML = `
        <input type="checkbox" data-theme value="${id}" checked>
        <span>${label.replace(/_/g, ' ')}</span>
      `;
      return item;
    };

    containers.forEach(container => {
      container.innerHTML = '';
      (themesArr || []).forEach(t => {
        const item = buildItem(t);
        if (item) container.appendChild(item);
      });
    });
  };

  // ===== HISTORIQUE =====
  const pushHistory = (text) => {
    if (!text) return;
    state.history.unshift({
      ts: Date.now(),
      text,
      module: state.activeModuleId,
      preview: text.split('\n')[0].slice(0, 50) + '...'
    });
    state.history = state.history.slice(0, state.maxHistory);
    renderHistory();
  };

  const renderHistory = () => {
    if (!el.historyList) return;
    el.historyList.innerHTML = '';

    if (!state.history.length) {
      if (el.historyHint) el.historyHint.textContent = 'NO HISTORY YET';
      return;
    }

    if (el.historyHint) el.historyHint.textContent = 'CLICK TO LOAD';

    state.history.forEach((h) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'historyItem';
      
      const time = new Date(h.ts).toLocaleTimeString('fr-FR', {
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      });
      
      btn.textContent = `${time} — ${h.module} — ${h.preview}`;
      btn.title = h.text;
      
      btn.addEventListener('click', () => {
        renderPromptOutput(h.text);
        setTab('gen');
      });
      
      el.historyList.appendChild(btn);
    });
  };

  // ===== MODULE DROPDOWN (version globale) =====
  const closeModuleMenu = () => {
    if (!el.globalModuleMenu) return;
    el.globalModuleMenu.hidden = true;
    el.moduleBtn?.setAttribute('aria-expanded', 'false');
  };

  const openModuleMenu = () => {
    if (!el.globalModuleMenu || !el.moduleBtn) return;
    
    // Calculer la position du bouton
    const btnRect = el.moduleBtn.getBoundingClientRect();
    
    // Positionner le menu
    el.globalModuleMenu.style.top = (btnRect.bottom + 5) + 'px';
    el.globalModuleMenu.style.right = (window.innerWidth - btnRect.right) + 'px';
    
    el.globalModuleMenu.hidden = false;
    el.moduleBtn.setAttribute('aria-expanded', 'true');
  };

  const toggleModuleMenu = () => {
    if (!el.globalModuleMenu) return;
    if (el.globalModuleMenu.hidden) {
      openModuleMenu();
    } else {
      closeModuleMenu();
    }
  };

  const renderModuleMenu = (modules) => {
  if (!el.globalModuleMenu) return;

  el.globalModuleMenu.innerHTML = '';

  (modules || []).forEach((m) => {
    const id = m.id || m.slug || m.key;
    const label = m.name || m.label || id;
    const entry = m.entry || '';
    if (!id) return;

    const item = document.createElement('button');
    item.type = 'button';
    item.className = `moduleItem${id === state.activeModuleId ? ' active' : ''}`;
    item.textContent = label;

    item.addEventListener('click', () => {
      closeModuleMenu();

      if (id === state.activeModuleId) return;

      if (entry) {
  const modulesRootUrl = new URL('../', document.baseURI);
  const resolvedUrl = new URL(entry, modulesRootUrl).href;
  window.location.href = resolvedUrl;
  return;
}

      console.warn(`No entry defined for module "${id}" in registry.json`);
    });

    el.globalModuleMenu.appendChild(item);
  });
};

  const bindModuleDropdown = () => {
    el.moduleBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      toggleModuleMenu();
    });

    document.addEventListener('click', (e) => {
      if (!el.globalModuleMenu) return;
      if (el.globalModuleMenu.hidden) return;
      
      // Si on clique en dehors du menu et du bouton, on ferme
      if (!el.globalModuleMenu.contains(e.target) && !el.moduleBtn?.contains(e.target)) {
        closeModuleMenu();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        hideMainMenuWip();
        closeModuleMenu();
      }
    });

    // Recalculer la position si la fenêtre est redimensionnée
    window.addEventListener('resize', () => {
      if (!el.globalModuleMenu?.hidden && el.moduleBtn) {
        const btnRect = el.moduleBtn.getBoundingClientRect();
        el.globalModuleMenu.style.top = (btnRect.bottom + 5) + 'px';
        el.globalModuleMenu.style.right = (window.innerWidth - btnRect.right) + 'px';
      }
    });
  };

  // ===== CHARGEMENT DES DONNÉES =====
  const loadRegistry = async () => {
    try {
      const reg = await loadJSON('../registry.json');
      return reg?.modules || [reg].filter(Boolean);
    } catch {
      return [{ id: 'monstergirl', name: 'Monster Girl' }];
    }
  };

  const loadModuleMeta = async (moduleId) => {
    try {
      return await loadJSON(`../${moduleId}/data/database/module.json`);
    } catch {
      return { id: moduleId, name: moduleId };
    }
  };

  const loadModuleData = async (moduleId) => {
    const base = `../${moduleId}/data/database`;
    
    const facial_features = await loadJSON(`${base}/facial_features.json`) || {};
    const body_parts = await loadJSON(`${base}/body_parts.json`) || {};
    const hair = await loadJSON(`${base}/hair.json`) || { hair_styles: [], hair_colors: [] };
    const eye_colors = await loadJSON(`${base}/eye_colors.json`) || { eye_colors: [] };
    const skins = await loadJSON(`${base}/skins.json`) || { skin_textures: [], skin_colors: [], skin_markings: [] };
    const morphology = await loadJSON(`${base}/morphology.json`) || { body_types: [], chest_sizes: [], proportions: [] };
    const style = await loadJSON(`${base}/style.json`) || { pose_camera: [], expressions: [] };
    const themes = await loadJSON(`${base}/themes.json`) || { themes: [] };
    const pose = await loadJSON(`${base}/pose.json`);
      if (!pose) console.warn('⚠️ pose.json not found — fallback to style.pose_camera');
    const posesGraft = await loadJSON(`${base}/poses_graft.json`);
      if (!posesGraft) console.warn('⚠️ poses_graft.json not found — wizard pose families disabled');
    const actions = await loadJSON(`${base}/actions.json`);
      if (!actions) console.warn('⚠️ actions.json not found — actions disabled');
    const cinematography = await loadJSON(`${base}/cinematography.json`);
      if (!cinematography) console.warn('⚠️ cinematography.json not found');
    const outfit_colors = await loadJSON(`${base}/outfit_colors.json`);
      if (!outfit_colors) console.warn('⚠️ outfit_colors.json not found — outfit colorization disabled');
    const clothing_system_v2 = await loadJSON(`${base}/clothing_system_v2.json`);
      if (!clothing_system_v2) console.warn('⚠️ clothing_system_v2.json not found — using theme outfit fallback');
    const eldritch = await loadJSON(`${base}/eldritch.json`);
    const wizardData = await loadJSON(`${base}/wizard_data.json`) || {};
      if (!eldritch) console.warn('⚠️ eldritch.json not found — eldritch engine disabled');
    const personality = await loadJSON(`${base}/personality.json`);
      if (!personality) console.warn('⚠️ personality.json not found — personality layer disabled');
    const backgroundV2 = await loadJSON(`${base}/background_v2.json`);
      if (!backgroundV2) console.warn('⚠️ background_v2.json not found — using legacy 3-tag background');

    state.data.facial_features = facial_features;
    state.data.body_parts = body_parts;
    state.data.hair = hair;
    state.data.eye_colors = eye_colors;
    state.data.skins = skins;
    state.data.morphology = morphology;
    state.data.style = style;
    state.data.themes = themes;
    if (pose) state.data.pose = pose;
    if (posesGraft) state.data.posesGraft = posesGraft;
    if (cinematography) state.data.cinematography = cinematography;
    if (actions) state.data.actions = actions;
    if (clothing_system_v2) state.data.clothing_system_v2 = clothing_system_v2;
    if (outfit_colors) state.data.outfit_colors = outfit_colors;
    if (eldritch) state.data.eldritch = eldritch;
    state.data.wizard = wizardData;  // zone-organized body part data
    if (personality) state.data.personality = personality;
    if (backgroundV2) state.data.backgroundV2 = backgroundV2;
  };

  const setActiveModule = async (moduleId) => {
    state.activeModuleId = moduleId;
    state.moduleMeta = await loadModuleMeta(moduleId);

    if (el.activeModuleLabel) {
      el.activeModuleLabel.textContent = (state.moduleMeta?.name || moduleId).toUpperCase();
    }

    await loadModuleData(moduleId);
    renderThemes(state.data.themes?.themes || []);
    if (state.registry) renderModuleMenu(state.registry);
  };

  // ===== FILTRE NSFW =====
  const filterByNSFWThreshold = (arr, threshold) => {
    if (!arr || arr.length === 0) return null;
    const eligible = arr.filter(item => ((typeof item === 'object' ? (item.nsfwThreshold || 0) : 0) <= threshold));
    return eligible.length ? pick(eligible) : pick(arr);
  };

  // ===== POSE INTERNAL TAGS (ontology / routing) =====
const isInternalPoseTag = (t) =>
  typeof t === 'string' && (
    t.startsWith('verb:') ||
    t.startsWith('surface:') ||
    t.startsWith('body:') ||
    t.startsWith('hands:') ||
    t.startsWith('setting:') ||
    t.startsWith('family:')   // internal routing for actions coherence
  );

// Push only visible tags to the final prompt (skip internal ontology tags)
const pushVisibleTags = (dstArr, tagsArr) => {
  (tagsArr || []).forEach(t => {
    if (!t) return;
    if (isInternalPoseTag(t)) return;
    dstArr.push(t);
  });
};

// ===== POSE FAMILY (fallback) =====
// Déduit une "family" (standing/sitting/kneeling/lying/...) depuis un tag texte.
// Sert uniquement quand on n'a PAS pose.json (fallback style.pose_camera).
const inferPoseFamilyFromTag = (tag) => {
  const t = String(tag || '').trim().toLowerCase();
  if (!t) return '';

  // Ordre important: certains tags contiennent "standing" mais sont assis etc.
  const rules = [
    { fam: 'lying',    re: /\b(lying|laying|on_stomach|on_back|on_side|prone|supine)\b/ },
    { fam: 'kneeling', re: /\b(kneeling|upright_kneeling|sitting_on_heels|seiza)\b/ },
    { fam: 'sitting',  re: /\b(sitting|sit|sitting_sideways|crossing_legs|on_chair|on_bench|on_sofa)\b/ },
    { fam: 'standing', re: /\b(standing|stand|weight_on_one_leg|military_stance)\b/ },
    { fam: 'crouching',re: /\b(crouching|squatting)\b/ },
    { fam: 'walking',  re: /\b(walking|walk|strolling)\b/ },
    { fam: 'running',  re: /\b(running|run|sprinting)\b/ },
    { fam: 'jumping',  re: /\b(jumping|jump|leaping)\b/ },
    { fam: 'dancing',  re: /\b(dancing|dance)\b/ },
  ];

  for (const r of rules) {
    if (r.re.test(t)) return r.fam;
  }

  // fallback léger si tag commence par un pattern commun
  if (t.startsWith('sitting_') || t.startsWith('sit_')) return 'sitting';
  if (t.startsWith('kneeling_') || t.startsWith('kneel_')) return 'kneeling';
  if (t.startsWith('lying_') || t.startsWith('laying_')) return 'lying';
  if (t.startsWith('standing_') || t.startsWith('stand_')) return 'standing';

  return '';
};

// ===== POSE (V1) : base + modifiers =====
const pickKeyWeighted = (keys, weightsObj) => {
  if (!keys || !keys.length) return null;
  const weighted = keys.map(k => ({ key: k, weight: Number(weightsObj?.[k] ?? 1) }));
  const picked = pickByWeight(weighted);
  return (picked?.key || keys[0] || null);
};

const buildPoseTagsV1 = (poseDb, nsfwPct) => {
  if (!poseDb?.base || !poseDb?.modifiers) return [];

  const out = [];

  // ✅ NEW: ajoute les tags d'ontologie (pose_v2.json) depuis l'entrée pick (object)
  const pushPoseOntology = (it) => {
    if (!it || typeof it !== 'object') return;

    const keys = ['verbs', 'surfaces', 'hands', 'body', 'settingTags'];
    for (const k of keys) {
      const arr = it[k];
      if (!Array.isArray(arr)) continue;
      for (const t of arr) {
        const tt = safeText(t);
        if (tt && !out.includes(tt)) out.push(tt);
      }
    }
  };

  // 1) pick base category avec biais dynamique selon le slider
  const baseKeys = Object.keys(poseDb.base).filter(
    k => Array.isArray(poseDb.base[k]) && poseDb.base[k].length
  );

  // Récupérer les poids de base depuis le JSON
  let baseWeights = { ...(poseDb.rules?.base_pick_weights || {}) };

  // Si le slider est élevé (>70), on booste les poses suggestives
  if (nsfwPct > 70) {
    baseWeights.lying = (baseWeights.lying || 1) * 3;       // x3
    baseWeights.kneeling = (baseWeights.kneeling || 1) * 2; // x2
    baseWeights.sitting = (baseWeights.sitting || 1) * 1.5; // x1.5
  }

  const baseKey = pickKeyWeighted(baseKeys, baseWeights);
  const forbiddenByBase = new Set(poseDb.coherence?.base_forbids_tags?.[baseKey] || []);
  const baseArr = baseKey ? poseDb.base[baseKey] : [];

  const basePick = filterByNSFWThreshold(baseArr, nsfwPct);
  const baseTag = safeText(basePick);
  if (baseTag) out.push(baseTag);

  // 🔥 PRO: déterminer la famille active
const activeFamily =
  (basePick && typeof basePick === 'object' && basePick.family)
    ? basePick.family
    : baseKey; // fallback sur le bucket

    // ✅ NEW: stocke la famille pour le moteur d’actions sans polluer le prompt
out._poseFamily = activeFamily || '';

  // ✅ NEW: injecte verb/surface/hands/body/etc depuis l’entrée base pick
  pushPoseOntology(basePick);

  // 2) pick 1–2 modifiers
  const min = Number(poseDb.rules?.modifier_count_min ?? 1);
  const max = Number(poseDb.rules?.modifier_count_max ?? 2);
  const count = randInt(Math.max(0, min), Math.max(min, max));

  const modKeys = Object.keys(poseDb.modifiers).filter(
    k => Array.isArray(poseDb.modifiers[k]) && poseDb.modifiers[k].length
  );

  for (let i = 0; i < count; i++) {
    const modKey = pickKeyWeighted(modKeys, poseDb.rules?.modifier_pick_weights);
    const modArr = modKey ? poseDb.modifiers[modKey] : [];

    let modPick = filterByNSFWThreshold(modArr, nsfwPct);
    let modTag = safeText(modPick);

// 🔥 PRO: vérifier compatibilité famille
if (
  modPick &&
  typeof modPick === 'object' &&
  Array.isArray(modPick.allowedFamilies)
) {
  if (!modPick.allowedFamilies.includes(activeFamily)) {
    continue; // skip ce modifier
  }
}
    // si contradiction "dure", on retente 1 fois
    if (modTag && forbiddenByBase.has(modTag)) {
      modPick = filterByNSFWThreshold(modArr, nsfwPct);
      modTag = safeText(modPick);
    // re-check allowedFamilies après reroll
if (
  modPick &&
  typeof modPick === 'object' &&
  Array.isArray(modPick.allowedFamilies) &&
  !modPick.allowedFamilies.includes(activeFamily)
) {
  continue;
 }
}

    // on ajoute seulement si cohérent
    if (modTag && !forbiddenByBase.has(modTag) && !out.includes(modTag)) {
      out.push(modTag);

      // ✅ NEW: injecte aussi ontology depuis le modifier pick
      pushPoseOntology(modPick);
    }
  }

  return out;
};

// ===== OUTFIT COLORS (V1) : primary + optional accent + 1 central item colorized =====
const buildOutfitColorTagsV1 = (colorsDb) => {
  if (!colorsDb || !Array.isArray(colorsDb.primary) || !colorsDb.primary.length) {
    return { primary: null, accent: null, tags: [] };
  }

  const pickWeightedEntry = (arr) => {
    const list = (arr || []).filter(Boolean);
    if (!list.length) return null;
    const total = list.reduce((sum, it) => sum + Number(it.weight ?? 1), 0);
    let r = Math.random() * (total > 0 ? total : list.length);
    for (const it of list) {
      const w = Number(it.weight ?? 1);
      r -= (total > 0 ? w : 1);
      if (r <= 0) return it;
    }
    return list[list.length - 1] || null;
  };

  // Primary
  let primary = pickWeightedEntry(colorsDb.primary);

  // Bonus: éviter black en primary si possible
  if (colorsDb.rules?.avoid_black_primary_if_possible && primary?.color === "black") {
    const nonBlack = colorsDb.primary.filter(it => it?.color !== "black");
    if (nonBlack.length) primary = pickWeightedEntry(nonBlack) || primary;
  }

  // Accent (0–1)
  let accent = null;
  const accentChance = Number(colorsDb.rules?.accent_chance ?? 0.8);
  if (Array.isArray(colorsDb.accent) && colorsDb.accent.length && Math.random() < accentChance) {
    // si disallow same => on filtre
    const disallowSame = colorsDb.rules?.disallow_same_color_primary_and_accent !== false;
    const accPool = disallowSame && primary?.color
      ? colorsDb.accent.filter(a => a?.color !== primary.color)
      : colorsDb.accent;

    accent = pickWeightedEntry(accPool.length ? accPool : colorsDb.accent);
  }

  const tags = [];
  if (primary?.tag) tags.push(primary.tag);
  if (accent?.tag) tags.push(accent.tag);

  return { primary, accent, tags };
};

// Applique la colorisation à 1 vêtement "central"
// - priorité: onepiece typiques (ex: maid_dress) si trouvé
// - sinon: 1er item candidat trouvé
const applyOutfitColorizationV1 = (outfitTags, colorsDb) => {
  const base = Array.isArray(outfitTags) ? outfitTags.slice() : [];
  if (!base.length || !colorsDb) return { outfitTags: base, colorTags: [], combinedTag: null };

  const scheme = buildOutfitColorTagsV1(colorsDb);
  const colorTags = scheme.tags || [];
  const colorName =
    scheme.primary?.color ||
    (scheme.primary?.tag || "").replace("_outfit", "").replace("_outfit_accents", "");

  if (!colorName) return { outfitTags: base, colorTags, combinedTag: null };

  // Tags non "pièces"
  const NON_ITEMS = new Set([
    "layered_outfit","minimalist_outfit","streetwear","elegant_outfit","fantasy_attire","futuristic_clothing",
    "tight_clothing","oversized_clothing","asymmetrical_clothing","tactical_gear","battle_ready",
    "stylish_outfit","fashionable","casual_wear","tasteful","fully_clothed","revealing_clothes","suggestive_pose",
    "explicit_content","nude","erotic","mature"
  ]);

  const isItemCandidate = (t) => {
    if (!t) return false;
    if (NON_ITEMS.has(t)) return false;
    if (t.endsWith("_outfit") || t.endsWith("_outfit_accents")) return false;
    if (t.endsWith("_trim")) return false;
    return true;
  };

  // Priorité 1 : onepiece typiques
  const ONEPIECE_HINTS = [
    "maid_dress","dress","mini_dress","long_dress","cocktail_dress","evening_gown","sundress",
    "bodysuit","leotard","jumpsuit","catsuit","school_uniform","kimono","yukata","sailor_uniform",
    "qipao","cheongsam","robe","mage_robes"
  ];

  let target = null;
  for (const hint of ONEPIECE_HINTS) {
    const found = base.find(t => t === hint);
    if (found) { target = found; break; }
  }

  // Sinon : 1er candidat
  if (!target) target = base.find(t => isItemCandidate(t)) || null;

  if (!target) return { outfitTags: base, colorTags, combinedTag: null };

  const combinedTag = `${colorName}_${target}`;

  // Remplacer l’item central par le token colorisé
  const idx = base.indexOf(target);
  if (idx >= 0) base[idx] = combinedTag;
  else base.unshift(combinedTag);

  return { outfitTags: base, colorTags, combinedTag };
};

  // ===== CINEMATOGRAPHY (V1) : shot + angle + composition (+ extras) =====
  const buildCinematographyTagsV1 = (cineDb, nsfwPct) => {
    if (!cineDb) return [];

    const pickOne = (arr) => {
      const it = filterByNSFWThreshold(arr || [], nsfwPct);
      const t = safeText(it);
      return t || '';
    };

    // 3 tags principaux
    const tags = [
      pickOne(cineDb.shot_type),
      pickOne(cineDb.camera_angle),
      pickOne(cineDb.composition)
    ].filter(Boolean);

    // 0–2 tags bonus (au hasard)
    const optionalPools = [
      cineDb.lens_fx,
      cineDb.focus_fx,
      cineDb.color_grading,
      cineDb.lighting
    ].filter(p => Array.isArray(p) && p.length);

    const extraCount = randInt(0, 2);
    for (let i = 0; i < extraCount; i++) {
      const pool = pick(optionalPools);
      const t = pickOne(pool);
      if (t && !tags.includes(t)) tags.push(t);
    }

    return tags;
  };

 // ===== ACTIONS (V2) : fenêtre +/- autour du slider + coherence pose/bg + implicit presence downweight =====
const buildActionTagsV1 = (actionsDb, poseTags, nsfwPct, bgTags = [], cooldownList = [], poseFamily = '') => {
  if (!actionsDb) return [];

  // ✅ si on ne te passe pas poseFamily, on le déduit depuis poseTags
  if (!poseFamily) {
    poseFamily =
      (poseTags || []).find(t => typeof t === 'string' && t.startsWith('family:'))
        ?.slice('family:'.length) || '';
  }

  const rules = actionsDb.rules || {};
  const chance = Number(rules.chance ?? 0.8);
  const maxActions = Math.max(1, Number(rules.max_actions ?? 3));

  // Fenêtre autour du slider (par défaut ±20)
  const windowPct = Math.max(0, Number(rules.threshold_window_pct ?? 20));
  const minTh = Math.max(0, nsfwPct - windowPct);
  const maxTh = Math.min(100, nsfwPct + windowPct);
  const inWindow = (th) => {
    const t = Number(th ?? 0);
    return t >= minTh && t <= maxTh;
  };

  // Présence implicite (suggestion d'une autre personne sans la montrer)
  // -> un peu moins probable globalement (comme tu veux), mais pas supprimé.
  const implicitBaseMult = Number(rules.implicit_presence_weight_mult ?? 0.75);

  // Cooldown (évite répétitions)
  const cooldown = new Set((cooldownList || []).filter(Boolean));

  // Chance globale d’ajouter des actions
  if (Math.random() > chance) return [];

const poseSet = new Set((poseTags || []).filter(t => t && !isInternalPoseTag(t)));
  const bgSet   = new Set((bgTags || []).filter(Boolean));

  // Helpers coherence
  const hasAny = (set, arr) => Array.isArray(arr) && arr.some(t => set.has(t));
  const hasAll = (set, arr) => Array.isArray(arr) && arr.every(t => set.has(t));

  // Récupère "texte" d'une entrée (supporte string ou object)
  const getText = (it) => {
    if (!it) return '';
    if (typeof it === 'string') return it;
    return safeText(it.text || it.tag || it.intent || it.action || it);
  };

  // Récupère threshold/weight
  const getTh = (it) => Number((typeof it === 'object' ? it.nsfwThreshold : 0) ?? 0);
  const getW  = (it) => Number((typeof it === 'object' ? it.weight : 1) ?? 1);

  // Pool candidates : compatible avec plusieurs formats de DB
  // - actionsDb.actions (array)
  // - actionsDb.pool (array)
  // - actionsDb.contextual (map poseTag -> array)
  // - actionsDb.global (array)
  let pool = [];

  const baseArr = Array.isArray(actionsDb.actions) ? actionsDb.actions
               : Array.isArray(actionsDb.pool) ? actionsDb.pool
               : [];

  pool.push(...baseArr);

  // Contextuel par pose
  if (actionsDb.contextual && typeof actionsDb.contextual === 'object') {
    for (const [k, arr] of Object.entries(actionsDb.contextual)) {
      if (!Array.isArray(arr) || !arr.length) continue;
      if (poseSet.has(k)) pool.push(...arr);
    }
  }

  // Global fallback si présent
  if (Array.isArray(actionsDb.global)) pool.push(...actionsDb.global);

    // Nettoyage + filtres de base
  pool = pool
    .filter(Boolean)
    .filter(it => {
      const text = getText(it);
      if (!text) return false;
      if (cooldown.has(text)) return false;

      // Fenêtre de threshold
      const th = getTh(it);
      if (!inWindow(th)) return false;

      // Coherence pose/bg (supporte *Any et *All)
      const obj = (typeof it === 'object') ? it : null;

      // ✅ Pose family coherence (ex: kneeling/sitting/lying/standing)
      const famAny = obj?.poseFamilyAny ?? null;
      if (famAny) {
        const ok = Array.isArray(famAny)
          ? (poseFamily && famAny.includes(poseFamily))
          : (poseFamily && famAny === poseFamily);
        if (!ok) return false;
      }

      const poseAny = obj?.poseRequiresAny ?? obj?.requiresAny ?? null;
      const poseAll = obj?.poseRequiresAll ?? obj?.requiresAll ?? null;
      const bgAny   = obj?.bgRequiresAny ?? null;
      const bgAll   = obj?.bgRequiresAll ?? null;

      if (poseAny && !hasAny(poseSet, poseAny)) return false;
      if (poseAll && !hasAll(poseSet, poseAll)) return false;
      if (bgAny && !hasAny(bgSet, bgAny)) return false;
      if (bgAll && !hasAll(bgSet, bgAll)) return false;

      return true;
    });

  if (!pool.length) return [];

  // Weighted pick
  const effWeight = (it) => {
    const obj = (typeof it === 'object') ? it : null;
    let w = getW(it);

    // petit downweight implicite (autre personne suggérée)
    if (obj?.implicitPresence) w *= implicitBaseMult;

    // légère préférence vers le center du slider (évite bords)
    const th = getTh(it);
    const dist = Math.abs(th - nsfwPct);
    const falloff = 1 - Math.min(1, dist / Math.max(1, windowPct));
    w *= (0.65 + 0.35 * falloff);

    return Math.max(0.0001, w);
  };

  const pickWeighted = (arr) => {
    let total = 0;
    const ws = arr.map(e => {
      const w = effWeight(e);
      total += w;
      return w;
    });
    let r = Math.random() * total;
    for (let i = 0; i < arr.length; i++) {
      r -= ws[i];
      if (r <= 0) return arr[i];
    }
    return arr[arr.length - 1];
  };

  // Combien on pick selon intensité
  const intensity01 = nsfwPct / 100;
  const minPick = 1;
  const target = Math.min(maxActions, minPick + Math.floor(intensity01 * (maxActions - minPick)));

  const out = [];
  const used = new Set();

  for (let i = 0; i < target && pool.length; i++) {
    const chosen = pickWeighted(pool);
    if (!chosen) break;

    // retire pour éviter doublons
    pool = pool.filter(x => x !== chosen);

    const intent = getText(chosen);
    if (intent && !used.has(intent)) { out.push(intent); used.add(intent); }

    // variants (si présents)
const variants = (typeof chosen === 'object' && Array.isArray(chosen.variants)) ? chosen.variants : [];
if (variants.length) {
  const vEligible = variants.filter(v => {
    const thOk = inWindow(Number(v?.nsfwThreshold ?? getTh(chosen)));
    if (!thOk) return false;

    // filtre family-aware pour les variantes
    const famAny = v?.poseFamilyAny;
    if (famAny && Array.isArray(famAny) && famAny.length) {
      return !!poseFamily && famAny.includes(poseFamily);
    }
    return true;
  });

  const vPicked = vEligible.length ? vEligible[Math.floor(Math.random() * vEligible.length)] : null;

  if (vPicked) {
    const vText = getText(vPicked);
    if (vText && !used.has(vText)) { out.push(vText); used.add(vText); }

    if (Array.isArray(vPicked.adds)) {
      vPicked.adds.forEach(t => {
        const tt = safeText(t);
        if (tt && !used.has(tt)) { out.push(tt); used.add(tt); }
      });
    }
  }
}

    // adds (si présents)
    if (typeof chosen === 'object' && Array.isArray(chosen.adds)) {
      chosen.adds.forEach(t => {
        const tt = safeText(t);
        if (tt && !used.has(tt)) { out.push(tt); used.add(tt); }
      });
    }
  }

  console.log('[ACTIONS] selected:', out);
  return out.filter(Boolean);
};

// ===== Formatting helpers (strict trailing ", " mode) =====
const withComma = (s) => {
  const t = String(s || '').trim();
  if (!t) return null;
  // enlève une éventuelle virgule finale existante, puis remet ", "
  return t.replace(/,\s*$/, '') + ', ';
};

const joinWithComma = (arr) => {
  const s = (arr || []).filter(Boolean).join(', ');
  return s ? (s + ', ') : null;
};

// ===== Final formatting (after optimizePrompt) =====
const ensureCommaSpace = (s) => {
  const t = String(s || '');
  const trimmed = t.trimEnd();
  if (!trimmed) return '';
  if (trimmed.endsWith(', ')) return trimmed;
  if (trimmed.endsWith(',')) return trimmed + ' ';
  return trimmed + ', ';
};

// Applique des virgules "fin de ligne" partout,
// SAUF sur certaines lignes (segments collés) et la dernière ligne non vide.
const formatPromptStrict = (prompt) => {
  const lines = String(prompt || '').split('\n');

  // dernière ligne non vide
  let lastIdx = -1;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (String(lines[i]).trim()) { lastIdx = i; break; }
  }

  return lines.map((line, i) => {
    const l = String(line || '').trimEnd();
    if (!l.trim()) return ''; // keep empty

    // lignes "segments collés" : PAS de virgule
    if (l.startsWith('<segment:face') && l.includes('><segment:eyes')) return l;
    if (l.startsWith('<segment:background') && l.includes('><segment:clutter')) return l;

    // dernière ligne non vide : PAS de virgule (comme ton exemple)
    if (i === lastIdx) return l.trim();

    // tout le reste : virgule + espace
    return ensureCommaSpace(l);
  }).join('\n');
};


// ── ARCHETYPE ENGINE ─────────────────────────────────────────────────────
// 50% chance to pick an archetype (weighted by threshold like other picks).
// When active: required_tags injected, overridden slots fixed, free slots roll normally.
// When inactive: full procedural flow as before.

const ARCHETYPE_CHANCE = 0.50;

const pickArchetype = (m) => {
  const pool = state.data.body_parts?.archetypes || [];
  if (!pool.length || Math.random() > ARCHETYPE_CHANCE) return null;
  return pickByThreshold(pool, m);
};

// Apply archetype slot overrides — progressively soft based on monster slider
// < 60  : override strict (identité lisible)
// 60–80 : override biaisé (70% archetype, 30% procédural)
// > 80  : override ignoré (eldritch engine prend le relais)
const resolveSlot = (archetype, slotName, fallbackFn, monsterPct = 0) => {
  if (!archetype) return fallbackFn();
  if (archetype.free_slots?.includes(slotName)) return fallbackFn();

  if (slotName in (archetype.slot_overrides || {})) {
    const overrideVal = archetype.slot_overrides[slotName]; // string | null

    // Above 80 → full procedural, archetype identity dissolves into eldritch
    if (monsterPct >= 80) return fallbackFn();

    // 60–80 → biased: 70% archetype, 30% procedural
    if (monsterPct >= 60) {
      if (Math.random() < 0.30) return fallbackFn();
    }

    // < 60 (or biased roll kept archetype) → strict override
    return overrideVal || null; // null = skip slot entirely
  }

  // Not mentioned in overrides = roll normally
  return fallbackFn();
};

  // ===== GÉNÉRATION NORMALE =====
  const buildPrompt = () => {
    const m = parseInt(el.monsterSlider?.value ?? '50', 10);
    const s = parseInt(el.nsfwSlider?.value ?? '30', 10);

    const rating = s >= 75 ? 'explicit' : s >= 35 ? 'questionable' : 'general';
    const embedLine = getActiveEmbedLine();
    const base = '(1girl, solo:1.8), anime_style, masterpiece';
    const tones = ['wholesome', 'romantic', 'heroic', 'mysterious', 'dark', 'chaotic'];
    const tone = pick(tones) || 'mysterious';

    const enabledThemes = getEnabledThemes();
    const allThemes = state.data.themes?.themes || [];
    const themePool = allThemes.filter(t => enabledThemes.includes(t.id));
    const theme = pick(themePool) || pick(allThemes) || {};

    // Collecte des tags
    const globalAppearance = [theme.id];
    const faceDetails = [];
    const bodyDetails = [];
    const poseAndMood = [];
    const environment = [];

    // Sauvegarde pour le lock
    state.lastTags.theme = theme.id;
    state.lastTags.tone = tone;
    delete state.lastTags.archetype;

    // Morphology
    const bodyTypeRaw = pickByWeight(state.data.morphology?.body_types || []);
    if (bodyTypeRaw) {
      const val = safeText(bodyTypeRaw);
      globalAppearance.push(val);
      state.lastTags.bodyType = val;
    }

    const chestSizeRaw = pickByWeight(state.data.morphology?.chest_sizes || []);
    if (chestSizeRaw) {
      const val = safeText(chestSizeRaw);
      globalAppearance.push(val);
      state.lastTags.chestSize = val;
    }

    const proportionsRaw = pickByWeight(state.data.morphology?.proportions || []);
    if (proportionsRaw) {
      const val = safeText(proportionsRaw);
      globalAppearance.push(val);
      state.lastTags.proportions = val;
    }

    // Hair
    const hairStyleRaw = pickByWeight(state.data.hair?.hair_styles || []);
    if (hairStyleRaw) {
      const val = safeText(hairStyleRaw);
      globalAppearance.push(val);
      state.lastTags.hairStyle = val;
    }

    const hairColorRaw = pickByWeight(state.data.hair?.hair_colors || []);
    if (hairColorRaw) {
      const val = safeText(hairColorRaw);
      globalAppearance.push(val);
      state.lastTags.hairColor = val;
    }

    // Skin
    const skinTextureRaw = pickByThreshold(state.data.skins?.skin_textures || [], m);
    if (skinTextureRaw) {
      const val = safeText(skinTextureRaw);
      globalAppearance.push(val);
      state.lastTags.skinTexture = val;
    }

    const skinColorRaw = pickByWeight(state.data.skins?.skin_colors || []);
    if (skinColorRaw) {
      const val = safeText(skinColorRaw);
      globalAppearance.push(val);
      state.lastTags.skinColor = val;
    }

    const skinMarkingsRaw = pickByWeight(state.data.skins?.skin_markings || []);
    if (skinMarkingsRaw) {
      const val = safeText(skinMarkingsRaw);
      globalAppearance.push(val);
      state.lastTags.skinMarkings = val;
    }

    // Facial features
    const snoutRaw = pickByThreshold(state.data.facial_features?.snouts_muzzles || [], m);
    if (snoutRaw) {
      const val = safeText(snoutRaw);
      faceDetails.push(morphWeight(val, m, 'heavy'));
      state.lastTags.snout = val;
    }

    const snoutText = state.lastTags.snout || '';
    let jawTag = '';
    let browTag = '';



    const jawExclude = new Set();

    // Exemple de règle "soft": si le snout est clairement non-humain et le slider est haut,
    // on évite human_jaw (ça empêche des hybrides bizarres genre draconic_snout + human_jaw)
    if (m >= 60 && snoutText && snoutText !== "human_nose" && snoutText !== "button_nose") {
       jawExclude.add("human_jaw");
    }
    let jawRaw = pickByThresholdFiltered(state.data.facial_features?.jaw_types || [], m, jawExclude);

    if (jawRaw) {
       jawTag = safeText(jawRaw);
       state.lastTags.jaw = jawTag;
    }


    const jawText = state.lastTags.jaw || '';
    const browExclude = new Set();

    // Règle principale demandée: insect mandibles => pas de forehead humain
    if (INSECT_JAWS.has(jawText)) {
      HUMAN_FOREHEADS.forEach(t => browExclude.add(t));
    }

// (Optionnel mais très utile) Si snout non-humain et slider haut => éviter human_forehead
if (m >= 60 && snoutText && snoutText !== "human_nose" && snoutText !== "button_nose") {
  browExclude.add("human_forehead");
}

let browRaw = pickByThresholdFiltered(state.data.facial_features?.forehead_brow || [], m, browExclude);

    if (browRaw) {
       browTag = safeText(browRaw);
       state.lastTags.brow = browTag;
   }

// ===== FACE COHERENCE FALLBACK (reroll) =====

// 1) insect jaw => brow ne doit pas être humain
if (INSECT_JAWS.has(jawTag) && HUMAN_FOREHEADS.has(browTag)) {
  const ex = new Set(browExclude);
  HUMAN_FOREHEADS.forEach(t => ex.add(t));

  const fixed = rerollThreshold(
    state.data.facial_features?.forehead_brow || [],
    m,
    ex,
    3
  );

  if (fixed) {
    browTag = safeText(fixed);
    state.lastTags.brow = browTag;
  }
}

// 2) brow eldritch => jaw ne doit pas être human_jaw
if (ELDRITCH_FOREHEADS.has(browTag) && jawTag === "human_jaw") {
  const ex = new Set(jawExclude);
  ex.add("human_jaw");

  const fixed = rerollThreshold(
    state.data.facial_features?.jaw_types || [],
    m,
    ex,
    3
  );

  if (fixed) {
    jawTag = safeText(fixed);
    state.lastTags.jaw = jawTag;
  }
}

if (jawTag) faceDetails.push(morphWeight(jawTag, m, 'heavy'));
if (browTag) faceDetails.push(morphWeight(browTag, m, 'medium'));

    // Eye colors
    const eyeColorRaw = pickByWeight(state.data.eye_colors?.eye_colors || []);
    if (eyeColorRaw) {
      const val = safeText(eyeColorRaw);
      faceDetails.push(val);
      state.lastTags.eyeColor = val;
    }

    // Body parts
    // ── Archetype pick (50% chance, threshold-gated) ──────────────────
    const activeArchetype = pickArchetype(m);
    if (activeArchetype) {
      console.log('[ARCHETYPE]', activeArchetype.id, activeArchetype.label);
      state.lastTags.archetype = activeArchetype.id;
      // Inject required_tags with morphWeight
      const tier = activeArchetype.morph_weight_tier || 'heavy';
      (activeArchetype.required_tags || []).forEach(tag => {
        bodyDetails.push(morphWeight(tag, m, tier));
      });
      // Inject proportions_override into globalAppearance
      (activeArchetype.proportions_override || []).forEach(tag => {
        globalAppearance.push(tag);
      });
      // material_hints — force inférence couleurs matière
      if (activeArchetype.material_hints?.length) {
        activeArchetype.material_hints.forEach(hint => {
          // sera utilisé par inferRequiredMaterials via chosen set
          // on l'ajoute manuellement dans chosen APRÈS le bloc standard
        });
      }
    } else {
      state.lastTags.archetype = null;
    }

    const hornsRaw = (() => {
      const tag = resolveSlot(activeArchetype, 'horns_antlers', () => {
        const r = pickByThreshold(state.data.body_parts?.horns_antlers || [], m);
        return r && !r.text?.includes('no_') ? safeText(r) : null;
      }, m);
      return tag ? { text: tag } : null;
    })();
    if (hornsRaw) {
      const val = safeText(hornsRaw);
      bodyDetails.push(morphWeight(val, m, 'heavy'));
      state.lastTags.horns = val;
    }

    const earsRaw = (() => {
      const tag = resolveSlot(activeArchetype, 'ears', () => {
        const r = pickByThreshold(state.data.body_parts?.ears || [], m);
        return (r && !r.text?.includes('no_') && !r.text?.includes('human_')) ? safeText(r) : null;
      }, m);
      return tag ? { text: tag } : null;
    })();
    if (earsRaw) {
      const val = safeText(earsRaw);
      bodyDetails.push(morphWeight(val, m, 'light'));
      state.lastTags.ears = val;
    }

    const wingsRaw = (() => {
      const tag = resolveSlot(activeArchetype, 'wings', () => {
        const r = pickByThreshold(state.data.body_parts?.wings || [], m);
        return r && !r.text?.includes('no_') ? safeText(r) : null;
      }, m);
      return tag ? { text: tag } : null;
    })();
    if (wingsRaw) {
      const val = safeText(wingsRaw);
      bodyDetails.push(morphWeight(val, m, 'heavy'));
      state.lastTags.wings = val;
    }

    const tailRaw = (() => {
      const tag = resolveSlot(activeArchetype, 'tails', () => {
        const r = pickByThreshold(state.data.body_parts?.tails || [], m);
        return r && !r.text?.includes('no_') ? safeText(r) : null;
      }, m);
      return tag ? { text: tag } : null;
    })();
    if (tailRaw) {
      const val = safeText(tailRaw);
      bodyDetails.push(morphWeight(val, m, 'heavy'));
      state.lastTags.tail = val;
    }

    const extraLimbsRaw = (() => {
      const tag = resolveSlot(activeArchetype, 'extra_limbs', () => {
        const r = pickByThreshold(state.data.body_parts?.extra_limbs || [], m);
        return r && !r.text?.includes('normal_') ? safeText(r) : null;
      }, m);
      return tag ? { text: tag } : null;
    })();
    if (extraLimbsRaw) {
      const val = safeText(extraLimbsRaw);
      bodyDetails.push(morphWeight(val, m, 'heavy'));
      state.lastTags.extraLimbs = val;
    }

    const bodyModsRaw = (() => {
      const tag = resolveSlot(activeArchetype, 'body_modifications', () => {
        const r = pickByThreshold(state.data.body_parts?.body_modifications || [], m);
        return r && !r.text?.includes('human_') ? safeText(r) : null;
      }, m);
      return tag ? { text: tag } : null;
    })();
    if (bodyModsRaw) {
      const val = safeText(bodyModsRaw);
      bodyDetails.push(morphWeight(val, m, 'heavy'));
      state.lastTags.bodyMods = val;
    }

console.log('[PICKS:PARTS]', {
  horns: state.lastTags.horns || null,
  ears: state.lastTags.ears || null,
  wings: state.lastTags.wings || null,
  tail: state.lastTags.tail || null,
  extraLimbs: state.lastTags.extraLimbs || null,
  bodyMods: state.lastTags.bodyMods || null,
});

   // Part colors (SMART: conditional + logged)

// Nettoyage pour éviter de garder des anciennes couleurs si cette génération n'en choisit pas
delete state.lastTags.furColor;
delete state.lastTags.scaleColor;
delete state.lastTags.featherColor;

// On analyse uniquement les tags "corps" déjà tirés (pas le background)
const materialScopeText = tagsToText([
  state.lastTags.horns,
  state.lastTags.ears,
  state.lastTags.wings,
  state.lastTags.tail,
  state.lastTags.extraLimbs,
  state.lastTags.bodyMods,
  state.lastTags.snout
]);

const required = inferRequiredMaterials(materialScopeText);
console.log('[PICKS:MATERIAL] required', Array.from(required), { scope: materialScopeText });

// Choix final des types de matière : requis + extras aléatoires dépendants de m
const chosen = new Set(required);
// Archetype material hints — force picking these color pools
if (activeArchetype?.material_hints?.length) {
  activeArchetype.material_hints.forEach(h => chosen.add(h));
  console.log('[ARCHETYPE] material_hints forced:', activeArchetype.material_hints);
}
const allTypes = ['fur', 'scales', 'feathers'];
let remaining = allTypes.filter(t => !chosen.has(t));

let extras;
{
  const r = Math.random();
  if (m < 35) extras = (r < 0.80) ? 0 : (r < 0.98 ? 1 : 2);
  else if (m < 70) extras = (r < 0.55) ? 0 : (r < 0.90 ? 1 : 2);
  else extras = (r < 0.35) ? 0 : (r < 0.75 ? 1 : 2);
}
console.log('[PICKS:MATERIAL] extras decided', extras);

while (extras > 0 && remaining.length > 0) {
  const idx = Math.floor(Math.random() * remaining.length);
  chosen.add(remaining.splice(idx, 1)[0]);
  extras--;
}
console.log('[PICKS:MATERIAL] final chosen types', Array.from(chosen));

// Émission des tags couleur correspondants
if (chosen.has('fur')) {
  const raw = pickByWeight(state.data.body_parts?.fur_colors || []);
  if (raw) {
    const val = safeText(raw);
    bodyDetails.push(val);
    state.lastTags.furColor = val;
  }
}

if (chosen.has('scales')) {
  const raw = pickByWeight(state.data.body_parts?.scale_colors || []);
  if (raw) {
    const val = safeText(raw);
    bodyDetails.push(val);
    state.lastTags.scaleColor = val;
  }
}

if (chosen.has('feathers')) {
  const raw = pickByWeight(state.data.body_parts?.feather_colors || []);
  if (raw) {
    const val = safeText(raw);
    bodyDetails.push(val);
    state.lastTags.featherColor = val;
  }
}

console.log('[PICKS:MATERIAL] emitted color tags', {
  fur: state.lastTags.furColor || null,
  scales: state.lastTags.scaleColor || null,
  feathers: state.lastTags.featherColor || null,
});

    // Outfit (Fashion Engine V3.5)
    // - Uses clothing_system_v2.json when available
    // - Falls back to theme.outfits + theme.clothing_colors otherwise
    let outfitTags = buildOutfitSystemV3(theme, m, s, rating, state.lastTags.bodyType || '');
    if (!outfitTags || !outfitTags.length) {
      outfitTags = [];
      let outfit = '';
      if (theme.outfits) {
        if (s < 15) outfit = safeText(pick(theme.outfits.safe)) || '';
        else if (s < 30) outfit = safeText(pick(theme.outfits.fashion)) || '';
        else if (s < 50) outfit = safeText(pick(theme.outfits.suggestive)) || '';
        else if (s < 75) outfit = safeText(pick(theme.outfits.ecchi)) || '';
        else outfit = safeText(pick(theme.outfits.explicit)) || '';
      }
      if (outfit) outfitTags.push(outfit);

      const clothingColorRaw = theme.clothing_colors ? pick(theme.clothing_colors) : null;
      if (clothingColorRaw) outfitTags.push(clothingColorRaw);
    }
    state.lastTags.outfitTags = outfitTags.slice();
    state.lastTags.outfit = outfitTags.join(', ');

    // Environment (Background V2)
let bgTags = [];                // ✅ déclaré AVANT toute utilisation
bgTags = buildBackgroundV2Tags(theme.id, state.data.backgroundV2, theme, m);

    // Pose (NEW): uses pose.json if available, otherwise fallback to style.pose_camera
let poseTags = [];
let poseFamily = '';

if (state.data.pose) {
  poseTags = buildPoseTagsV1(state.data.pose, s);
  poseFamily = poseTags?._poseFamily || '';
} else {
  const poseRaw = filterByNSFWThreshold(state.data.style?.pose_camera || [], s);
  const val = safeText(poseRaw);
  if (val) {
    poseTags = [val];
    // ✅ NEW (D2): on déduit une family même en fallback
    if (!poseFamily) poseFamily = inferPoseFamilyFromTag(val);
  }
}

pushVisibleTags(poseAndMood, poseTags);
state.lastTags.pose = (poseTags || []).filter(t => t && !isInternalPoseTag(t)).join(', ');

// Actions (V2): fenêtre ±threshold + coherence pose/bg + cooldown anti-répétition
state.lastTags.actionsCooldown = state.lastTags.actionsCooldown || [];

const nsfwPct = s;
const poseTagsFlat = poseTags;   // (si plus tard tu “flattes”/nettoies, remplace ici)
const bgTagsFlat   = bgTags;

const actionTags = buildActionTagsV1(
  state.data.actions,
  poseTagsFlat,
  nsfwPct,
  bgTagsFlat,
  state.lastTags.actionsCooldown,
  poseFamily
);

// update cooldown avec le 1er tag d'action (intention)
if (actionTags && actionTags.length) {
  state.lastTags.actionsCooldown.push(actionTags[0]);
  const maxCd = Number(state.data.actions?.rules?.cooldown_size ?? 12);
  if (state.lastTags.actionsCooldown.length > maxCd) {
    state.lastTags.actionsCooldown = state.lastTags.actionsCooldown.slice(-maxCd);
  }
}

actionTags.forEach(t => { if (t) poseAndMood.push(t); });
state.lastTags.action = actionTags.join(', ');

// Cinematography (NEW): optional
let cineTags = [];
if (state.data.cinematography) {
  cineTags = buildCinematographyTagsV1(state.data.cinematography, s) || [];
  cineTags.forEach(t => { if (t) poseAndMood.push(t); });
  state.lastTags.cinematography = cineTags.join(', ');
}

const expressionRaw = filterByNSFWThreshold(state.data.style?.expressions || [], s);
if (expressionRaw) {
  const val = safeText(expressionRaw);
  poseAndMood.push(val);
  state.lastTags.expression = val;
}

// ===== POV gating: if back view, drop face details =====
const backView = isBackViewPOV([...(poseTags || []), ...(cineTags || []), ...(poseAndMood || [])]);
if (backView) {
  cleanupFaceForBackView(faceDetails, poseAndMood);
}
const hasFullyClothed =
  outfitTags?.includes('fully_clothed') ||
  globalAppearance.includes('fully_clothed');

    
  poseAndMood.push('masterpiece, best_quality, ultra_detailed, sharp_lineart, vibrant_colors, cohesive_design');

    

    // Eldritch depth engine (progressive 80–99, overdrive at 100)
    // Note: personality/pose stays independent (as requested).
    const scheme = null; // optional future palette object
    const eld = (state.data.eldritch && typeof buildEldritchCorruption === 'function')
      ? buildEldritchCorruption(theme.id, m, s, rating, scheme, outfitTags, bodyDetails, faceDetails, bgTags)
      : { global: [], body: [], face: [], bg: [], replaceOutfit: null };

    // Apply outfit replacements if requested (e.g., "tattered_cloak" replaces "cape")
    if (eld && eld.replaceOutfit && eld.replaceOutfit instanceof Map) {
      outfitTags = outfitTags.map(t => eld.replaceOutfit.get(t) || t);
      state.lastTags.outfitTags = outfitTags.slice();
      state.lastTags.outfit = outfitTags.join(', ');
    }

// Outfit Colors (NEW): colorize 1 central clothing item + add color hints
if (state.data.outfit_colors) {
  const colored = applyOutfitColorizationV1(outfitTags, state.data.outfit_colors);

  // Remplace l’item central par "purple_maid_dress" (ou autre)
  outfitTags = colored.outfitTags;

  // Ajoute les tags "purple_outfit" + accents (gold_trim, red_outfit_accents, etc.)
  (colored.colorTags || []).forEach(tag => {
    if (tag) outfitTags.push(tag);
  });

  // Debug dans state.lastTags (optionnel mais utile)
  state.lastTags.outfitColorPrimary = colored.colorTags?.[0] || null;
  state.lastTags.outfitColorAccent = colored.colorTags?.[1] || null;
  state.lastTags.outfitColorizedItem = colored.combinedTag || null;
}
    // Inject outfit tags AFTER eldritch replacement
    outfitTags.forEach(t => { if (t) globalAppearance.push(t); });

    // Inject eldritch tags
    (eld.face || []).forEach(t => { if (t) faceDetails.push(t); });
    (eld.body || []).forEach(t => { if (t) bodyDetails.push(t); });
    (eld.global || []).forEach(t => { if (t) globalAppearance.push(t); });

    // Merge bgTags + eldritch bg additions
    if (eld.bg && eld.bg.length) bgTags = bgTags.concat(eld.bg);

    bgTags.forEach(t => { if (t) environment.push(t); });

    // ===== POV gating (HARD/SOFT) =====
const povTagsAll = [...(poseAndMood || [])];
const faceVisibility = getFaceVisibilityFromPOV(povTagsAll);

if (faceVisibility === "hide") {
  cleanupFaceForBackView(faceDetails, poseAndMood);
} else if (faceVisibility === "partial") {
  filterFaceDetailsForPartialPOV(faceDetails);
  // On retire les focus “trop face” s’ils traînent, mais on garde l’idée de regard/expression
  cleanupFaceForBackView(null, poseAndMood); // enlève focus_on_face etc. sans vider faceDetails
} else {
  ensureFaceFocusForCloseups(poseAndMood);
}

    // Segments
const segments = [];

if (faceVisibility !== "hide") {
  // FULL ou PARTIAL: on peut garder un segment face/eyes, mais PARTIAL en plus faible
  const isPartial = (faceVisibility === "partial");

  if (m < 30) {
    segments.push(isPartial ? '<segment:face,0.35,0.25>' : '<segment:face,0.5,0.4>');
    segments.push(isPartial ? '<segment:eyes,0.4,0.25>' : '<segment:eyes,0.6,0.4>');
  } else if (m < 60) {
    segments.push(isPartial ? '<segment:face,0.30,0.20>' : '<segment:face,0.4,0.3>');
    segments.push(isPartial ? '<segment:eyes,0.35,0.20>' : '<segment:eyes,0.5,0.3>');
  } else {
    segments.push(isPartial ? '<segment:face,0.25,0.18>' : '<segment:face,0.3,0.2>');
    segments.push(isPartial ? '<segment:eyes,0.30,0.18>' : '<segment:eyes,0.4,0.2>');
  }
}

segments.push('<segment:hips,0.6,0.4>');

    // Construction

    // ===== LOCK SNAPSHOT (appearance with weights) =====
// On stocke exactement les tags qui définissent le perso (incluant weights déjà appliqués)
state.lastTags.lockedAppearanceTags = [
  ...(globalAppearance || []),
  ...(faceDetails || []),
  ...(bodyDetails || []),
].filter(Boolean);

state.lastTags.lockedFaceDetails = (faceDetails || []).slice();
// ===== Segments (display: face+eyes (collés) -> faceDetails -> hips (avec virgule)) =====
const segFace = segments.find(x => String(x).startsWith('<segment:face'));
const segEyes = segments.find(x => String(x).startsWith('<segment:eyes'));
const segHips = segments.find(x => String(x).startsWith('<segment:hips'));

// ✅ collés, sans virgule/espace
const segLineFaceEyes = [segFace, segEyes].filter(Boolean).join('');

// hips sur sa propre ligne, avec virgule finale
const segLineHips = segHips ? (String(segHips).trim() + ',') : null;

// faceDetails: ligne avec virgule finale
const faceDetailsLine = faceDetails?.length ? (faceDetails.join(', ') + ',') : null;

    const lines = [
  withComma(embedLine),
  withComma(base),
  withComma(`rating:${rating}`),
  tone ? withComma(tone) : null,

  joinWithComma(globalAppearance),
  joinWithComma(faceDetails),
  joinWithComma(bodyDetails),
  joinWithComma(poseAndMood),

  // segments face+eyes collés, SANS virgule
  segLineFaceEyes || null,

  // répétition faceDetails avec virgule+espace
  joinWithComma(faceDetails),

  // hips AVEC virgule+espace
  segHips ? withComma(String(segHips).trim()) : null,

  // environnement AVEC virgule+espace
  joinWithComma(environment),

  // background+clutter collés, SANS virgule
  '<segment:background,0.6,0.4><segment:clutter,0.3,0.4>',

  // dernier bloc environment SANS virgule finale
  environment?.length ? environment.join(', ') : null,
].filter(Boolean);

const raw = optimizePrompt(lines.join('\n'), 150);
return formatPromptStrict(raw);
};

  // ===== GÉNÉRATION AVEC LOCK =====
    const generateWithLock = () => {
    if (!state.lockedCharacter) return buildPrompt();

    const m = parseInt(el.monsterSlider?.value ?? '50', 10);
    const s = parseInt(el.nsfwSlider?.value ?? '30', 10);

    const rating = s >= 75 ? 'explicit' : s >= 35 ? 'questionable' : 'general';
    const embedLine = getActiveEmbedLine();
    const base = '(1girl, solo:1.8), anime_style, masterpiece';

    const toneLocked = state.lockedCharacter?.tone || '';

    // Tags verrouillés (apparence figée, avec weights déjà inclus)
const lockedTags = Array.isArray(state.lockedCharacter?.lockedAppearanceTags)
  ? state.lockedCharacter.lockedAppearanceTags.slice()
  : [];

    // Tags variables
    const variableTags = [];

    // Pose (NEW): uses pose.json if available, otherwise fallback
let poseTags = [];
let poseFamily = '';

if (state.data.pose) {
  poseTags = buildPoseTagsV1(state.data.pose, s);
  poseFamily = poseTags?._poseFamily || '';
} else {
  const poseRaw = filterByNSFWThreshold(state.data.style?.pose_camera || [], s);
  const val = safeText(poseRaw);
  if (val) {
    poseTags = [val];
    // ✅ NEW (D3): family même en fallback lock
    if (!poseFamily) poseFamily = inferPoseFamilyFromTag(val);
  }
}

pushVisibleTags(variableTags, poseTags);

// Archetype (lock respects existing character — skip archetype pick in lock mode)
const activeArchetype = state.lockedCharacter?.archetype
  ? (state.data.body_parts?.archetypes || []).find(a => a.id === state.lockedCharacter.archetype) || null
  : null;

// Environment
const allThemes = state.data.themes?.themes || [];
const theme = allThemes.find(t => t.id === state.lockedCharacter.theme) || allThemes[0];

let bgTags = buildBackgroundV2Tags(theme.id, state.data.backgroundV2, theme, m);
let bgContext = bgTags || []; // AJOUTÉ

// Actions (V2) (LOCK): coherence pose/bg + cooldown anti-répétition
state.lastTags.actionsCooldown = state.lastTags.actionsCooldown || [];

const nsfwPct = s;
const poseTagsFlat = poseTags;
const bgTagsFlat   = bgContext;

const actionTags = buildActionTagsV1(
  state.data.actions,
  poseTagsFlat,
  nsfwPct,
  bgTagsFlat,
  state.lastTags.actionsCooldown,
  poseFamily
);

if (actionTags && actionTags.length) {
  state.lastTags.actionsCooldown.push(actionTags[0]);
  const maxCd = Number(state.data.actions?.rules?.cooldown_size ?? 12);
  if (state.lastTags.actionsCooldown.length > maxCd) {
    state.lastTags.actionsCooldown = state.lastTags.actionsCooldown.slice(-maxCd);
  }
}

actionTags.forEach(t => { if (t) variableTags.push(t); });

// Cinematography
let cineTags = [];
if (state.data.cinematography) {
  cineTags = buildCinematographyTagsV1(state.data.cinematography, s) || [];
  cineTags.forEach(t => { if (t) variableTags.push(t); });
}

const backView = isBackViewPOV([...(poseTags || []), ...(variableTags || [])]);

if (backView) {
  // Enlever les tags visage verrouillés (si présents dans le lock)
  const lockedFace = state.lockedCharacter?.lockedFaceDetails || [];
  if (lockedFace.length) {
    const kill = new Set(lockedFace.map(x => String(x).trim()));
    for (let i = lockedTags.length - 1; i >= 0; i--) {
      const tag = String(lockedTags[i] || "").trim();
      if (kill.has(tag)) lockedTags.splice(i, 1);
    }
  }

  // Enlever aussi focus visage côté variable
  cleanupFaceForBackView(null, variableTags);
}

const expressionRaw = filterByNSFWThreshold(state.data.style?.expressions || [], s);
if (expressionRaw) variableTags.push(safeText(expressionRaw));

// ===== POV gating (LOCK) =====
const povTagsAll = [...(poseTags || []), ...(cineTags || []), ...(variableTags || [])];
const faceVisibility = getFaceVisibilityFromPOV(povTagsAll);

if (faceVisibility === "hide") {
  // Retirer les tags visage qui ont été verrouillés
  const lockedFace = state.lockedCharacter?.lockedFaceDetails || [];
  if (Array.isArray(lockedFace) && lockedFace.length) {
    const kill = new Set(lockedFace.map(x => String(x).trim()));
    for (let i = lockedTags.length - 1; i >= 0; i--) {
      const tag = String(lockedTags[i] || "").trim();
      if (kill.has(tag)) lockedTags.splice(i, 1);
    }
  }
  cleanupFaceForBackView(null, variableTags);
} else if (faceVisibility === "partial") {
  // Retirer uniquement l’anatomie “structurelle” du visage côté locked
  // (on garde yeux si tu en as dans lockedFaceDetails)
  const lockedFace = state.lockedCharacter?.lockedFaceDetails || [];
  if (Array.isArray(lockedFace) && lockedFace.length) {
    // on reconstruit un “keep” basé sur le même principe que filterFaceDetailsForPartialPOV
    const keep = new Set(
      lockedFace
        .map(x => String(x || "").trim())
        .filter(t => t.includes("_eyes") || t.includes("eye_color") || t.includes("expression"))
    );

    for (let i = lockedTags.length - 1; i >= 0; i--) {
      const tag = String(lockedTags[i] || "").trim();
      // si c’est un tag visage verrouillé mais pas dans keep => drop
      if (lockedFace.some(f => String(f || "").trim() === tag) && !keep.has(tag)) {
        lockedTags.splice(i, 1);
      }
    }
  }
  cleanupFaceForBackView(null, variableTags);
} else {
  ensureFaceFocusForCloseups(variableTags);
}

    variableTags.push('masterpiece, best_quality, ultra_detailed, sharp_lineart, vibrant_colors, cohesive_design');

    // Segments
const segments = [];

if (faceVisibility !== "hide") {
  const isPartial = (faceVisibility === "partial");

  if (m < 30) {
    segments.push(isPartial ? '<segment:face,0.35,0.25>' : '<segment:face,0.5,0.4>');
    segments.push(isPartial ? '<segment:eyes,0.4,0.25>' : '<segment:eyes,0.6,0.4>');
  } else if (m < 60) {
    segments.push(isPartial ? '<segment:face,0.30,0.20>' : '<segment:face,0.4,0.3>');
    segments.push(isPartial ? '<segment:eyes,0.35,0.20>' : '<segment:eyes,0.5,0.3>');
  } else {
    segments.push(isPartial ? '<segment:face,0.25,0.18>' : '<segment:face,0.3,0.2>');
    segments.push(isPartial ? '<segment:eyes,0.30,0.18>' : '<segment:eyes,0.4,0.2>');
  }
}

// ---- Face details local (needed for the segment display block) ----
const faceDetails = Array.isArray(state.lockedCharacter?.lockedFaceDetails)
  ? state.lockedCharacter.lockedFaceDetails.slice()
  : [];

// Keep coherence with POV
if (faceVisibility === "hide") {
  faceDetails.length = 0;
} else if (faceVisibility === "partial") {
  // reuse your existing helper to keep only eyes/expressions, drop structural face anatomy
  filterFaceDetailsForPartialPOV(faceDetails);
}

segments.push('<segment:hips,0.6,0.4>');

// ---- Remove face tags from lockedTags line (so optimizer doesn't nuke the faceDetailsLine) ----
const lockedFace = Array.isArray(state.lockedCharacter?.lockedFaceDetails)
  ? state.lockedCharacter.lockedFaceDetails
  : [];

const killFace = new Set(lockedFace.map(x => String(x || '').trim()).filter(Boolean));

// On ne retire du "lockedTags affiché" que les tags visage réellement présents
const lockedTagsNoFace = (lockedTags || []).filter(t => !killFace.has(String(t || '').trim()));

    // Construction
    const lines = [
      embedLine,
      base,
      `rating:${rating}`,
      toneLocked || null,
      '',
      joinWithComma(lockedTags),
      '',
      joinWithComma(variableTags),
      '',
      (() => {
  const segFace = segments.find(x => String(x).startsWith('<segment:face'));
  const segEyes = segments.find(x => String(x).startsWith('<segment:eyes'));
  const segHips = segments.find(x => String(x).startsWith('<segment:hips'));

  const segLineFaceEyes = [segFace, segEyes].filter(Boolean).join('');

  const faceDetailsLine =
  (segLineFaceEyes && faceDetails.length)
    ? joinWithComma(faceDetails)   // ✅ même helper que tes autres lignes
    : null;

  return [
  segLineFaceEyes,
  faceDetailsLine,
  segHips ? withComma(String(segHips)) : null
].filter(Boolean).join('\n');
})(),
      '',
      bgTags && bgTags.length ? bgTags.join(', ') : null,
     '<segment:background,0.6,0.4//cid=14><segment:clutter,0.3,0.4//cid=15>',
     bgTags && bgTags.length ? bgTags.join(', ') : null,
     '',
     '',
    ].filter(Boolean);

    const raw = optimizePrompt(lines.join('\n'), 150);
  return formatPromptStrict(raw);
};

  // ===== ACTIONS =====
  const doGenerate = () => {
    try {
      playClickSound();

      console.log('[GEN]', {
  locked: state.isCharacterLocked,
  monster: Number(el.monsterSlider?.value ?? 0),
  suggestive: Number(el.nsfwSlider?.value ?? 0),
});
      
      const prompt = state.isCharacterLocked && state.lockedCharacter 
        ? generateWithLock() 
        : buildPrompt();
      
      renderPromptOutput(prompt);
      pushHistory(prompt);
      
      const tokens = estimateTokens(prompt);
      console.log(`✨ Prompt generated - Estimated tokens: ${tokens}`);
      
    } catch (e) {
      console.error('Generation error:', e);
      if (el.output) el.output.value = `ERROR: ${e.message}`;
    }
  };

  const doCopy = async () => {
    const text = el.output?.value;
    if (!text) return;

    try {
      await navigator.clipboard.writeText(text);
      if (el.copyBtn) {
        const original = el.copyBtn.textContent;
        el.copyBtn.textContent = 'COPIED!';
        setTimeout(() => { el.copyBtn.textContent = original; }, 1000);
      }
    } catch {
      el.output?.select();
      document.execCommand?.('copy');
    }
  };

  // ===== CHARACTER LOCK =====
  const toggleCharacterLock = () => {
    if (!state.isCharacterLocked) {
      // Activer le lock (personnage verrouillé)
      if (!el.output?.value || Object.keys(state.lastTags).length === 0) {
        alert('Generate a character first!');
        return;
      }
      
      state.lockedCharacter = {
  archetype: state.lastTags.archetype || null,
  theme: state.lastTags.theme,
  tone: state.lastTags.tone,
  lockedAppearanceTags: Array.isArray(state.lastTags.lockedAppearanceTags)
    ? state.lastTags.lockedAppearanceTags.slice()
    : [],

    lockedFaceDetails: Array.isArray(state.lastTags.lockedFaceDetails)
  ? state.lastTags.lockedFaceDetails.slice()
  : [],
};
      state.isCharacterLocked = true;
      if (el.lockBtn) {
        el.lockBtn.classList.add('locked');
        el.lockBtn.textContent = '🔒';
      }
      console.log('🔒 Character locked');
    } else {
      // Désactiver le lock (personnage déverrouillé)
      state.isCharacterLocked = false;
      state.lockedCharacter = null;
      if (el.lockBtn) {
        el.lockBtn.classList.remove('locked');
        el.lockBtn.textContent = '🔓';
      }
      console.log('🔓 Character unlocked');
    }
  };

  const bindButtons = () => {
    el.generateBtn?.addEventListener('click', doGenerate);
    el.generateBtn?.addEventListener('click', () => {
  // rejouer l’anim même si on clique vite plusieurs fois
  el.generateBtn.classList.remove('reactor-surge');
  void el.generateBtn.offsetWidth; // force reflow
  el.generateBtn.classList.add('reactor-surge');
  setTimeout(() => el.generateBtn.classList.remove('reactor-surge'), 200);
});;
    el.copyBtn?.addEventListener('click', doCopy);
    el.copyBtn2?.addEventListener('click', doCopy);
    if (el.lockBtn) {
      el.lockBtn.addEventListener('click', toggleCharacterLock);
    }

    // Back to main menu (Option A)
    // - En iframe: on demande au parent de revenir AU MENU, SANS jouer le clic ici (le launcher le joue)
    // - Standalone: on garde le clic + modal WIP
    el.backToMainBtn?.addEventListener('click', () => {
      const inIframe = (window.parent && window.parent !== window);

      if (inIframe) {
        window.parent.postMessage({ type: 'ACID_BACK_TO_MENU' }, '*');
        return;
      }

      playClickSound();
      showMainMenuWip();
    });

    el.wipCloseBtn?.addEventListener('click', () => {
      playClickSound();
      hideMainMenuWip();
    });

    // Click outside the card closes the modal
    el.wipModal?.addEventListener('click', (e) => {
      if (e.target === el.wipModal) {
        playClickSound();
        hideMainMenuWip();
      }
    });
  };

//=====================
// Dynamic Glow Module
//=====================

let _glowRAF = 0;
let _glowState = { m: 0, s: 0 }; // valeurs cibles (0..1)
let _glowNoise = 0;

// transition “organique” (plus analog que linéaire)
function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function updateGenerateGlow() {
  if (!el.generateBtn) return;

  // on stocke juste les cibles (au lieu de calculer le rendu direct)
  _glowState.m = parseInt(el.monsterSlider?.value || 0, 10) / 100;
  _glowState.s = parseInt(el.nsfwSlider?.value || 0, 10) / 100;

  // démarre l’animation si pas déjà en route
  if (_glowRAF) return;

  const tick = () => {
    if (!el.generateBtn) { _glowRAF = 0; return; }

    const m = _glowState.m;
    const s = _glowState.s;

    // 🔥 Énergie globale (moteur complet)
    const energy = (m + s) / 2;
    // Bonus "reactor core" quand les deux sont haut
const synergy = Math.pow(Math.min(m, s), 1.6); // 0..1, grimpe fort quand les 2 montent
const reactor = clamp01(energy + synergy * 0.35);

    // 🚨 Danger progressif (avec courbe organique)
    const dangerThreshold = 0.65;
    const dangerFactor = smoothstep(dangerThreshold, 1.0, energy);

    // 🎨 Base vert ACID → orange danger
    const acidGreen = { r: 0, g: 255, b: 128 };
    const dangerOrange = { r: 255, g: 122, b: 24 };

    const baseR = Math.round(acidGreen.r + (dangerOrange.r - acidGreen.r) * dangerFactor);
    const baseG = Math.round(acidGreen.g + (dangerOrange.g - acidGreen.g) * dangerFactor);
    const baseB = Math.round(acidGreen.b + (dangerOrange.b - acidGreen.b) * dangerFactor);

    // 🧠 Option B — dominance subtile (monster vs suggestive)
    const dominance = m - s; // -1..+1
    const tintStrength = Math.min(Math.abs(dominance) * 0.25, 0.25); // max 25%

    const monsterTint = { r: 0, g: 200, b: 255 };     // cyan froid
    const suggestiveTint = { r: 255, g: 80, b: 140 }; // rose chaud
    const tint = dominance >= 0 ? monsterTint : suggestiveTint;

    const finalR = Math.round(baseR + (tint.r - baseR) * tintStrength);
    const finalG = Math.round(baseG + (tint.g - baseG) * tintStrength);
    const finalB = Math.round(baseB + (tint.b - baseB) * tintStrength);

    // 🫀 “Reactor breathing” (pulse lent)
    // 🫀 Reactor breathing (plus organique)
const t = Date.now() / 1000;
const breathe = (Math.sin(t * (1.1 + reactor * 1.6)) * 0.5 + 0.5); // 0..1
const breathe2 = (Math.sin(t * (2.2 + reactor * 2.4) + 1.7) * 0.5 + 0.5); // 0..1
const breatheMix = (breathe * 0.65 + breathe2 * 0.35); // irrégulier mais smooth
const breatheAmt = (0.10 + reactor * 0.22) * (0.25 + 0.75 * breatheMix);

    // ⚡ Micro-flicker (visible seulement en zone chaude)
const hot = smoothstep(0.72, 1.0, reactor); // 0..1 (le flicker commence vraiment vers 72%)
const targetNoise = (Math.random() - 0.5) * (0.10 + hot * 0.90);
_glowNoise = _glowNoise * (0.80 - hot * 0.20) + targetNoise * (0.20 + hot * 0.20);

el.generateBtn.classList.toggle('reactor-overload', hot > 0.70);
el.generateBtn.style.setProperty('--overload', hot.toFixed(3));
el.generateBtn.style.setProperty('--jitter', (_glowNoise * hot).toFixed(3));

// petit "spark" rare (comme un arc électrique), uniquement très chaud
const spark = (hot > 0.75 && Math.random() < (0.03 * hot)) ? (0.6 + Math.random() * 0.9) : 0;

    // 💡 Intensité & spread avec “analog wobble”
    const spreadBase = 12 + energy * 35;
    const spread = spreadBase * (1 + breatheAmt + _glowNoise * (0.08 + hot * 0.18) + spark * 0.10);

    const alphaInnerBase = 0.35 + energy * 0.4;
    const alphaOuterBase = 0.15 + energy * 0.25;

    // alpha bouge un peu, mais surtout en zone danger
    const alphaInner = clamp01(alphaInnerBase + breatheAmt * 0.30 + (_glowNoise * 0.16 + spark * 0.18) * hot);
    const alphaOuter = clamp01(alphaOuterBase + breatheAmt * 0.20 + (_glowNoise * 0.11 + spark * 0.10) * hot);

    // ✨ Glow multi-couches (réacteur)
    el.generateBtn.style.boxShadow = `
      0 0 ${spread * 0.4}px rgba(${finalR},${finalG},${finalB},${alphaInner}),
      0 0 ${spread}px rgba(${finalR},${finalG},${finalB},${alphaOuter}),
      0 0 ${spread * 1.8}px rgba(${finalR},${finalG},${finalB},${alphaOuter * 0.6}),
      0 0 ${spread * 3.2}px rgba(${finalR},${finalG},${finalB},${(alphaOuter * 0.35) * (0.4 + 0.6 * hot)})
    `;

    // coupe l’animation si vraiment tout est à zéro (économie)
    if (energy < 0.001) {
      _glowRAF = 0;
      return;
    }
    _glowRAF = requestAnimationFrame(tick);
  };

  _glowRAF = requestAnimationFrame(tick);
}
  // ===== INITIALISATION =====

// ── EMBED SYSTEM (simple) ───────────────────────────────────────────────
const MG_EMBED_KEY = 'acid_mg_embed';

const loadEmbeds = () => {
  try {
    const saved = localStorage.getItem(MG_EMBED_KEY);
    if (saved) {
      const d = JSON.parse(saved);
      state.embedEnabled = d.enabled !== false;
      state.embedInput   = '';
    }
  } catch (_) {}
};

const saveEmbeds = () => {
  try {
    localStorage.setItem(MG_EMBED_KEY, JSON.stringify({
      enabled: state.embedEnabled,
      name:    state.embedInput
    }));
  } catch (_) {}
};

const getActiveEmbedLine = (buildType = 'random') => {
  // In precise graft mode, use pg embed system
  if (wizard && wizard.mode === 'precise') return getPgEmbedLine?.() || null;
  // Instant build: typed input wins, then flagged embeds
  return getInstantEmbedLine?.(buildType) || null;
};

const bindEmbed = () => {
  el.embedEnabled?.addEventListener('change', () => {
    state.embedEnabled = !!el.embedEnabled.checked;
    if (el.embedInput) el.embedInput.disabled = !state.embedEnabled;
    saveEmbeds();
  });
  el.embedInput?.addEventListener('input', () => {
    state.embedInput = el.embedInput.value;
    saveEmbeds();
  });
  // init disabled state
  if (el.embedInput) el.embedInput.disabled = !state.embedEnabled;
};

const renderSavedEmbedList = () => {}; // no-op, kept for call compatibility

// ── PROMPT OUTPUT RENDERER (coloured blocks) ─────────────────────────────
// MG prompt blocks in order:
//   0: embed          — cyan        #7de8e8
//   1: base + rating  — violet      #c0a8ff
//   2: appearance     — teal        #7dc4a8
//   3: face details   — rose        #e07898
//   4: body details   — amber       #e0c070
//   5: pose + mood    — sky         #78b8e0
//   6: segments       — dim white   #a0b0c0
//   7: environment    — green       #90d090

const MG_BLOCK_COLORS = [
  '#7de8e8',  // embed
  '#c0a8ff',  // base/rating/tone
  '#7dc4a8',  // appearance/outfit
  '#e07898',  // face
  '#e0c070',  // body
  '#78b8e0',  // pose/mood/cine
  '#a0b0c0',  // segments (dim — internal tags)
  '#90d090',  // environment/bg
];

const renderPromptOutput = (rawPrompt) => {
  if (el.output) el.output.value = rawPrompt || '';

  const display = el.outputDisplay;
  if (!display) return;

  if (!rawPrompt) {
    display.innerHTML = '<span class="mg-prompt-placeholder">// waiting for generation...</span>';
    return;
  }

  // Split on block separators: newlines that aren't inside segment tags
  const lines = rawPrompt.split('\n');

  // Group lines into semantic blocks
  // Heuristic: empty lines separate blocks, segment lines stay dim
  let blockIdx = 0;
  let prevEmpty = false;

  const html = lines.map(line => {
    const trimmed = line.trim();
    if (!trimmed) {
      prevEmpty = true;
      return '<br/>';
    }

    if (prevEmpty) { blockIdx = Math.min(blockIdx + 1, MG_BLOCK_COLORS.length - 1); }
    prevEmpty = false;

    const color = MG_BLOCK_COLORS[blockIdx];

    // Segment lines — always dim
    const isSegment = trimmed.startsWith('<segment:') || trimmed.startsWith('<embed:');
    const lineColor = isSegment ? '#607070' : color;

    const tags = trimmed.split(',').map(t => t.trim()).filter(Boolean);
    const tagSpans = tags.map(t =>
      `<span class="mg-tag" style="color:${lineColor};">${escapeHtml(t)}</span>`
    ).join('<span class="mg-comma">, </span>');

    return `<span class="mg-block-line">${tagSpans}</span>`;
  }).join('\n');

  display.innerHTML = html;
};

const escapeHtml = (str) => String(str || '')
  .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
  .replace(/"/g,'&quot;').replace(/'/g,'&#039;');

  const init = async () => {
    loadAudioPreference();
    initElements();
    initClothesThemeMode();
    initViewStyles();
    bindTabs();
    bindSliders();
    bindButtons();
    bindModuleDropdown();

    updateSliders();
    updateGenerateGlow();
    setTab('gen');

    state.registry = await loadRegistry();
    renderModuleMenu(state.registry);
    await setActiveModule(state.activeModuleId);
    closeModuleMenu();
    renderHistory();

    // Wizard init — deferred so all const declarations are initialized
    setTimeout(initWizard, 0);

    // PG themes sync after data load
    setTimeout(() => {
      buildAppearanceFields();
      buildSceneFields();
    }, 800);

    initAudio();
    applyAudioState();

    document.addEventListener('click', enableAudio, { once: true });
    document.addEventListener('keydown', enableAudio, { once: true });
    document.addEventListener('touchstart', enableAudio, { once: true });

    console.log('🎵 Audio ready', { audioEnabled });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

// =====================================================
// ENGINE REGISTRY (optional convenience)
// COPY NOTE: If you copy an engine block to another module,
// also copy the UTILITY CORE block it depends on (listed at
// the top of each engine block).
// =====================================================

/* ===== FASHION ENGINE (COPY BLOCK) =====
   COPY WITH:
   - UTILITY CORE (pick, pickByWeight, pickWeighted, clamp01, randInt, inferTechTier, TECH_TIER_BY_THEME)
   - DB: clothing_system_v2.json (loaded into state.data.clothing_system_v2)
   - buildOutfitSystemV3 (this function)
*/
const FashionEngine = { buildOutfitSystemV3 };

/* ===== ELDRITCH ENGINE (COPY BLOCK) =====
   COPY WITH:
   - UTILITY CORE (pick, pickByWeight, pickWeighted, clamp01, randInt, inferTechTier, TECH_TIER_BY_THEME)
   - DB: eldritch.json (loaded into state.data.eldritch)
   - buildEldritchCorruption (this function)
*/
const EldritchEngine = { buildEldritchCorruption };

/* ===== BACKGROUND ENGINE V2 (COPY BLOCK) =====
   COPY WITH:
   - UTILITY CORE (pick, pickByWeight, pickWeighted, clamp01, randInt)
   - DB: background_v2.json (loaded into state.data.backgroundV2)
   - buildBackgroundV2Tags (this function)
*/
const BackgroundEngineV2 = { buildBackgroundV2Tags };

const Engines = {
  fashion: FashionEngine,
  eldritch: EldritchEngine,
  backgroundV2: BackgroundEngineV2
};

// Expose for debugging in devtools (does not affect generation)
window.ACID_Engines = Engines;

// ═══════════════════════════════════════════════════════════════════
// WIZARD — MODE SELECT + PRECISE GRAFT
// ═══════════════════════════════════════════════════════════════════

// ── WIZARD STATE ────────────────────────────────────────────────────
const wizard = {
  mode: 'select',       // 'select' | 'instant' | 'precise'
  currentStep: 'dna',  // dna | scan | appearance | outfit | scene | output
  dnaBase: null,        // selected DNA base id
  dnaOutline: null,     // 'human' | 'equine' | 'serpent' | 'spider'
  corruptionPct: 0,
  activeZone: null,
  zoneSelections: {     // what user picked per zone
    head: {}, torso: {}, arms: {}, lower: {}, tail: {}
  },
  pgEmbeds: [],
  pgSavedEmbeds: [],
  sceneSelections: {},
  pgLockedCharacter: null,
  pgIsLocked: false,
};

// ── DNA BASE CONFIG ──────────────────────────────────────────────────
const DNA_OUTLINE_MAP = {
  human:    'human',
  feline:   'human',
  canine:   'human',
  avian:    'human',
  insectoid:'human',
  eldritch: 'human',
  equine:   'equine',
  lamia:    'serpent',
  aquatic:  'serpent',
  arachne:  'spider',
};

// DNA_PRESETS: per-base presets applied to wizard.zoneSelections on DNA selection
// Keys match ZONE_FIELDS field keys. 'null' = no tag (skip), absent = left random
const DNA_PRESETS = {
  feline: {
    // head
    ears: 'cat_ears', snouts_muzzles: null, jaw_types: 'feline_jaw',
    eye_shapes: 'slanted_eyes', pupil_types: 'slit_pupils',
    // other
    tails: 'cat_tail',
    // legs
    foot_types: 'paws', leg_types: 'digitigrade_legs',
    // skin/fur
    fur_colors: 'tabby_fur',
  },
  canine: {
    ears: 'dog_ears', snouts_muzzles: 'canine_muzzle', jaw_types: 'canine_jaw',
    eye_shapes: 'round_eyes',
    tails: 'dog_tail',
    foot_types: 'paws', leg_types: 'digitigrade_legs',
    fur_colors: 'golden_fur',
  },
  avian: {
    ears: null, snouts_muzzles: 'bird_beak', jaw_types: null,
    eye_shapes: 'avian_eyes', pupil_types: 'round_pupils',
    tails: null,
    back: 'feathered_wings',
    foot_types: 'bird_feet', leg_types: 'digitigrade_legs',
    feather_colors: 'iridescent_feathers',
  },
  insectoid: {
    eye_shapes: 'compound_eyes', pupil_types: null,
    snouts_muzzles: 'mandibles', jaw_types: 'insect_mandibles',
    extra_limbs: 'extra_arms_insect',
    back: 'insect_wings',
    foot_types: 'insect_feet', leg_types: 'insectoid_legs',
    tails: null,
  },
  eldritch: {
    eye_shapes: 'multiple_eyes', eye_glow_styles: 'void_glow',
    snouts_muzzles: null, jaw_types: 'eldritch_jaw',
    extra_limbs: 'tentacle_appendages',
    tails: 'tentacle_tail',
    back: 'void_tendrils',
    leg_types: 'tentacle_lower_body',
  },
  equine: {
    ears: 'horse_ears', snouts_muzzles: 'horse_muzzle', jaw_types: null,
    lower_body_types: 'horse_lower_body',
    foot_types: 'hooves', leg_types: 'unguligrade_legs',
    fur_colors: 'chestnut_fur',
    tails: 'horse_tail',
  },
  lamia: {
    ears: null, snouts_muzzles: null, jaw_types: null,
    lower_body_types: 'serpent_lower_body',
    leg_types: 'serpentine_lower_body', foot_types: null,
    scale_colors: 'emerald_scales',
    tails: null,
  },
  aquatic: {
    ears: null, snouts_muzzles: null,
    lower_body_types: 'fish_lower_body',
    leg_types: 'mermaid_tail_lower', foot_types: null,
    scale_colors: 'ocean_scales',
    tails: null,
  },
  arachne: {
    ears: null, snouts_muzzles: 'spider_chelicerae', jaw_types: 'chelicerae',
    extra_limbs: 'spider_legs',
    lower_body_types: 'spider_lower_body',
    leg_types: 'arachnoid_legs',
    tails: null,
  },
};

// ── OUTLINE ZONE CONFIG (image-swap) ────────────────────────────────
const OUTLINE_ZONES = {
  human: {
    base: 'human_outline.png',
    zones: [
      { id:'head',  label:'HEAD',  glow:'human_head.png',
        pts:[[36,0],[64,0],[68,6],[67,28],[59,32],[41,32],[33,28],[32,6]] },
      { id:'torso', label:'TORSO', glow:'human_torso.png',
        pts:[[36,28],[64,28],[70,36],[76,56],[74,80],[62,86],[38,86],[26,80],[24,56],[30,36]] },
      { id:'arms',  label:'ARMS',  glow:'human_arms.png',
        pts:[[0,22],[36,22],[36,86],[26,86],[18,76],[4,72],[0,56]],
        pts2:[[64,22],[100,22],[100,56],[96,72],[82,76],[74,86],[64,86]] },
      { id:'legs',  label:'LEGS',  glow:'human_legs.png',
        pts:[[26,82],[74,82],[74,98],[68,128],[60,150],[40,150],[32,128],[26,98]] },
    ]
  },
  equine: {
    base: 'equine_outline.png',
    zones: [
      { id:'head',  label:'HEAD',  glow:'equine_head.png',
        pts:[[32,0],[58,0],[62,6],[60,24],[52,28],[36,28],[28,24],[28,6]] },
      { id:'torso', label:'TORSO', glow:'equine_torso.png',
        pts:[[34,24],[56,24],[62,32],[64,50],[58,56],[34,56],[22,50],[24,32]] },
      { id:'arms',  label:'ARMS',  glow:'equine_arms.png',
        pts:[[0,22],[30,22],[30,54],[18,56],[10,70],[2,66],[0,48]],
        pts2:[[60,22],[86,22],[100,48],[98,66],[88,70],[80,56],[70,54],[70,22]] },
      { id:'lower', label:'HORSE BODY', glow:'equine_legs.png',
        pts:[[2,52],[98,52],[100,66],[98,94],[86,112],[66,120],[50,122],[34,120],[14,112],[2,94],[0,66]] },
      { id:'tail',  label:'TAIL',  glow:'equine_tail.png',
        pts:[[62,44],[100,44],[100,68],[96,100],[80,108],[62,92],[60,68]] },
    ]
  },
  serpent: {
    base: 'serpent_outline.png',
    zones: [
      { id:'head',  label:'HEAD',  glow:'serpent_head.png',
        pts:[[33,0],[67,0],[70,6],[68,24],[60,28],[40,28],[30,24],[30,6]] },
      { id:'torso', label:'TORSO', glow:'serpent_torso.png',
        pts:[[38,22],[62,22],[68,30],[70,46],[62,54],[38,54],[30,46],[32,30]] },
      { id:'arms',  label:'ARMS',  glow:'serpent_arms.png',
        pts:[[0,20],[32,20],[32,56],[20,58],[8,72],[2,68],[0,44]],
        pts2:[[68,20],[100,20],[100,44],[98,68],[92,72],[80,56],[68,56]] },
      { id:'lower', label:'SERPENT BODY', glow:'serpent_lower.png',
        pts:[[32,50],[90,50],[96,62],[96,78],[90,96],[76,112],[60,122],[50,126],[40,124],[24,116],[10,100],[6,82],[8,64],[32,56]] },
    ]
  },
  spider: {
    base: 'spider_outline.png',
    zones: [
      { id:'head',  label:'HEAD',  glow:'spider_head.png',
        pts:[[33,0],[67,0],[70,6],[68,22],[60,26],[40,26],[30,22],[30,6]] },
      { id:'torso', label:'TORSO', glow:'spider_torso.png',
        pts:[[38,20],[62,20],[70,28],[72,46],[64,54],[36,54],[28,46],[30,28]] },
      { id:'arms',  label:'ARMS',  glow:'spider_arms.png',
        pts:[[0,18],[34,18],[34,52],[24,54],[10,68],[2,64],[0,42]],
        pts2:[[66,18],[100,18],[100,42],[98,64],[90,68],[76,54],[66,52]] },
      { id:'lower', label:'SPIDER BODY + LEGS', glow:'spider_legs.png',
        pts:[[0,50],[100,50],[100,100],[80,120],[50,128],[20,120],[0,100]] },
    ]
  },
};

// ── ZONE → PANEL FIELDS ─────────────────────────────────────────────
// Each zone maps to DB keys (fetched from state.data)
// Zone fields — each entry: { key, label, src }
// src: which DB to pull from (matches getPoolByKey logic)
const ZONE_FIELDS = {
  head: [
    { key: 'face_shapes',     label: 'FACE SHAPE',    src: 'appearance_face' },
    { key: 'eye_shapes',      label: 'EYE SHAPE',     src: 'appearance_face' },
    { key: 'eye_colors',      label: 'EYE COLOR',     src: 'appearance_face' },
    { key: 'pupil_types',     label: 'PUPILS',        src: 'appearance_face' },
    { key: 'eye_glow_styles', label: 'EYE GLOW',      src: 'appearance_face' },
    { key: 'snouts_muzzles',  label: 'SNOUT / MUZZLE',src: 'facial_features' },
    { key: 'jaw_types',       label: 'JAW TYPE',      src: 'facial_features' },
    { key: 'teeth_types',     label: 'TEETH',         src: 'appearance_face' },
    { key: 'special_face_features', label: 'SPECIAL FACE', src: 'appearance_face' },
    { key: 'ears',            label: 'EARS',          src: 'body_parts' },
    { key: 'horns_antlers',   label: 'HORNS',         src: 'body_parts' },
    { key: 'hair_styles',     label: 'HAIR STYLE',    src: 'hair' },
    { key: 'hair_colors',     label: 'HAIR COLOR',    src: 'hair' },
  ],
  torso: [
    { key: 'build',            label: 'BUILD',         src: 'appearance_body' },
    { key: 'height',           label: 'HEIGHT',        src: 'appearance_body' },
    { key: 'chest_sizes',      label: 'CHEST SIZE',    src: 'appearance_body' },
    { key: 'waist_types',      label: 'WAIST',         src: 'appearance_body' },
    { key: 'hip_types',        label: 'HIPS',          src: 'appearance_body' },
    { key: 'shoulder_types',   label: 'SHOULDERS',     src: 'appearance_body' },
    { key: 'stomach_types',    label: 'STOMACH',       src: 'appearance_body' },
    { key: 'body_modifications',label:'BODY MODS',     src: 'body_parts' },
    { key: 'overall_silhouette',label:'SILHOUETTE',    src: 'appearance_body' },
  ],
  arms: [
    { key: 'arm_types',    label: 'ARM TYPE',    src: 'appearance_body' },
    { key: 'extra_limbs',  label: 'EXTRA LIMBS', src: 'body_parts' },
    { key: 'hand_types',   label: 'HAND TYPE',   src: 'appearance_body' },
    { key: 'finger_types', label: 'FINGERS',     src: 'wizard' },
    { key: 'claw_types',   label: 'CLAWS',       src: 'wizard' },
  ],
  legs: [
    // Morphological leg structure (not descriptive adjectives)
    { key: 'leg_types',   label: 'LEG STRUCTURE', src: 'wizard' },
    { key: 'thigh_types', label: 'THIGHS',        src: 'appearance_body' },
    // Morphological foot types (hooves, talons, paws, etc.)
    { key: 'foot_types',  label: 'FOOT TYPE',     src: 'wizard' },
  ],
  lower: [
    { key: 'lower_body_types', label: 'LOWER BODY', src: 'wizard' },
    { key: 'scale_colors',     label: 'SCALE COLOR', src: 'body_parts' },
    { key: 'fur_colors',       label: 'FUR COLOR',   src: 'body_parts' },
    { key: 'feather_colors',   label: 'FEATHERS',    src: 'body_parts' },
  ],
  tail: [
    { key: 'tails', label: 'TAIL TYPE', src: 'body_parts' },
  ],
  other: [
    // Tail lives here for humanoid bases (where there's no dedicated TAIL zone)
    { key: 'tails',            label: 'TAIL',          src: 'wizard_other' },
    { key: 'back',             label: 'BACK / WINGS',  src: 'wizard_other' },
    { key: 'race_sensitive_body_features', label: 'RACE FEATURES', src: 'appearance_body' },
    { key: 'skin_textures',    label: 'SKIN TEXTURE',  src: 'wizard' },
    { key: 'skin_colors',      label: 'SKIN COLOR',    src: 'wizard' },
    { key: 'skin_markings',    label: 'MARKINGS',      src: 'wizard' },
    { key: 'posture',          label: 'POSTURE',        src: 'appearance_body' },
    { key: 'movement_style',   label: 'MOVEMENT',       src: 'appearance_body' },
  ],
};

// ── APPEARANCE FIELDS ────────────────────────────────────────────────
const APPEARANCE_FIELDS = [
  { key: 'skin_textures',  label: 'SKIN TEXTURE' },
  { key: 'skin_colors',    label: 'SKIN COLOR' },
  { key: 'skin_markings',  label: 'MARKINGS' },
  { key: 'hair_styles',    label: 'HAIR STYLE' },
  { key: 'hair_colors',    label: 'HAIR COLOR' },
  { key: 'eye_colors',     label: 'EYE COLOR' },
  { key: 'tails',          label: 'TAIL' },
  { key: 'wings',          label: 'WINGS' },
];

// ── SCENE FIELDS ─────────────────────────────────────────────────────
const SCENE_FIELDS = [
  { key: 'poses',       label: 'POSE',       src: 'scene' },
  { key: 'expressions', label: 'EXPRESSION', src: 'scene' },
  { key: 'camera',      label: 'CAMERA',     src: 'scene' },
];

// ── CORRUPTION LABELS ────────────────────────────────────────────────
const getCorruptionLabel = (pct) => {
  if (pct === 0)   return 'PURE';
  if (pct < 30)    return 'TAINTED';
  if (pct < 60)    return 'CORRUPTED';
  if (pct < 80)    return 'WARPED';
  if (pct < 100)   return 'ELDRITCH';
  return 'OVERDRIVE';
};

const getCorruptionState = (pct) => {
  if (pct < 10)   return '';
  if (pct < 30)   return 'low';
  if (pct < 60)   return 'mid';
  if (pct < 80)   return 'high';
  return 'overdrive';
};

// ── POINT-IN-POLYGON ────────────────────────────────────────────────
const pip = (pts, mx, my) => {
  let inside = false;
  for (let i=0, j=pts.length-1; i<pts.length; j=i++) {
    const [xi,yi]=pts[i], [xj,yj]=pts[j];
    if (((yi>my)!==(yj>my)) && (mx<(xj-xi)*(my-yi)/(yj-yi)+xi)) inside=!inside;
  }
  return inside;
};

// ── MODE SWITCHING ───────────────────────────────────────────────────
const setWizardMode = (mode) => {
  wizard.mode = mode;
  const app = document.getElementById('app');
  if (app) app.dataset.mode = mode;

  // Show/hide tabs — only in instant mode
  const tabs = document.getElementById('topTabs');
  if (tabs) tabs.style.display = (mode === 'instant') ? '' : 'none';
};

// ── DNA BASE SELECTION ───────────────────────────────────────────────
const initDnaGrid = () => {
  // Select ALL .dnaCard elements — both humanoid grid and hybrid grid
  const allCards = document.querySelectorAll('.dnaCard');
  if (!allCards.length) return;

  allCards.forEach(card => {
    card.addEventListener('click', () => {
      allCards.forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      wizard.dnaBase    = card.dataset.dna;
      wizard.dnaOutline = card.dataset.outline || DNA_OUTLINE_MAP[wizard.dnaBase] || 'human';
      // Apply DNA preset — pre-populate zone selections with archetype-appropriate tags
      wizard.zoneSelections = {};
      wizard.manualFields = new Set(); // Reset manual tracking on new DNA
      const preset = DNA_PRESETS[wizard.dnaBase] || {};
      for (const [fieldKey, val] of Object.entries(preset)) {
        if (val === null) continue; // null = explicitly no tag for this field
        // Find which zone owns this field key
        for (const [zoneId, fields] of Object.entries(ZONE_FIELDS)) {
          const f = fields.find(f => f.key === fieldKey);
          if (f) {
            if (!wizard.zoneSelections[zoneId]) wizard.zoneSelections[zoneId] = {};
            wizard.zoneSelections[zoneId][fieldKey] = val;
            break;
          }
        }
      }
      const btn = document.getElementById('dnaContinue');
      if (btn) btn.disabled = false;
    });
  });

  const btn = document.getElementById('dnaContinue');
  if (btn) {
    btn.addEventListener('click', () => {
      if (!wizard.dnaBase) return;
      buildScanStep(wizard.dnaOutline);
      navigatePgStep('scan');
    });
  }
};

// ── BODY SCAN SETUP ──────────────────────────────────────────────────
const ZONE_ICONS = {
  head:  { icon: '◉', label: 'HEAD' },
  torso: { icon: '▣', label: 'TORSO' },
  arms:  { icon: '⟨⟩', label: 'ARMS' },
  legs:  { icon: '↕',  label: 'LEGS' },
  lower: { icon: '▽',  label: 'LOWER' },
  tail:  { icon: '〜', label: 'TAIL' },
  other: { icon: '⋯',  label: 'OTHER' },
};

const buildScanStep = (outlineKey) => {
  const cfg = OUTLINE_ZONES[outlineKey];
  if (!cfg) return;

  const assetPath = './data/assets/';

  // Set base image
  const imgBase = document.getElementById('scanImgBase');
  if (imgBase) imgBase.src = assetPath + cfg.base;

  const labelEl = document.getElementById('scanDnaLabel');
  if (labelEl) labelEl.textContent = (wizard.dnaBase || outlineKey).toUpperCase() + ' BASE';

  // Glow image map
  const glowMap = {
    head:  document.getElementById('glowHead'),
    torso: document.getElementById('glowTorso'),
    arms:  document.getElementById('glowArms'),
    lower: document.getElementById('glowLower'),
    legs:  document.getElementById('glowLower'), // human uses 'legs', others use 'lower' — same img element
    tail:  document.getElementById('glowTail'),
  };
  // Reset unique img elements only (legs and lower share glowLower)
  [...new Set(Object.values(glowMap))].forEach(g => { if (g) { g.src=''; g.classList.remove('visible','active-zone'); } });
  cfg.zones.forEach(z => { const g = glowMap[z.id]; if (g) g.src = assetPath + z.glow; });

  // Split zones: left and right columns
  const leftIds  = ['head', 'torso', 'arms'];
  const rightIds = ['legs', 'lower', 'tail', 'other'];

  const buildButtons = (containerId, ids) => {
    const col = document.getElementById(containerId);
    if (!col) return;
    col.innerHTML = '';
    const zonesHere = cfg.zones.filter(z => ids.includes(z.id));
    zonesHere.forEach(zone => {
      const meta = ZONE_ICONS[zone.id] || { icon: '◈', label: zone.label };
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'zoneBtn';
      btn.dataset.zone = zone.id;
      btn.innerHTML = `
        <span class="zoneBtn-icon">${meta.icon}</span>
        <span>${meta.label}</span>
        <span class="zoneBtn-dot"></span>
      `;

      btn.addEventListener('mouseenter', () => {
        const g = glowMap[zone.id];
        if (g && wizard.activeZone !== zone.id) g.classList.add('visible');
        btn.classList.add('hovered');
      });
      btn.addEventListener('mouseleave', () => {
        const g = glowMap[zone.id];
        if (g && wizard.activeZone !== zone.id) g.classList.remove('visible');
        btn.classList.remove('hovered');
      });
      btn.addEventListener('click', () => {
        openZonePopup(zone, glowMap, btn);
      });

      col.appendChild(btn);
    });
  };

  buildButtons('scanBtnsLeft',  leftIds);
  buildButtons('scanBtnsRight', rightIds);

  // Close popup on outside click
  const scanPanel = document.querySelector('.pgStep-panel[data-step-panel="scan"]');
  scanPanel && (scanPanel.onclick = (e) => {
    if (!e.target.closest('.zonePopup') && !e.target.closest('.zoneBtn')) {
      closeZonePopup(glowMap);
    }
  });
};

const openZonePopup = (zone, glowMap, triggerBtn) => {
  // Deactivate previous zone glow + button
  if (wizard.activeZone && wizard.activeZone !== zone.id) {
    const prev = glowMap[wizard.activeZone];
    if (prev) prev.classList.remove('visible', 'active-zone');
    document.querySelectorAll('.zoneBtn.active').forEach(b => b.classList.remove('active'));
  }
  wizard.activeZone = zone.id;
  const img = glowMap[zone.id];
  if (img) img.classList.add('visible', 'active-zone');
  if (triggerBtn) triggerBtn.classList.add('active');

  // Populate popup
  const popup  = document.getElementById('zonePopup');
  const title  = document.getElementById('zonePopupTitle');
  const fields = document.getElementById('zonePopupFields');
  if (!popup || !fields) return;

  title.textContent = zone.label;
  fields.innerHTML = '';

  // Get fields for this zone from the pre-built selects
  const fieldMap = { head:'fieldsHead', torso:'fieldsTorso', arms:'fieldsArms', lower:'fieldsLower', tail:'fieldsTail' };
  const srcId = fieldMap[zone.id];
  // Build fresh
  const zoneFields = ZONE_FIELDS[zone.id] || [];
  if (!zoneFields.length) {
    const empty = document.createElement('div');
    empty.style.cssText = 'color:rgba(0,255,200,0.3);font-size:9px;padding:8px;';
    empty.textContent = 'No options for this zone';
    fields.appendChild(empty);
  }

  zoneFields.forEach(field => {
    const pool = getPoolByKey(field.key, field.src, zone.id);

    const row = document.createElement('div');
    row.className = 'scanFieldRow';

    const lbl = document.createElement('div');
    lbl.className = 'scanFieldLabel';
    lbl.textContent = field.label + (pool.length ? '' : ' (no data)');

    const sel = document.createElement('select');
    sel.className = 'scanFieldSelect';
    sel.dataset.zone = zone.id;
    sel.dataset.key  = field.key;

    const opt0 = document.createElement('option');
    opt0.value = ''; opt0.textContent = '— RANDOM —';
    sel.appendChild(opt0);

    pool.forEach(item => {
      const opt = document.createElement('option');
      let val = '', display = '';
      if (typeof item === 'string') { val = item; display = item; }
      else { val = item.text || item.TEXT || item.name || item.tag || item.value || ''; display = val; }
      if (!val) return;
      opt.value = val;
      opt.textContent = display.replace(/_/g, ' ').replace(/(?:^|\s)\S/g, c => c.toUpperCase());
      if (wizard.zoneSelections[zone.id]?.[field.key] === val) opt.selected = true;
      sel.appendChild(opt);
    });

    sel.addEventListener('change', () => {
      if (!wizard.zoneSelections[zone.id]) wizard.zoneSelections[zone.id] = {};
      wizard.zoneSelections[zone.id][field.key] = sel.value || null;
      // Mark as manually set (locks it from reroll in review step)
      if (!wizard.manualFields) wizard.manualFields = new Set();
      if (sel.value) {
        wizard.manualFields.add(`${zone.id}.${field.key}`);
      } else {
        wizard.manualFields.delete(`${zone.id}.${field.key}`);
      }
      // Mark button as configured
      const zBtn = document.querySelector(`.zoneBtn[data-zone="${zone.id}"]`);
      if (zBtn) {
        const hasAny = Object.values(wizard.zoneSelections[zone.id]).some(v => v);
        zBtn.classList.toggle('configured', hasAny);
      }
    });

    row.appendChild(lbl);
    row.appendChild(sel);
    fields.appendChild(row);
  });

  popup.hidden = false;

  // Close button
  document.getElementById('zonePopupClose').onclick = () => closeZonePopup(glowMap);
};

const closeZonePopup = (glowMap) => {
  const popup = document.getElementById('zonePopup');
  if (popup) popup.hidden = true;
  document.querySelectorAll('.zoneBtn.active').forEach(b => b.classList.remove('active'));
  if (wizard.activeZone) {
    const img = glowMap?.[wizard.activeZone];
    if (img) img.classList.remove('visible', 'active-zone');
    wizard.activeZone = null;
  }
};

const showScanZoneLabel = () => {};
const hideScanZoneLabel = () => {};
const openZonePanel = () => {};

const buildZonePanelFields = (zoneId) => {
  const fieldMap = { head:'fieldsHead', torso:'fieldsTorso', arms:'fieldsArms', lower:'fieldsLower', tail:'fieldsTail' };
  const containerId = fieldMap[zoneId];
  if (!containerId) return;
  const container = document.getElementById(containerId);
  if (!container || container.children.length > 0) return; // already built

  const fields = ZONE_FIELDS[zoneId] || [];
  fields.forEach(field => {
    const row = document.createElement('div');
    row.className = 'scanFieldRow';

    const lbl = document.createElement('div');
    lbl.className = 'scanFieldLabel';
    lbl.textContent = field.label;

    const sel = document.createElement('select');
    sel.className = 'scanFieldSelect';
    sel.dataset.zone = zoneId;
    sel.dataset.key = field.key;

    // Populate from state.data
    const opt0 = document.createElement('option');
    opt0.value = '';
    opt0.textContent = '— RANDOM —';
    sel.appendChild(opt0);

    const pool = getPoolByKey(field.key, field.src, zone.id);
    pool.forEach(item => {
      const opt = document.createElement('option');
      let val = '', label = '';
      if (typeof item === 'string') {
        val = item; label = item;
      } else if (item.TEXT) {
        val = item.TEXT; label = item.TEXT;
      } else {
        val = item.name || item.tag || item.value || '';
        label = val;
      }
      if (!val) return;
      opt.value = val;
      opt.textContent = label.replace(/_/g,' ');
      sel.appendChild(opt);
    });

    sel.addEventListener('change', () => {
      if (!wizard.zoneSelections[zoneId]) wizard.zoneSelections[zoneId] = {};
      wizard.zoneSelections[zoneId][field.key] = sel.value || null;
    });

    row.appendChild(lbl);
    row.appendChild(sel);
    container.appendChild(row);
  });
};

// Helper: get pool array from nested state.data by key
const getPoolByKey = (key, src, zone) => {
  const d = state.data;
  // wizard_other = d.wizard.other (explicit for other zone)
  if (src === 'wizard_other' && d.wizard?.other?.[key]) return d.wizard.other[key];
  // Try wizard_data zone-based
  if (zone && d.wizard?.[zone]?.[key]) return d.wizard[zone][key];
  // Search all wizard zones
  if (d.wizard) {
    for (const z of Object.values(d.wizard)) {
      if (z[key]) return z[key];
    }
  }
  // Fallback to legacy DBs
  if (d.facial_features?.[key]) return d.facial_features[key];
  if (d.body_parts?.[key])      return d.body_parts[key];
  if (d.hair?.[key])            return d.hair[key];
  if (key === 'eye_colors')     return d.eye_colors?.eye_colors || [];
  if (key === 'hair_styles')    return d.hair?.hair_styles || [];
  if (key === 'hair_colors')    return d.hair?.hair_colors || [];
  if (key === 'poses')          return d.style?.pose_camera || [];
  if (key === 'expressions')    return d.style?.expressions || [];
  return [];
};


// ── CORRUPTION SLIDER (custom drag) ──────────────────────────────────
const initCorruptionSlider = () => {
  const track   = document.getElementById('corruptionTrack');
  const fill    = document.getElementById('corruptionFill');
  const thumb   = document.getElementById('corruptionThumb');
  const valEl   = document.getElementById('corruptionVal');
  const modeEl  = document.getElementById('corruptionMode');
  const hidden  = document.getElementById('corruptionSlider');
  const scanCtn = document.getElementById('scanContainer');
  if (!track || !thumb) return;

  const setPct = (pct) => {
    pct = Math.max(0, Math.min(100, Math.round(pct)));
    wizard.corruptionPct = pct;
    if (hidden) hidden.value = pct;
    if (fill)   fill.style.width = pct + '%';
    if (thumb)  thumb.style.left  = pct + '%';
    if (valEl)  {
      valEl.textContent = pct + '%';
      valEl.style.color = pct >= 80 ? '#ff4466' : pct >= 60 ? '#ff8844' : pct >= 30 ? '#ffcc44' : '';
    }
    if (modeEl) modeEl.textContent = getCorruptionLabel(pct);
    if (scanCtn) scanCtn.dataset.corruption = getCorruptionState(pct);
    const lvl = pct >= 80 ? 'overdrive' : pct >= 30 ? 'high' : '';
    track.dataset.pct = lvl;
  };

  // Drag logic
  let dragging = false;
  const getPct = (e) => {
    const rect = track.getBoundingClientRect();
    const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    return (x / rect.width) * 100;
  };

  thumb.addEventListener('mousedown', (e) => {
    dragging = true;
    thumb.classList.add('dragging');
    e.preventDefault();
  });
  track.addEventListener('click', (e) => {
    if (!dragging) setPct(getPct(e));
  });
  document.addEventListener('mousemove', (e) => {
    if (dragging) setPct(getPct(e));
  });
  document.addEventListener('mouseup', () => {
    if (dragging) { dragging = false; thumb.classList.remove('dragging'); }
  });
  // Touch support
  thumb.addEventListener('touchstart', (e) => { dragging = true; e.preventDefault(); }, { passive: false });
  document.addEventListener('touchmove', (e) => { if (dragging) setPct(getPct(e)); }, { passive: true });
  document.addEventListener('touchend', () => { dragging = false; });

  setPct(0); // init
};

// ── WIZARD STEP NAVIGATION ───────────────────────────────────────────
const navigatePgStep = (stepId) => {
  wizard.currentStep = stepId;

  // Update step buttons
  document.querySelectorAll('.pgStep').forEach(btn => {
    const s = btn.dataset.step;
    btn.classList.remove('active', 'done');
    if (s === stepId) {
      btn.classList.add('active');
      btn.disabled = false;
      btn.classList.remove('locked');
    } else if (isStepBefore(s, stepId)) {
      btn.disabled = false;
      btn.classList.remove('locked');
      btn.classList.add('done');
    }
  });

  // Update panels
  document.querySelectorAll('.pgStep-panel').forEach(panel => {
    panel.classList.toggle('active', panel.dataset.stepPanel === stepId);
  });

  // Update title
  const titles = {
    dna: 'DNA BASE', scan: 'BODY SCAN', review: 'REVIEW & REROLL',
    outfit: 'OUTFIT', scene: 'SCENE', output: 'OUTPUT'
  };
  const titleEl = document.getElementById('pgWorkspaceTitle');
  if (titleEl) titleEl.textContent = titles[stepId] || stepId.toUpperCase();

  // Lazy-init review step when first arriving
  if (stepId === 'review') {
    buildReviewStep();
  }
  // Lazy-init scene fields when first arriving at scene step
  if (stepId === 'scene') {
    buildSceneFields();
  }
  // If going to output, trigger generation
  if (stepId === 'output') {
    pgGenerate();
  }
};

const STEP_ORDER = ['dna','scan','review','outfit','scene','output'];
const isStepBefore = (a, b) => STEP_ORDER.indexOf(a) < STEP_ORDER.indexOf(b);

// ── PREV/NEXT BUTTONS ────────────────────────────────────────────────
const initPgNavButtons = () => {
  document.querySelectorAll('.pgNextBtn[data-target]').forEach(btn => {
    btn.addEventListener('click', () => navigatePgStep(btn.dataset.target));
  });
  document.querySelectorAll('.pgPrevBtn[data-target]').forEach(btn => {
    btn.addEventListener('click', () => navigatePgStep(btn.dataset.target));
  });
  document.querySelectorAll('.pgStep[data-step]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!btn.disabled) navigatePgStep(btn.dataset.step);
    });
  });
};

// ── APPEARANCE & SCENE FIELDS ────────────────────────────────────────
const buildAppearanceFields = () => {
  const container = document.getElementById('appearanceFields');
  if (!container || container.children.length > 0) return;
  buildFieldsGrid(container, APPEARANCE_FIELDS, 'appearance');
};


// ── REVIEW STEP ──────────────────────────────────────────────────────────
// Shows all zone selections at a glance. Random fields show resolved values
// with a per-field reroll button. Only manually-set fields are locked.

const REVIEW_ZONES_ORDER = ['head','torso','arms','legs','lower','tail','other'];

const buildReviewStep = () => {
  const container = document.getElementById('reviewContainer');
  if (!container) return;

  // Track which fields were manually set by user (vs preset / random)
  // We consider preset-applied fields as "preset" (rerollable) and
  // user-clicked popup selections as "manual" (locked from reroll)
  if (!wizard.manualFields) wizard.manualFields = new Set();

  const renderReview = () => {
    container.innerHTML = '';

    REVIEW_ZONES_ORDER.forEach(zoneId => {
      const fields = ZONE_FIELDS[zoneId];
      if (!fields || !fields.length) return;

      // Check if this zone has any relevance for current outline
      // (skip 'tail' zone for human outlines — it's in OTHER)
      const outline = wizard.dnaOutline || 'human';
      if (zoneId === 'tail' && outline === 'human') return;
      if (zoneId === 'lower' && outline === 'human') return;

      const section = document.createElement('div');
      section.className = 'reviewSection';
      section.innerHTML = `<div class="reviewZoneTitle">${ZONE_ICONS[zoneId]?.label || zoneId.toUpperCase()}</div>`;

      const grid = document.createElement('div');
      grid.className = 'reviewGrid';

      fields.forEach(field => {
        const currentVal = wizard.zoneSelections?.[zoneId]?.[field.key];
        const isManual   = wizard.manualFields?.has(`${zoneId}.${field.key}`);
        const isRandom   = !currentVal;

        // Resolve a display value — if random, pick one from pool
        let displayVal = currentVal;
        if (!displayVal) {
          const pool = getPoolByKey(field.key, field.src, zoneId);
          if (pool && pool.length) {
            const picked = pool[Math.floor(Math.random() * pool.length)];
            displayVal = picked?.text || picked || '';
            // Store the resolved random value so it goes into the prompt
            if (!wizard.zoneSelections[zoneId]) wizard.zoneSelections[zoneId] = {};
            wizard.zoneSelections[zoneId][field.key] = displayVal;
          }
        }

        const card = document.createElement('div');
        card.className = `reviewCard${isManual ? ' manual' : ' random'}`;
        card.innerHTML = `
          <div class="reviewCard-label">${field.label}</div>
          <div class="reviewCard-val">${(displayVal || '—').replace(/_/g,' ')}</div>
          ${!isManual ? `<button type="button" class="reviewReroll" data-zone="${zoneId}" data-key="${field.key}" title="Reroll">⟳</button>` : '<span class="reviewLock" title="Manually set">🔒</span>'}
        `;
        grid.appendChild(card);
      });

      section.appendChild(grid);
      container.appendChild(section);
    });

    // Reroll buttons
    container.querySelectorAll('.reviewReroll').forEach(btn => {
      btn.addEventListener('click', () => {
        const zoneId  = btn.dataset.zone;
        const fieldKey = btn.dataset.key;
        const field   = ZONE_FIELDS[zoneId]?.find(f => f.key === fieldKey);
        if (!field) return;
        const pool = getPoolByKey(fieldKey, field.src, zoneId);
        if (!pool || !pool.length) return;
        const picked  = pool[Math.floor(Math.random() * pool.length)];
        const val     = picked?.text || picked || '';
        if (!wizard.zoneSelections[zoneId]) wizard.zoneSelections[zoneId] = {};
        wizard.zoneSelections[zoneId][fieldKey] = val;
        renderReview(); // re-render
      });
    });

    // Reroll ALL random button
    const rerollAllBtn = document.getElementById('reviewRerollAll');
    if (rerollAllBtn) {
      rerollAllBtn.onclick = () => {
        REVIEW_ZONES_ORDER.forEach(zoneId => {
          const fields = ZONE_FIELDS[zoneId] || [];
          fields.forEach(field => {
            const isManual = wizard.manualFields?.has(`${zoneId}.${field.key}`);
            if (isManual) return; // don't touch manual
            const pool = getPoolByKey(field.key, field.src, zoneId);
            if (!pool || !pool.length) return;
            const picked = pool[Math.floor(Math.random() * pool.length)];
            const val = picked?.text || picked || '';
            if (!wizard.zoneSelections[zoneId]) wizard.zoneSelections[zoneId] = {};
            wizard.zoneSelections[zoneId][field.key] = val;
          });
        });
        renderReview();
      };
    }
  };

  renderReview();
};

const buildSceneFields = () => {
  if (!wizard.sceneSelections) wizard.sceneSelections = {};
  if (wizard._sceneBuilt) return; // already initialized

  // ── Data sources ─────────────────────────────────────────────────────
  // poses.json → state.data.pose.poses  { family: [{id, label, tags[], suggestive_tags:["sfw"|"ecchi"|...]}] }
  // expressions/backgrounds from wizard_data if available, else style.json fallback
  // poses.json has { poses: { family: [{id, label, tags[], suggestive_tags:[...]}] } }
  const rawPoses  = state.data.posesGraft?.poses || {};
  const exprData  = state.data.wizard?.scene?.expressions || state.data.style?.expressions?.map(e => ({ text: e.text || e })) || [];
  const bgData    = state.data.wizard?.scene?.backgrounds || {};

  const familySelect = document.getElementById('sceneFamilySelect');
  const poseSelect   = document.getElementById('scenePoseSelect');
  const exprSelect   = document.getElementById('sceneExprSelect');
  const bgThemeSel   = document.getElementById('sceneBgThemeSelect');
  const bgSelect     = document.getElementById('sceneBgSelect');
  if (!familySelect || !poseSelect) return;

  // ── Level from suggestive_tags (poses.json uses array, we take [0]) ──
  const getPoseLevel = (p) => (p.suggestive_tags?.[0] || 'sfw').toLowerCase();

  // ── Active levels (independent toggles) ─────────────────────────────
  const activeLevels = new Set(['sfw', 'ecchi']);

  const isAllowed = (p) => activeLevels.has(getPoseLevel(p));

  // ── Populate families ────────────────────────────────────────────────
  const populateFamilies = () => {
    const saved = familySelect.value;
    familySelect.innerHTML = '<option value="">— ALL FAMILIES —</option>';
    Object.entries(rawPoses).forEach(([fam, poses]) => {
      if (!Array.isArray(poses) || !poses.some(p => isAllowed(p))) return;
      const opt = document.createElement('option');
      opt.value = fam;
      opt.textContent = fam.charAt(0).toUpperCase() + fam.slice(1).replace(/_/g,' ');
      familySelect.appendChild(opt);
    });
    familySelect.value = saved || (wizard.sceneSelections.family || '');
    populatePoses();
  };

  // ── Populate poses from selected family ──────────────────────────────
  const populatePoses = () => {
    const saved = poseSelect.value;
    poseSelect.innerHTML = '<option value="">— RANDOM —</option>';
    const fam = familySelect.value;
    const entries = fam
      ? [[fam, rawPoses[fam] || []]]
      : Object.entries(rawPoses);

    entries.forEach(([, poses]) => {
      (Array.isArray(poses) ? poses : []).filter(p => isAllowed(p)).forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = p.label || p.id;
        poseSelect.appendChild(opt);
      });
    });
    poseSelect.value = saved || (wizard.sceneSelections.poses || '');
  };

  // ── Toggles ──────────────────────────────────────────────────────────
  document.querySelectorAll('.sceneToggle').forEach(btn => {
    btn.classList.toggle('active', activeLevels.has(btn.dataset.thresh));
    btn.addEventListener('click', () => {
      const t = btn.dataset.thresh;
      if (activeLevels.has(t)) {
        if (activeLevels.size > 1) { activeLevels.delete(t); btn.classList.remove('active'); }
      } else {
        activeLevels.add(t); btn.classList.add('active');
      }
      populateFamilies();
    });
  });

  // ── Family select ────────────────────────────────────────────────────
  familySelect.addEventListener('change', () => {
    wizard.sceneSelections.family = familySelect.value || null;
    populatePoses();
  });
  poseSelect.addEventListener('change', () => {
    wizard.sceneSelections.poses = poseSelect.value || null;
  });


  // ── Expression ───────────────────────────────────────────────────────
  if (exprSelect) {
    exprSelect.innerHTML = '<option value="">— RANDOM —</option>';
    exprData.forEach(item => {
      const text = item.text || item;
      if (!text) return;
      const opt = document.createElement('option');
      opt.value = text;
      opt.textContent = text.replace(/_/g,' ').replace(/(?:^|\s)\S/g, c => c.toUpperCase());
      exprSelect.appendChild(opt);
    });
    if (wizard.sceneSelections.expressions) exprSelect.value = wizard.sceneSelections.expressions;
    exprSelect.addEventListener('change', () => { wizard.sceneSelections.expressions = exprSelect.value || null; });
  }

  // ── Background ───────────────────────────────────────────────────────
  if (bgThemeSel && bgSelect) {
    const populateBgLocs = () => {
      bgSelect.innerHTML = '<option value="">— RANDOM —</option>';
      const theme = bgThemeSel.value;
      const locs = theme ? (bgData[theme] || []) : Object.values(bgData).flat();
      locs.forEach(loc => {
        const opt = document.createElement('option');
        opt.value = loc;
        opt.textContent = loc.replace(/_/g,' ').replace(/(?:^|\s)\S/g, c => c.toUpperCase());
        bgSelect.appendChild(opt);
      });
      if (wizard.sceneSelections.background) bgSelect.value = wizard.sceneSelections.background;
    };

    bgThemeSel.innerHTML = '<option value="">— RANDOM —</option>';
    Object.keys(bgData).forEach(theme => {
      const opt = document.createElement('option');
      opt.value = theme;
      opt.textContent = theme.replace(/_/g,' ');
      bgThemeSel.appendChild(opt);
    });
    if (wizard.sceneSelections.bgTheme) bgThemeSel.value = wizard.sceneSelections.bgTheme;
    bgThemeSel.addEventListener('change', () => {
      wizard.sceneSelections.bgTheme = bgThemeSel.value || null;
      populateBgLocs();
    });
    bgSelect.addEventListener('change', () => { wizard.sceneSelections.background = bgSelect.value || null; });
    populateBgLocs();
  }

  // ── Initial population ───────────────────────────────────────────────
  populateFamilies();
  wizard._sceneBuilt = true;
};



const buildFieldsGrid = (container, fields, section) => {
  fields.forEach(field => {
    const div = document.createElement('div');
    div.className = 'pgField';

    const lbl = document.createElement('div');
    lbl.className = 'pgFieldLabel';
    lbl.textContent = field.label;

    const sel = document.createElement('select');
    sel.className = 'pgFieldSelect';
    sel.dataset.section = section;
    sel.dataset.key = field.key;

    const opt0 = document.createElement('option');
    opt0.value = ''; opt0.textContent = '— RANDOM —';
    sel.appendChild(opt0);

    const pool = getPoolByKey(field.key, field.src, field.src || section);
    pool.forEach(item => {
      const opt = document.createElement('option');
      let val = '', label = '';
      if (typeof item === 'string') {
        val = item; label = item;
      } else {
        val = item.text || item.TEXT || item.name || item.tag || item.value || '';
        label = val;
      }
      if (!val) return;
      opt.value = val;
      opt.textContent = label.replace(/_/g,' ').replace(/(?:^|\s)\S/g, c => c.toUpperCase());
      sel.appendChild(opt);
    });

    sel.addEventListener('change', () => {
      if (section === 'scene') {
        if (!wizard.sceneSelections) wizard.sceneSelections = {};
        wizard.sceneSelections[field.key] = sel.value || null;
      }
    });

    div.appendChild(lbl);
    div.appendChild(sel);
    container.appendChild(div);
  });
};

// ── PG EMBED MANAGER (full AF/CB system) ────────────────────────────
const PG_EMBED_KEY = 'acid_mg_pg_embeds';

const loadPgEmbeds = () => {
  try {
    const raw = localStorage.getItem(PG_EMBED_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) || [];
      wizard.pgSavedEmbeds = parsed.map(e =>
        typeof e === 'string' ? { name: e, forRandom: false, forDark: false } : e
      );
    }
  } catch (_) { wizard.pgSavedEmbeds = []; }
};

const savePgEmbeds = () => {
  try { localStorage.setItem(PG_EMBED_KEY, JSON.stringify(wizard.pgSavedEmbeds)); } catch (_) {}
};

const renderPgEmbedList = () => {
  const list = document.getElementById('pgSavedEmbedList');
  if (!list) return;
  list.innerHTML = '';

  if (!wizard.pgSavedEmbeds.length) {
    list.innerHTML = '<div class="embedEmpty">No saved embeds.</div>';
    return;
  }

  wizard.pgSavedEmbeds.forEach((emb, idx) => {
    const row = document.createElement('div');
    row.className = 'embedRow';

    const name = document.createElement('span');
    name.className = 'embedRowName';
    name.textContent = emb.name;

    const loadBtn = document.createElement('button');
    loadBtn.type = 'button'; loadBtn.className = 'embedIconBtn small'; loadBtn.textContent = '↑';
    loadBtn.title = 'Load into input';
    loadBtn.addEventListener('click', () => {
      const inp = document.getElementById('pgEmbedInput');
      if (inp) inp.value = emb.name;
    });

    const rLabel = document.createElement('label');
    rLabel.className = 'embedFlagLabel green'; rLabel.title = 'Always active (from 0%)';
    const rBox = document.createElement('input'); rBox.type = 'checkbox'; rBox.checked = emb.forRandom || false;
    rBox.addEventListener('change', () => { wizard.pgSavedEmbeds[idx].forRandom = rBox.checked; savePgEmbeds(); });
    rLabel.appendChild(rBox); rLabel.appendChild(document.createTextNode('⚄'));

    const dLabel = document.createElement('label');
    dLabel.className = 'embedFlagLabel red'; dLabel.title = 'Active when corruption ≥ 50%';
    const dBox = document.createElement('input'); dBox.type = 'checkbox'; dBox.checked = emb.forDark || false;
    dBox.addEventListener('change', () => { wizard.pgSavedEmbeds[idx].forDark = dBox.checked; savePgEmbeds(); });
    dLabel.appendChild(dBox); dLabel.appendChild(document.createTextNode('⛧'));

    const delBtn = document.createElement('button');
    delBtn.type = 'button'; delBtn.className = 'embedIconBtn del'; delBtn.textContent = '✕';
    delBtn.addEventListener('click', () => {
      wizard.pgSavedEmbeds.splice(idx, 1);
      savePgEmbeds();
      renderPgEmbedList();
    });

    row.appendChild(name); row.appendChild(loadBtn);
    row.appendChild(rLabel); row.appendChild(dLabel); row.appendChild(delBtn);
    list.appendChild(row);
  });
};

const bindPgEmbed = () => {
  const saveBtn = document.getElementById('pgEmbedSaveBtn');
  if (saveBtn) {
    saveBtn.addEventListener('click', () => {
      const inp = document.getElementById('pgEmbedInput');
      const name = (inp?.value || '').trim();
      if (!name) return;
      if (!wizard.pgSavedEmbeds.some(e => e.name === name)) {
        wizard.pgSavedEmbeds.push({ name, forRandom: false, forDark: false });
        wizard.pgSavedEmbeds.sort((a,b) => a.name.localeCompare(b.name));
        savePgEmbeds();
        renderPgEmbedList();
      }
    });
  }
};

const getPgEmbedLine = () => {
  const typed = (document.getElementById('pgEmbedInput')?.value || '').trim();
  if (typed) return `<embed:${typed}>`;

  const isExplicit = wizard.corruptionPct >= 50;
  const flagged = wizard.pgSavedEmbeds.filter(e =>
    e.forRandom || (e.forDark && isExplicit)
  );
  if (flagged.length) return flagged.map(e => `<embed:${e.name}>`).join(', ');
  return null;
};

// Also restore full embed system for Instant Build
const MG_EMBED_KEY_FULL = 'acid_mg_embeds_v2';

const loadEmbedsV2 = () => {
  try {
    const raw = localStorage.getItem(MG_EMBED_KEY_FULL);
    if (raw) {
      const parsed = JSON.parse(raw) || [];
      state.savedEmbeds = parsed.map(e =>
        typeof e === 'string' ? { name: e, forRandom: false, forDark: false } : e
      );
    } else {
      state.savedEmbeds = [];
    }
  } catch (_) { state.savedEmbeds = []; }
};

const saveEmbedsV2 = () => {
  try { localStorage.setItem(MG_EMBED_KEY_FULL, JSON.stringify(state.savedEmbeds || [])); } catch (_) {}
};

const renderSavedEmbedListV2 = () => {
  const list = document.getElementById('savedEmbedList');
  if (!list) return;
  list.innerHTML = '';

  if (!state.savedEmbeds || !state.savedEmbeds.length) {
    list.innerHTML = '<div class="embedEmpty">No saved embeds.</div>';
    return;
  }

  state.savedEmbeds.forEach((emb, idx) => {
    const row = document.createElement('div');
    row.className = 'embedRow';

    const name = document.createElement('span');
    name.className = 'embedRowName'; name.textContent = emb.name;

    const loadBtn = document.createElement('button');
    loadBtn.type = 'button'; loadBtn.className = 'embedIconBtn small'; loadBtn.textContent = '↑';
    loadBtn.addEventListener('click', () => {
      const inp = document.getElementById('embedInput');
      if (inp) inp.value = emb.name;
      state.embedInput = emb.name;
    });

    const rLabel = document.createElement('label');
    rLabel.className = 'embedFlagLabel green'; rLabel.title = 'Always active (from 0%)';
    const rBox = document.createElement('input'); rBox.type = 'checkbox'; rBox.checked = emb.forRandom || false;
    rBox.addEventListener('change', () => { state.savedEmbeds[idx].forRandom = rBox.checked; saveEmbedsV2(); });
    rLabel.appendChild(rBox); rLabel.appendChild(document.createTextNode('⚄'));

    const dLabel = document.createElement('label');
    dLabel.className = 'embedFlagLabel red'; dLabel.title = 'Active when explicitness ≥ 50%';
    const dBox = document.createElement('input'); dBox.type = 'checkbox'; dBox.checked = emb.forDark || false;
    dBox.addEventListener('change', () => { state.savedEmbeds[idx].forDark = dBox.checked; saveEmbedsV2(); });
    dLabel.appendChild(dBox); dLabel.appendChild(document.createTextNode('⛧'));

    const delBtn = document.createElement('button');
    delBtn.type = 'button'; delBtn.className = 'embedIconBtn del'; delBtn.textContent = '✕';
    delBtn.addEventListener('click', () => {
      state.savedEmbeds.splice(idx, 1);
      saveEmbedsV2();
      renderSavedEmbedListV2();
    });

    row.appendChild(name); row.appendChild(loadBtn);
    row.appendChild(rLabel); row.appendChild(dLabel); row.appendChild(delBtn);
    list.appendChild(row);
  });
};

const bindEmbedV2 = () => {
  // Toggle popover
  const toggleBtn  = document.getElementById('embedToggleBtn');
  const popover    = document.getElementById('embedPopover');
  if (toggleBtn && popover) {
    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = popover.hidden === false;
      popover.hidden = open;
      toggleBtn.classList.toggle('active', !open);
    });
    // Close on outside click
    document.addEventListener('click', (e) => {
      if (!popover.hidden && !popover.contains(e.target) && e.target !== toggleBtn) {
        popover.hidden = true;
        toggleBtn.classList.remove('active');
      }
    });
  }

  // Update dot indicator when embeds exist
  const updateDot = () => {
    const dot = document.getElementById('embedToggleDot');
    if (dot) {
      const hasEmbeds = (state.savedEmbeds || []).length > 0;
      dot.style.background = hasEmbeds ? '#00ffc8' : '';
    }
  };

  const saveBtn = document.getElementById('embedSaveBtn');
  if (saveBtn) {
    saveBtn.addEventListener('click', () => {
      const inp = document.getElementById('embedInput');
      const name = (inp?.value || '').trim();
      if (!name) return;
      if (!state.savedEmbeds) state.savedEmbeds = [];
      if (!state.savedEmbeds.some(e => e.name === name)) {
        state.savedEmbeds.push({ name, forRandom: false, forDark: false });
        state.savedEmbeds.sort((a,b) => a.name.localeCompare(b.name));
        saveEmbedsV2();
        renderSavedEmbedListV2();
        updateDot();
      }
    });
  }
  const inp = document.getElementById('embedInput');
  if (inp) inp.addEventListener('input', () => { state.embedInput = inp.value; });
};

const getInstantEmbedLine = () => {
  // Only use what the user typed in the field — never fall back to state.embedInput
  const typed = (document.getElementById('embedInput')?.value || '').trim();
  if (typed) return `<embed:${typed}>`;

  // Read ONLY the nsfw slider — monster slider has no effect on embed selection
  const nsfwPct = parseInt(el.nsfwSlider?.value ?? '0', 10);

  const active = (state.savedEmbeds || []).filter(e => {
    if (e.forRandom) return true;               // ⚄ green — active from 0% explicitness
    if (e.forDark && nsfwPct >= 50) return true; // ⛧ red  — active from 50% explicitness
    return false;
  });

  if (active.length) return active.map(e => `<embed:${e.name}>`).join(', ');
  return null;
};

// ── PG GENERATE ──────────────────────────────────────────────────────
const pgGenerate = () => {
  const display  = document.getElementById('pgOutputDisplay');
  const textarea = document.getElementById('pgOutput');
  if (!display) return;

  // ── Collect wizard selections ──────────────────────────────────────
  const corruptPct = wizard.corruptionPct || 0;
  const nsfwPct    = parseInt(document.getElementById('pgNsfwSlider')?.value || '30', 10);
  const rating     = nsfwPct >= 75 ? 'explicit' : nsfwPct >= 35 ? 'questionable' : 'general';
  const embedLine  = getPgEmbedLine();

  // Gather zone selections — skip null/empty values
  const zSel = wizard.zoneSelections || {};
  const selTags = [];
  for (const zone of Object.values(zSel)) {
    for (const val of Object.values(zone || {})) {
      if (val) selTags.push(val);
    }
  }

  // Scene selections
  const pgSceneSel = wizard.sceneSelections || {};
  // Resolve pose id → tags array from poses.json (state.data.pose.poses)
  let poseTags = [];
  if (pgSceneSel.poses) {
    const rawPoses = state.data.posesGraft?.poses || {};
    let found = null;
    for (const poses of Object.values(rawPoses)) {
      found = Array.isArray(poses) ? poses.find(p => p.id === pgSceneSel.poses) : null;
      if (found) break;
    }
    poseTags = found ? (found.tags || []) : [pgSceneSel.poses];
  }
  const modTags    = pgSceneSel.modifier ? [pgSceneSel.modifier] : [];
  const exprTags   = pgSceneSel.expressions ? [pgSceneSel.expressions] : [];
  const cameraTags = pgSceneSel.camera      ? [pgSceneSel.camera]      : [];

  // ── Theme ──────────────────────────────────────────────────────────
  const enabledThemes = getEnabledThemes();
  const allThemes     = state.data.themes?.themes || [];
  const themePool     = allThemes.filter(t => enabledThemes.includes(t.id));
  const theme         = pick(themePool) || pick(allThemes) || {};

  // ── Outfit (fashion engine) ────────────────────────────────────────
  // Temporarily set sliders for fashion engine
  const origM = el.monsterSlider?.value, origN = el.nsfwSlider?.value;
  if (el.monsterSlider) el.monsterSlider.value = String(corruptPct);
  if (el.nsfwSlider)    el.nsfwSlider.value    = String(nsfwPct);

  let outfitTags = [];
  try { outfitTags = buildOutfitSystemV3(theme, corruptPct, nsfwPct, rating, '') || []; } catch(e) {}

  // ── Background ────────────────────────────────────────────────────
  let bgTags = [];
  try {
    // Use wizard background selection if set
    const selBg = wizard.sceneSelections?.background;
    if (selBg) {
      bgTags = [selBg];
    } else {
      bgTags = buildBackgroundV2Tags(theme.id, state.data.backgroundV2, theme, corruptPct) || [];
    }
  } catch(e) {}

  // ── Eldritch corruption ───────────────────────────────────────────
  let eldritchTags = [];
  if (corruptPct >= 20) {
    try {
      const eld = buildEldritchCorruption(theme.id, corruptPct, nsfwPct, rating, '', outfitTags, selTags, selTags, bgTags);
      if (eld) eldritchTags = Array.isArray(eld) ? eld : [eld];
    } catch(e) {}
  }

  // Restore sliders
  if (el.monsterSlider && origM) el.monsterSlider.value = origM;
  if (el.nsfwSlider    && origN) el.nsfwSlider.value    = origN;

  // ── Body parts (procedural when no zone selections) ──────────────
  const bodyGenTags = [];
  const faceGenTags = [];

  // Only auto-generate if user made no manual zone selections
  if (selTags.length === 0) {
    const m = corruptPct;

    // Hair
    const hairStyleRaw = pickByWeight(state.data.hair?.hair_styles || []);
    if (hairStyleRaw) bodyGenTags.push(safeText(hairStyleRaw));
    const hairColorRaw = pickByWeight(state.data.hair?.hair_colors || []);
    if (hairColorRaw) bodyGenTags.push(safeText(hairColorRaw));

    // Skin
    const skinColorRaw = pickByWeight(state.data.skins?.skin_colors || []);
    if (skinColorRaw) bodyGenTags.push(safeText(skinColorRaw));
    const skinTextureRaw = pickByThreshold(state.data.skins?.skin_textures || [], m);
    if (skinTextureRaw) bodyGenTags.push(safeText(skinTextureRaw));
    const skinMarkingsRaw = pickByWeight(state.data.skins?.skin_markings || []);
    if (skinMarkingsRaw) bodyGenTags.push(safeText(skinMarkingsRaw));

    // Eye color
    const eyeColorRaw = pickByWeight(state.data.eye_colors?.eye_colors || []);
    if (eyeColorRaw) faceGenTags.push(safeText(eyeColorRaw));

    // Face features
    const snoutRaw = pickByThreshold(state.data.facial_features?.snouts_muzzles || [], m);
    if (snoutRaw) faceGenTags.push(morphWeight(safeText(snoutRaw), m, 'heavy'));
    const jawRaw = pickByThreshold(state.data.facial_features?.jaw_types || [], m);
    if (jawRaw) faceGenTags.push(morphWeight(safeText(jawRaw), m, 'heavy'));
    const browRaw = pickByThreshold(state.data.facial_features?.forehead_brow || [], m);
    if (browRaw) faceGenTags.push(morphWeight(safeText(browRaw), m, 'medium'));

    // Body parts
    const hornsRaw = pickByThreshold(state.data.body_parts?.horns_antlers || [], m);
    if (hornsRaw && !safeText(hornsRaw).includes('no_')) bodyGenTags.push(morphWeight(safeText(hornsRaw), m, 'heavy'));
    const earsRaw = pickByThreshold(state.data.body_parts?.ears || [], m);
    if (earsRaw && !safeText(earsRaw).includes('no_') && !safeText(earsRaw).includes('human_')) bodyGenTags.push(morphWeight(safeText(earsRaw), m, 'light'));
    const wingsRaw = pickByThreshold(state.data.body_parts?.wings || [], m);
    if (wingsRaw && !safeText(wingsRaw).includes('no_')) bodyGenTags.push(morphWeight(safeText(wingsRaw), m, 'heavy'));
    const tailRaw = pickByThreshold(state.data.body_parts?.tails || [], m);
    if (tailRaw && !safeText(tailRaw).includes('no_')) bodyGenTags.push(morphWeight(safeText(tailRaw), m, 'heavy'));

    // Fur/scale/feather colors
    const furRaw = pickByWeight(state.data.body_parts?.fur_colors || []);
    if (furRaw) bodyGenTags.push(safeText(furRaw));
  }

  // ── Assemble prompt ───────────────────────────────────────────────
  const base = '(1girl solo:1.8), anime_style, masterpiece';
  const dnaTag = wizard.dnaBase ? wizard.dnaBase + '_base' : '';

  const parts = [
    embedLine,
    base,
    `rating:${rating}`,
    dnaTag,
    // Manual zone selections (if any) OR auto-generated body parts
    ...(selTags.length > 0 ? selTags : [...bodyGenTags, ...faceGenTags]),
    ...outfitTags,
    ...poseTags,
    ...modTags,
    ...exprTags,
    ...cameraTags,
    ...bgTags,
    ...eldritchTags,
    'masterpiece, best_quality, ultra_detailed',
  ].filter(Boolean);

  const tags = parts.join(', ');

  if (el.monsterSlider) el.monsterSlider.value = origM || '50';
  if (el.nsfwSlider)    el.nsfwSlider.value    = origN || '30';

  if (textarea) textarea.value = tags;
  // Use the same colored renderer as instant build
  if (display) {
    // Temporarily swap el.outputDisplay and el.output so renderPromptOutput targets pg elements
    const savedDisplay = el.outputDisplay;
    const savedOutput  = el.output;
    el.outputDisplay = display;
    el.output = textarea;
    renderPromptOutput(tags);
    el.outputDisplay = savedDisplay;
    el.output = savedOutput;
  }
};

// Lock for PG
const initPgLock = () => {
  const btn = document.getElementById('pgLockBtn');
  if (!btn) return;
  btn.addEventListener('click', () => {
    wizard.pgIsLocked = !wizard.pgIsLocked;
    btn.textContent = wizard.pgIsLocked ? '🔒' : '🔓';
    if (wizard.pgIsLocked) {
      wizard.pgLockedCharacter = { ...wizard.zoneSelections, dna: wizard.dnaBase };
    } else {
      wizard.pgLockedCharacter = null;
    }
  });

  const genBtn = document.getElementById('pgGenerateBtn');
  if (genBtn) genBtn.addEventListener('click', pgGenerate);

  const copyBtn = document.getElementById('pgCopyBtn');
  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      const ta = document.getElementById('pgOutput');
      if (ta && ta.value) {
        navigator.clipboard?.writeText(ta.value);
        copyBtn.textContent = 'COPIED';
        setTimeout(() => { copyBtn.textContent = 'COPY'; }, 1500);
      }
    });
  }
};

// ── INIT WIZARD ──────────────────────────────────────────────────────
const initWizard = () => {
  // Mode select buttons
  const btnInstant = document.getElementById('btnInstantBuild');
  const btnPrecise = document.getElementById('btnPreciseGraft');

  if (btnInstant) btnInstant.addEventListener('click', () => {
    setWizardMode('instant');
    playClickSound?.();
  });

  if (btnPrecise) btnPrecise.addEventListener('click', () => {
    setWizardMode('precise');
    playClickSound?.();
  });

  // Back buttons
  const instantBack = document.getElementById('instantBackBtn');
  if (instantBack) instantBack.addEventListener('click', () => setWizardMode('select'));

  const pgBack = document.getElementById('pgBackBtn');
  if (pgBack) pgBack.addEventListener('click', () => setWizardMode('select'));

  // Wizard steps
  initDnaGrid();
  initPgNavButtons();
  initCorruptionSlider();
  initPgLock();

  // PG themes (reuse same themes grid)
  // Will be populated by setActiveModule via renderThemes — needs pgThemes id
  const pgThemes = document.getElementById('pgThemes');

  // PG embed manager
  loadPgEmbeds();
  renderPgEmbedList();
  bindPgEmbed();

  // Restore full embed for Instant Build
  loadEmbedsV2();
  renderSavedEmbedListV2();
  bindEmbedV2();

  // History tabs in PG mode
  const tabGen = document.getElementById('tabGenTop');
  const tabHist = document.getElementById('tabHistTop');
  // Tabs handled by existing bindTabs() — they reference viewGen/viewHist
  // which exist in instantBuildLayout only. PG output is separate.

  // Build appearance/scene fields after data loads
  // These will be triggered after setActiveModule completes
  setTimeout(() => {
    buildSceneFields();
  }, 500);

  // Initial mode
  setWizardMode('select');

  // Sync pgNsfwSlider with state (mirrors main nsfwSlider)
  const pgNsfwSlider = document.getElementById('pgNsfwSlider');
  const pgNsfwVal    = document.getElementById('pgNsfwVal');
  const pgNsfwMode   = document.getElementById('pgNsfwMode');
  const pgNsfwFill   = document.querySelector('#pgNsfwShell .rangeFill');

  const updatePgNsfw = () => {
    if (!pgNsfwSlider) return;
    const pct = parseInt(pgNsfwSlider.value, 10);
    if (pgNsfwVal)  pgNsfwVal.textContent = pct + '%';
    if (pgNsfwFill) pgNsfwFill.style.width = pct + '%';
    if (el.nsfwSlider) el.nsfwSlider.value = pct;
    const modes = ['GENERAL','SUGGESTIVE','LEWD','EXPLICIT','HARDCORE'];
    if (pgNsfwMode) pgNsfwMode.textContent = modes[Math.min(4, Math.floor(pct/25))];
  };

  if (pgNsfwSlider) {
    pgNsfwSlider.addEventListener('input', updatePgNsfw);
    updatePgNsfw(); // init
  }

  // Outfit preview/reroll
  const pgOutfitReroll = document.getElementById('pgOutfitReroll');
  if (pgOutfitReroll) {
    pgOutfitReroll.addEventListener('click', () => {
      const preview = document.getElementById('pgOutfitPreview');
      if (!preview) return;
      // Temporarily set sliders for outfit generation
      const nsfwPct = parseInt(pgNsfwSlider?.value || '30', 10);
      const corr    = wizard.corruptionPct;
      const origM   = el.monsterSlider?.value;
      const origN   = el.nsfwSlider?.value;
      if (el.monsterSlider) el.monsterSlider.value = corr;
      if (el.nsfwSlider)    el.nsfwSlider.value    = nsfwPct;

      try {
        const enabledThemes = getEnabledThemes();
        const allThemes     = state.data.themes?.themes || [];
        const themePool     = allThemes.filter(t => enabledThemes.includes(t.id));
        const theme         = pick(themePool) || pick(allThemes) || {};
        const outfitTags    = buildOutfitSystemV3(theme, corr, nsfwPct, 'questionable', '');
        if (outfitTags && outfitTags.length) {
          preview.textContent = outfitTags.join(', ');
        } else {
          preview.textContent = '// No outfit tags generated';
        }
      } catch(e) {
        preview.textContent = '// Error: ' + e.message;
      }

      if (el.monsterSlider && origM) el.monsterSlider.value = origM;
      if (el.nsfwSlider    && origN) el.nsfwSlider.value    = origN;
    });
  }
};

// Hook into existing init
const _origInit = typeof init !== 'undefined' ? init : null;
// initWizard will be called from the patched init below


})();
