export type ExpressionRecipe = Record<string, number>;

export const CUSTOM_EXPRESSIONS: Record<string, ExpressionRecipe> = {
  smile: {
    Fcl_MTH_Joy: 0.6,
    Fcl_MTH_Up: 0.35,
    Fcl_BRW_Joy: 0.25,
    Fcl_EYE_Joy: 0.12,
  },
  laugh: {
    Fcl_ALL_Joy: 0.65,
    Fcl_MTH_Large: 0.55,
    Fcl_MTH_Joy: 0.35,
    Fcl_BRW_Joy: 0.4,
  },
  wink: {
    Fcl_EYE_Close_R: 1.0,
    Fcl_MTH_Fun: 0.55,
    Fcl_MTH_Up: 0.25,
    Fcl_BRW_Joy: 0.3,
  },
  wink_left: {
    Fcl_EYE_Close_L: 1.0,
    Fcl_EYE_Joy_R: 0.55,
    Fcl_MTH_Up: 0.45,
    Fcl_HA_Fung1: 0.75,
    Fcl_BRW_Fun: 0.35,
  },
  uwu_bliss: {
    Fcl_EYE_Joy: 1.0,
    Fcl_BRW_Joy: 0.5,
    Fcl_MTH_Fun: 0.55,
    Fcl_MTH_Up: 0.4,
  },
  cat_nya: {
    Fcl_EYE_Joy: 0.85,
    Fcl_BRW_Fun: 0.45,
    Fcl_MTH_SkinFung: 0.85,
    Fcl_HA_Fung1: 0.8,
  },
  smug: {
    Fcl_EYE_Close: 0.35,
    Fcl_EYE_Fun: 0.45,
    Fcl_BRW_Angry: 0.25,
    Fcl_MTH_Up: 0.6,
    Fcl_MTH_Small: 0.3,
  },
  teasing: {
    Fcl_EYE_Close_R: 1.0,
    Fcl_EYE_Joy_L: 0.5,
    Fcl_BRW_Fun: 0.5,
    Fcl_MTH_SkinFung: 0.6,
    Fcl_HA_Fung2: 0.7,
  },
  flirty: {
    Fcl_EYE_Close: 0.32,
    Fcl_EYE_Fun: 0.65,
    Fcl_BRW_Joy: 0.35,
    Fcl_MTH_U: 0.35,
    Fcl_MTH_Up: 0.45,
  },
  kiss: {
    Fcl_EYE_Close: 0.85,
    Fcl_BRW_Sorrow: 0.2,
    Fcl_MTH_U: 0.85,
    Fcl_MTH_Small: 0.65,
  },
  air_kiss: {
    Fcl_EYE_Close_L: 0.95,
    Fcl_BRW_Joy: 0.35,
    Fcl_MTH_O: 0.45,
    Fcl_MTH_U: 0.55,
  },
  seductive: {
    Fcl_EYE_Close: 0.45,
    Fcl_EYE_Angry: 0.35,
    Fcl_BRW_Fun: 0.35,
    Fcl_MTH_Up: 0.5,
    Fcl_MTH_A: 0.15,
  },
  startled: {
    Fcl_BRW_Surprised: 0.8,
    Fcl_EYE_Surprised: 0.6,
    Fcl_EYE_Spread: 0.45,
    Fcl_MTH_Surprised: 0.75,
  },
  shocked: {
    Fcl_BRW_Surprised: 1.0,
    Fcl_EYE_Surprised: 0.95,
    Fcl_EYE_Spread: 0.7,
    Fcl_MTH_O: 0.85,
    Fcl_MTH_Large: 0.5,
  },
  pout: {
    Fcl_BRW_Angry: 0.65,
    Fcl_EYE_Angry: 0.3,
    Fcl_MTH_Angry: 0.55,
    Fcl_MTH_Down: 0.35,
  },
  tsundere: {
    Fcl_BRW_Angry: 0.85,
    Fcl_EYE_Angry: 0.6,
    Fcl_MTH_U: 0.45,
    Fcl_MTH_Down: 0.45,
    Fcl_MTH_Small: 0.4,
  },
  annoyed: {
    Fcl_BRW_Angry: 0.75,
    Fcl_EYE_Close: 0.38,
    Fcl_EYE_Angry: 0.45,
    Fcl_MTH_Down: 0.6,
  },
  fierce: {
    Fcl_BRW_Angry: 1.0,
    Fcl_EYE_Angry: 0.85,
    Fcl_MTH_Angry: 0.7,
    Fcl_HA_Fung3: 0.75,
    Fcl_MTH_E: 0.35,
  },
  sleepy: {
    Fcl_EYE_Close: 0.8,
    Fcl_BRW_Sorrow: 0.25,
    Fcl_MTH_Small: 0.45,
  },
  yawn: {
    Fcl_EYE_Close: 0.95,
    Fcl_BRW_Sorrow: 0.4,
    Fcl_MTH_O: 0.8,
    Fcl_MTH_A: 0.35,
  },
  dreamy: {
    Fcl_EYE_Close: 0.55,
    Fcl_EYE_Joy: 0.35,
    Fcl_BRW_Joy: 0.35,
    Fcl_MTH_Fun: 0.4,
    Fcl_MTH_Small: 0.25,
  },
  shy: {
    Fcl_BRW_Sorrow: 0.4,
    Fcl_EYE_Spread: 0.25,
    Fcl_MTH_Small: 0.55,
    Fcl_MTH_Up: 0.35,
  },
  bashful: {
    Fcl_BRW_Sorrow: 0.6,
    Fcl_EYE_Close: 0.25,
    Fcl_EYE_Joy: 0.45,
    Fcl_MTH_U: 0.35,
    Fcl_MTH_Up: 0.25,
  },
  puppy_eyes: {
    Fcl_BRW_Sorrow: 0.85,
    Fcl_EYE_Spread: 0.55,
    Fcl_EYE_Sorrow: 0.4,
    Fcl_MTH_Small: 0.5,
    Fcl_MTH_Down: 0.2,
  },
  melancholy: {
    Fcl_BRW_Sorrow: 0.7,
    Fcl_EYE_Sorrow: 0.75,
    Fcl_EYE_Close: 0.3,
    Fcl_MTH_Sorrow: 0.65,
  },
  crying: {
    Fcl_BRW_Sorrow: 1.0,
    Fcl_EYE_Close: 0.9,
    Fcl_EYE_Sorrow: 0.8,
    Fcl_MTH_Sorrow: 0.85,
    Fcl_MTH_A: 0.3,
  },
  deadpan: {
    Fcl_EYE_Close: 0.42,
    Fcl_EYE_Highlight_Hide: 1.0,
    Fcl_MTH_Close: 0.8,
    Fcl_MTH_Down: 0.2,
  },
  yandere: {
    Fcl_EYE_Spread: 0.75,
    Fcl_EYE_Highlight_Hide: 1.0,
    Fcl_BRW_Sorrow: 0.35,
    Fcl_MTH_Joy: 0.65,
    Fcl_MTH_Up: 0.5,
  },
  sparkle: {
    Fcl_EYE_Spread: 0.6,
    Fcl_EYE_Joy: 0.35,
    Fcl_BRW_Surprised: 0.45,
    Fcl_MTH_A: 0.4,
    Fcl_MTH_Joy: 0.55,
  },
  giggle: {
    Fcl_EYE_Joy: 0.95,
    Fcl_BRW_Fun: 0.55,
    Fcl_MTH_I: 0.5,
    Fcl_MTH_Up: 0.55,
  },
  cheeky_fang: {
    Fcl_EYE_Fun: 0.75,
    Fcl_BRW_Fun: 0.6,
    Fcl_MTH_E: 0.45,
    Fcl_MTH_Up: 0.4,
    Fcl_HA_Fung1: 1.0,
  },
  relaxed: {
    Fcl_EYE_Close: 0.65,
    Fcl_BRW_Joy: 0.3,
    Fcl_MTH_Fun: 0.35,
    Fcl_MTH_Close: 0.4,
  },
};

export const TALK_EXPRESSION: ExpressionRecipe = {
  Fcl_MTH_Joy: 0.28,
  Fcl_BRW_Joy: 0.15,
};

export const CUSTOM_EXPRESSION_ORDER = Object.keys(CUSTOM_EXPRESSIONS);

export function isCustomExpression(name: unknown) {
  return typeof name === "string" && Object.hasOwn(CUSTOM_EXPRESSIONS, name.trim().toLowerCase());
}

export function customExpressionKey(name: unknown): string | null {
  if (typeof name !== "string") return null;
  const key = name.trim().toLowerCase();
  return Object.hasOwn(CUSTOM_EXPRESSIONS, key) ? key : null;
}
