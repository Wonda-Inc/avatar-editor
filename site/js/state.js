// Shared mutable state of the Lab (current avatar, its settings and flags) and the settings
// defaults.

export const DEFAULT_SETTINGS = {
  age: 0,
  pregnancy: 0,
  body: 0,
  armSpace: 9,
  skin: null,
  hair: null,
  stage: "adult",
  eye: null,
  fx: [],
  pup: "",
  outfit: "",
  face: 0,
  beard: "",
  hairStyle: "",
  beardStyle: "",
  glasses: "",
  // outfit colourway id ("" = the kit's own colour); see OUTFIT_COLOURS and js/outfit-colour.js
  outfitColour: "",
  // faces test copy: face shape (source id), brows (source id), lip colour ("" own, "natural", "plum", "red")
  faceShape: "",
  brows: "",
  lips: "",
};

export const AGE_STAGES = {
  child: {
    n: 0.6,
    s: 0.9,
    y: 1.115,
    c: 0.9,
    a: 0,
    k: 1,
  },
  teen: {
    n: 0.82,
    s: 0.955,
    y: 1.398,
    c: 0.955,
    a: 0,
    k: 0.4,
  },
  adult: {
    a: 0,
  },
  middle: {
    a: 0.5,
    e: 1,
  },
  elderly: {
    a: 1,
    h: 0.97,
    e: 1.8,
  },
};

export function isChildStage() {
  let k = AGE_STAGES[state.settings.stage];
  return !!(k && k.y);
}

// Outfits not offered for children and teens (doctor, nurse); pregnancy is not offered with them either.
// Pregnancy: teen, adult and mid-life (Elie, 4 Dec 2026: a teen pregnancy is a real clinical case; none when elderly).
export const PREGNANCY_STAGES = ["teen", "adult", "middle"];
export const ADULT_ONLY_OUTFITS = ["scrubs", "nurse"];

// Outfit colourways (7 Dec 2026): per outfit kit, the swatches of the Outfit tab. id "" = the kit's own texture; the
// others tint it at runtime (js/outfit-colour.js). hex = the colour of the fabric's lit areas.
//   parts: the outfit meshes that take the colour. keepNeutral: white / grey / black texels keep their own colour
//   (the nurse's white undershirt, zip, seams), only saturated fabric is tinted.
export const OUTFIT_COLOURS = {
  tshirt: {
    parts: ["Wolf3D_Outfit_Top"],
    colours: [
      { id: "", label: "White", hex: "#e9ecef" },
      { id: "black", label: "Black", hex: "#26272a" },
      { id: "navy", label: "Navy", hex: "#2e4268" },
      { id: "green", label: "Dark green", hex: "#1d3a3f" }, // Woman 003's own T-shirt colour (#183135, flat)
      { id: "wine", label: "Wine", hex: "#7c2336" },
    ],
  },
  nurse: {
    parts: ["Wolf3D_Outfit_Top", "Wolf3D_Outfit_Bottom"],
    keepNeutral: true,
    colours: [
      { id: "", label: "Navy", hex: "#2f4d86" },
      { id: "ceil", label: "Ceil blue", hex: "#7aa6d6" },
      { id: "green", label: "Green", hex: "#3f7f6e" },
      { id: "wine", label: "Wine", hex: "#7a2a40" },
    ],
  },
};

export function outfitAllowed(o) {
  return !(isChildStage() && ADULT_ONLY_OUTFITS.includes(o || ""));
}

// Step 4 (4 Dec 2026): why an option is greyed out ("" = available). Person wins: an age stage is never greyed; choosing
// Child/Teen while in Doctor/Nurse puts the preset's outfit back (body.js setStage) with a notice.
export function outfitReason(o) {
  if (!ADULT_ONLY_OUTFITS.includes(o || "")) return "";
  if (isChildStage()) return "Adults only";
  if (+state.settings.pregnancy > 0) return "Not during pregnancy";
  return "";
}

// "hidden" for men (pregnancy is women only, hidden not greyed: Elie, 3 Dec)
export function pregnancyReason() {
  if (!state.flags.pregnancy) return "hidden";
  if (state.settings.stage === "child") return "Not for children";
  if (state.settings.stage === "elderly") return "Not at the Elderly stage";
  if (ADULT_ONLY_OUTFITS.includes(state.settings.outfit || "")) return "Not with the Doctor or Nurse outfit";
  return "";
}

export function pregnancyAllowed() {
  return (
    !!state.flags.pregnancy &&
    PREGNANCY_STAGES.includes(state.settings.stage) &&
    !ADULT_ONLY_OUTFITS.includes(state.settings.outfit || "")
  );
}

export function applyStageAge() {
  let k = AGE_STAGES[state.settings.stage];
  if (k) {
    state.settings.age = k.a;
  }
}

// Everything that changes while the Lab runs. Modules read and write these fields directly.
export const state = {
  perso: null,
  faceIdle: null,
  model: null,
  mixer: null,
  action: null,
  skeletonHelper: null,
  animPaused: false,
  flags: {},
  avatarName: "",
  exporting: false,
  settings: Object.assign({}, DEFAULT_SETTINGS),
  ageRig: null,
  eyeTexture: null,
  referenceImagesPromise: null,
  bakedForExport: false,
  jawWeights: null,
  exportHeight: null,
  strippedWondaTargets: null,
  beardMeshTexture: null,
  // hairstyle swap of the loaded avatar (see hair.js): its hair maps, the painted layer it wears, the style id
  hair: null,
  // whether the loaded avatar has glasses of its own
  ownGlasses: false,
  // faces kit of the loaded avatar (see faces.js)
  faces: null,
};
