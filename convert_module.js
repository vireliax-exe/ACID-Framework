// convert_module.js
// Convertit *_raw.json -> format "B taggé" attendu par l'app (themes.json/parts.json/morphology.json/skins.json/style.json)

const fs = require("fs");
const path = require("path");

const MOD = path.join(__dirname, "data", "modules", "monstergirl");

// ---------- utils ----------
function readJSON(p) {
  return JSON.parse(fs.readFileSync(p, "utf-8"));
}
function writeJSON(p, obj) {
  fs.writeFileSync(p, JSON.stringify(obj, null, 2), "utf-8");
}
function asArray(x) {
  if (!x) return [];
  if (Array.isArray(x)) return x;
  return [x];
}
function uniq(arr) {
  return [...new Set(arr)];
}

// ---------- families keyword mapping ----------
const FAMILY_KEYWORDS = {
  avian: ["avian","harpy","tengu","phoenix","feather","feathered","plumage","talon","beak","bird","wing"],
  mammal: ["wolf","fox","cat","lynx","rabbit","goat","jaguar","tiger","lion","bear","fur","furry","mane","paw","mammal"],
  reptile: ["dragon","drac","naga","lamia","scale","scales","reptile","serpent","serpentine","wyvern","horn"],
  insect: ["moth","butterfly","antennae","chitin","insect","arach","spider","drider","anansi","carapace","segmented"],
  aquatic: ["mermaid","merrow","aquatic","underwater","gills","fin","fins","reef","sea","kelp","coral"],
  undead: ["undead","revenant","banshee","ashen","corpse","wraith","crypt","grave","necrotic","haunted","zombie","lich"],
  eldritch: ["eldritch","alien","cosmic","starfield","tentacle","tendril","extra eyes","glitch","anomaly","void"],
  divine: ["divine","celestial","angel","halo","sacred","rune","holy","radiant","valkyrie","seraph"],
  infernal: ["demon","infernal","oni","ifrit","hell","devil","horn","flame","spaded","succubus","incubus"],
  mech: ["mechanical","mech","android","cyber","exosuit","implant","servo","metal","armored","plating","hud","ui","circuit"]
};

function inferFamilies(text) {
  const t = (text || "").toLowerCase();
  const hits = [];
  for (const [fam, kws] of Object.entries(FAMILY_KEYWORDS)) {
    if (kws.some(k => t.includes(k))) hits.push(fam);
  }
  return hits;
}

// ---------- tier heuristic ----------
function inferTier(text) {
  const t = (text || "").toLowerCase();

  // hard
  if (/(eldritch|cosmic|void|tentacle|many eyes|extra eyes|drider|multiple arms|extra arms|chitin|carapace|necrotic|undead|corpse|wraith|lich)/.test(t))
    return "hard";

  // soft
  if (/(cute|soft|small|fluffy|plush|gentle|pastel|cozy|casual|subtle|light)/.test(t))
    return "soft";

  return "mid";
}

function normalizeItem(x) {
  // support string or object
  if (typeof x === "string") {
    const fam = inferFamilies(x);
    return {
      text: x,
      families: fam,
      tier: inferTier(x),
      weight: 1
    };
  }
  // already object-like
  const text = x.text ?? x.value ?? x.name ?? String(x);
  const families = uniq([...(asArray(x.families)), ...inferFamilies(text)]);
  const tier = x.tier ?? inferTier(text);
  const weight = x.weight ?? 1;
  return { text, families, tier, weight };
}

function normalizeList(list) {
  return (list || []).map(normalizeItem).filter(it => (it.text || "").trim().length);
}

// ---------- themes conversion ----------
function normalizeTheme(t) {
  // Accepts either string or object; if string, becomes simple theme shell.
  if (typeof t === "string") {
    return {
      id: t.toUpperCase().replace(/\s+/g, "_"),
      name: t,
      pack: "",
      lighting: ["soft ambient light"],
      backgrounds: ["detailed background"],
      props: [],
      outfits: {
        safe: ["layered outfit"],
        fashion: ["stylish layered outfit"],
        spicy: ["bold fashion outfit"]
      }
    };
  }

  const id = (t.id ?? t.key ?? t.name ?? "THEME").toString().toUpperCase().replace(/\s+/g, "_");
  const name = t.name ?? t.title ?? t.id ?? id;

  // We accept multiple possible keys from your raw file.
  const pack = t.pack ?? t.style_pack ?? "";
  const lighting = asArray(t.lighting ?? t.lights ?? ["soft ambient light"]);
  const backgrounds = asArray(t.backgrounds ?? t.background ?? ["detailed background"]);
  const propsRaw = t.props ?? t.atmosphere ?? t.details ?? [];
  const props = normalizeList(asArray(propsRaw));

  // outfits: try to reuse existing, else fallback
  const outfitsRaw = t.outfits ?? t.clothing ?? {};
  const safe = asArray(outfitsRaw.safe ?? outfitsRaw.modest ?? t.outfits_safe ?? ["layered outfit"]);
  const fashion = asArray(outfitsRaw.fashion ?? outfitsRaw.street ?? t.outfits_fashion ?? ["stylish layered outfit"]);
  const spicy = asArray(outfitsRaw.spicy ?? outfitsRaw.suggestive ?? t.outfits_spicy ?? ["bold fashion outfit"]);

  return {
    id, name,
    pack,
    lighting,
    backgrounds,
    props,
    outfits: { safe, fashion, spicy }
  };
}

function convert() {
  const themesRawPath = path.join(MOD, "themes_raw.json");
  const partsRawPath = path.join(MOD, "parts_raw.json");
  const morphRawPath = path.join(MOD, "morphology_raw.json");
  const skinsRawPath = path.join(MOD, "skins_raw.json");
  const styleRawPath = path.join(MOD, "style_raw.json");

  for (const p of [themesRawPath, partsRawPath, morphRawPath, skinsRawPath, styleRawPath]) {
    if (!fs.existsSync(p)) {
      console.error("Missing raw file:", p);
      process.exit(1);
    }
  }

  const themesRaw = readJSON(themesRawPath);
  const partsRaw = readJSON(partsRawPath);
  const morphRaw = readJSON(morphRawPath);
  const skinsRaw = readJSON(skinsRawPath);
  const styleRaw = readJSON(styleRawPath);

  // ---- themes.json ----
  // Support either {themes:[...]} or just [...]
  const themesList = Array.isArray(themesRaw) ? themesRaw : (themesRaw.themes ?? []);
  const themes = themesList.map(normalizeTheme);

  writeJSON(path.join(MOD, "themes.json"), { themes });

  // ---- parts.json ----
  // Your raw creature.json might have many keys; we’ll pass through known ones if present.
  const partsOut = {
    archetypes: normalizeList(partsRaw.archetypes ?? partsRaw.creature_archetypes ?? []),
    head_parts: normalizeList(partsRaw.head_parts ?? partsRaw.head ?? []),
    mouth_parts: normalizeList(partsRaw.mouth_parts ?? partsRaw.mouth ?? []),
    arm_types: normalizeList(partsRaw.arm_types ?? partsRaw.arms ?? []),
    hand_types: normalizeList(partsRaw.hand_types ?? partsRaw.hands ?? []),
    wings: normalizeList(partsRaw.wings ?? []),
    tails: normalizeList(partsRaw.tails ?? []),
    hip_extras: normalizeList(partsRaw.hip_extras ?? partsRaw.hips ?? []),
    accessory_extras: normalizeList(partsRaw.accessory_extras ?? partsRaw.accessories ?? [])
  };

  // minimal fallbacks if empty (avoid crashes)
  if (!partsOut.archetypes.length) partsOut.archetypes = [normalizeItem("hybrid chimera archetype")];
  if (!partsOut.pose_camera) {} // handled in style.json

  writeJSON(path.join(MOD, "parts.json"), partsOut);

  // ---- morphology.json ----
  const morphOut = {
    surfaces: normalizeList(morphRaw.surfaces ?? morphRaw.surface ?? []),
    // you can add other morph keys later; generator uses surfaces + tails already
  };
  if (!morphOut.surfaces.length) morphOut.surfaces = [normalizeItem("subtle hybrid skin texture")];
  writeJSON(path.join(MOD, "morphology.json"), morphOut);

  // ---- skins.json ----
  const skinsOut = {
    skin_palette: normalizeList(skinsRaw.skin_palette ?? skinsRaw.skins ?? skinsRaw.palette ?? [])
  };
  if (!skinsOut.skin_palette.length) skinsOut.skin_palette = [normalizeItem("cohesive color palette, hybrid skin tone")];
  writeJSON(path.join(MOD, "skins.json"), skinsOut);

  // ---- style.json ----
  const styleOut = {
    pose_camera: normalizeList(styleRaw.pose_camera ?? styleRaw.poses ?? []),
    expressions: normalizeList(styleRaw.expressions ?? styleRaw.faces ?? []),
    safe_flair: normalizeList(styleRaw.safe_flair ?? styleRaw.flair_safe ?? ["soft aesthetic, wholesome vibe"]),
    spicy_flair: normalizeList(styleRaw.spicy_flair ?? styleRaw.flair_spicy ?? ["playful teasing vibe, confident attitude"])
  };
  if (!styleOut.pose_camera.length) styleOut.pose_camera = [normalizeItem("dynamic 3/4 view, upper body focus")];
  if (!styleOut.expressions.length) styleOut.expressions = [normalizeItem("confident smirk"), normalizeItem("cute smile")];

  writeJSON(path.join(MOD, "style.json"), styleOut);

  console.log("✅ Conversion done. Generated:");
  console.log(" - themes.json");
  console.log(" - parts.json");
  console.log(" - morphology.json");
  console.log(" - skins.json");
  console.log(" - style.json");
}

convert();
