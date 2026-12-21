export type ExpressionRecipe = Record<string, number>;

export const CUSTOM_EXPRESSIONS: Record<string, ExpressionRecipe> = {
  smile: {
    Fcl_BRW_Joy: 0.19,
    Fcl_EYE_Joy: 0.1,
    Fcl_MTH_Fun: 0.69,
    Fcl_MTH_Up: 0.24,
  },
  laugh: {
    Fcl_BRW_Joy: 0.5,
    Fcl_EYE_Joy: 1,
    Fcl_MTH_Joy: 0.65,
    Fcl_MTH_A: 0.11,
    Fcl_MTH_Up: 0.1,
  },
  wink: {
    Fcl_EYE_Close_R: 1,
    Fcl_EYE_Joy_L: 0.09,
    Fcl_BRW_Fun: 0.34,
    Fcl_MTH_Fun: 0.52,
    Fcl_MTH_Up: 0.24,
    Fcl_MTH_I: 0.16,
  },
  wink_left: {
    Fcl_EYE_Close_L: 1,
    Fcl_EYE_Surprised: 0.03,
    Fcl_BRW_Surprised: 0.23,
    Fcl_MTH_Fun: 0.38,
    Fcl_MTH_Up: 0.23,
    Fcl_MTH_A: 0.13,
  },
  uwu_bliss: {
    Fcl_EYE_Joy: 1,
    Fcl_BRW_Joy: 0.29,
    Fcl_MTH_Fun: 0.52,
    Fcl_MTH_Small: 0.23,
    Fcl_MTH_Up: 0.19,
  },
  cat_nya: {
    Fcl_EYE_Joy: 1,
    Fcl_BRW_Fun: 0.42,
    Fcl_MTH_SkinFung: 0.55,
    Fcl_HA_Fung1: 0.76,
    Fcl_MTH_Fun: 0.19,
    Fcl_MTH_A: 0.22,
  },
  smug: {
    Fcl_EYE_Fun: 0.21,
    Fcl_EYE_Joy_R: 0.15,
    Fcl_BRW_Fun: 0.44,
    Fcl_MTH_Fun: 0.27,
    Fcl_MTH_Up: 0.51,
    Fcl_MTH_SkinFung_L: 0.17,
  },
  teasing: {
    Fcl_EYE_Close_R: 1,
    Fcl_EYE_Joy_L: 0.19,
    Fcl_BRW_Fun: 0.42,
    Fcl_MTH_SkinFung_L: 0.39,
    Fcl_MTH_Fun: 0.28,
    Fcl_MTH_E: 0.29,
    Fcl_HA_Fung2: 0.58,
  },
  flirty: {
    Fcl_EYE_Fun: 0.14,
    Fcl_EYE_Joy_L: 0.14,
    Fcl_BRW_Joy: 0.28,
    Fcl_MTH_Fun: 0.49,
    Fcl_MTH_Up: 0.29,
    Fcl_MTH_A: 0.08,
  },
  kiss: {
    Fcl_EYE_Close: 1,
    Fcl_BRW_Joy: 0.16,
    Fcl_MTH_U: 0.42,
    Fcl_MTH_Small: 0.19,
  },
  air_kiss: {
    Fcl_EYE_Close_L: 1,
    Fcl_EYE_Joy_R: 0.11,
    Fcl_BRW_Fun: 0.26,
    Fcl_MTH_U: 0.27,
    Fcl_MTH_O: 0.12,
    Fcl_MTH_Up: 0.18,
  },
  seductive: {
    Fcl_EYE_Close: 0.19,
    Fcl_BRW_Fun: 0.2,
    Fcl_MTH_Fun: 0.18,
    Fcl_MTH_Up: 0.27,
    Fcl_MTH_A: 0.12,
  },
  startled: {
    Fcl_BRW_Surprised: 0.48,
    Fcl_EYE_Surprised: 0.31,
    Fcl_MTH_Surprised: 0.26,
    Fcl_MTH_Small: 0.14,
  },
  shocked: {
    Fcl_BRW_Surprised: 0.81,
    Fcl_EYE_Surprised: 0.63,
    Fcl_MTH_O: 0.65,
    Fcl_MTH_Large: 0.09,
  },
  pout: {
    Fcl_BRW_Sorrow: 0.23,
    Fcl_BRW_Angry: 0.21,
    Fcl_EYE_Spread: 0.12,
    Fcl_MTH_Small: 0.37,
    Fcl_MTH_Down: 0.34,
    Fcl_MTH_U: 0.18,
  },
  tsundere: {
    Fcl_BRW_Angry: 0.48,
    Fcl_EYE_Angry: 0.22,
    Fcl_EYE_Joy_R: 0.06,
    Fcl_MTH_U: 0.1,
    Fcl_MTH_Down: 0.23,
    Fcl_MTH_Small: 0.12,
  },
  annoyed: {
    Fcl_BRW_Angry: 0.32,
    Fcl_EYE_Close: 0.18,
    Fcl_EYE_Angry: 0.21,
    Fcl_MTH_Down: 0.42,
    Fcl_MTH_Close: 0.12,
  },
  fierce: {
    Fcl_BRW_Angry: 0.65,
    Fcl_EYE_Angry: 0.47,
    Fcl_MTH_Angry: 0.41,
    Fcl_MTH_E: 0.22,
    Fcl_HA_Fung1: 0.35,
  },
  sleepy: {
    Fcl_EYE_Close: 0.4,
    Fcl_BRW_Sorrow: 0.21,
    Fcl_MTH_Small: 0.14,
    Fcl_MTH_A: 0.08,
  },
  yawn: {
    Fcl_EYE_Close: 1,
    Fcl_BRW_Sorrow: 0.35,
    Fcl_MTH_O: 0.59,
    Fcl_MTH_A: 0.13,
    Fcl_MTH_Small: 0.11,
  },
  dreamy: {
    Fcl_EYE_Close: 0.18,
    Fcl_BRW_Joy: 0.26,
    Fcl_MTH_Fun: 0.35,
    Fcl_MTH_Up: 0.16,
    Fcl_MTH_A: 0.05,
  },
  shy: {
    Fcl_BRW_Sorrow: 0.34,
    Fcl_EYE_Joy: 0.08,
    Fcl_MTH_Small: 0.14,
    Fcl_MTH_Fun: 0.31,
    Fcl_MTH_Up: 0.16,
  },
  bashful: {
    Fcl_BRW_Sorrow: 0.29,
    Fcl_EYE_Joy: 1,
    Fcl_MTH_Fun: 0.45,
    Fcl_MTH_Up: 0.19,
    Fcl_MTH_A: 0.1,
  },
  puppy_eyes: {
    Fcl_BRW_Sorrow: 0.65,
    Fcl_EYE_Spread: 0.28,
    Fcl_EYE_Sorrow: 0.07,
    Fcl_MTH_Small: 0.2,
    Fcl_MTH_Down: 0.22,
    Fcl_MTH_U: 0.09,
  },
  melancholy: {
    Fcl_BRW_Sorrow: 0.49,
    Fcl_EYE_Sorrow: 0.34,
    Fcl_MTH_Sorrow: 0.34,
    Fcl_MTH_Small: 0.09,
  },
  crying: {
    Fcl_BRW_Sorrow: 0.87,
    Fcl_EYE_Close: 1,
    Fcl_MTH_Sorrow: 0.49,
    Fcl_MTH_A: 0.16,
  },
  deadpan: {
    Fcl_EYE_Close: 0.18,
    Fcl_MTH_Close: 0.32,
    Fcl_MTH_Down: 0.06,
  },
  yandere: {
    Fcl_EYE_Spread: 0.33,
    Fcl_BRW_Sorrow: 0.22,
    Fcl_MTH_Fun: 0.55,
    Fcl_MTH_Up: 0.25,
    Fcl_MTH_A: 0.07,
  },
  sparkle: {
    Fcl_EYE_Spread: 0.26,
    Fcl_BRW_Surprised: 0.44,
    Fcl_MTH_Joy: 0.4,
    Fcl_MTH_Fun: 0.19,
  },
  giggle: {
    Fcl_EYE_Joy: 0.26,
    Fcl_BRW_Joy: 0.38,
    Fcl_MTH_Joy: 0.2,
    Fcl_MTH_I: 0.17,
    Fcl_MTH_Fun: 0.29,
    Fcl_MTH_Up: 0.16,
  },
  cheeky_fang: {
    Fcl_EYE_Fun: 0.15,
    Fcl_EYE_Joy_L: 0.13,
    Fcl_BRW_Fun: 0.34,
    Fcl_MTH_E: 0.31,
    Fcl_MTH_Fun: 0.27,
    Fcl_MTH_Up: 0.18,
    Fcl_HA_Fung1: 0.87,
  },
  relaxed: {
    Fcl_EYE_Close: 0.08,
    Fcl_BRW_Joy: 0.12,
    Fcl_MTH_Fun: 0.24,
    Fcl_MTH_Up: 0.08,
  },
};

export const CHEEK_TINT: Record<string, number> = {
  smile: 0.48,
  laugh: 0.65,
  wink: 0.55,
  wink_left: 0.6,
  uwu_bliss: 0.74,
  cat_nya: 0.65,
  smug: 0.34,
  teasing: 0.66,
  flirty: 0.77,
  kiss: 0.68,
  air_kiss: 0.72,
  seductive: 0.54,
  startled: 0.39,
  shocked: 0.45,
  pout: 0.76,
  tsundere: 0.91,
  annoyed: 0.32,
  fierce: 0.28,
  sleepy: 0.34,
  yawn: 0.48,
  dreamy: 0.58,
  shy: 0.9,
  bashful: 1,
  puppy_eyes: 0.62,
  melancholy: 0.3,
  crying: 0.74,
  deadpan: 0.12,
  yandere: 0.51,
  sparkle: 0.67,
  giggle: 0.76,
  cheeky_fang: 0.57,
  relaxed: 0.25,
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
// Pitch, turn and tilt in degrees, relative to the active animation.
export const FACE_ANGLES:Record<string,[number,number,number]>={
  smile:[0,0,2], laugh:[-5,1,-4], wink:[1,-3,-7], wink_left:[-1,4,7],
  uwu_bliss:[3,0,4], cat_nya:[-2,3,-8], smug:[-4,-5,3], teasing:[-2,6,6],
  flirty:[2,-4,5], kiss:[-3,0,1], air_kiss:[-2,-4,-6], seductive:[1,5,-3],
  startled:[-2,1,3], shocked:[-5,0,0], pout:[3,-2,-4], tsundere:[-1,8,3],
  annoyed:[0,-6,-2], fierce:[3,0,0], sleepy:[5,2,6], yawn:[-6,0,3],
  dreamy:[-3,4,6], shy:[5,-5,3], bashful:[4,4,-6], puppy_eyes:[3,0,7],
  melancholy:[5,4,-2], crying:[6,0,-3], deadpan:[0,0,0], yandere:[1,0,-7],
  sparkle:[-3,0,-3], giggle:[2,-4,-5], cheeky_fang:[-2,-5,5], relaxed:[-1,2,1],
};

export function protectsLids(name:string){
  const r=CUSTOM_EXPRESSIONS[name];
  return !!r && Math.max(r.Fcl_EYE_Close??0,r.Fcl_EYE_Close_R??0,r.Fcl_EYE_Close_L??0,r.Fcl_EYE_Joy??0)>=.9;
}

export function blinkMix(auto:number,both:number,left:number,right:number,held:number){
  // A wink has a single owner. Crossfade a blink already in progress.
  const free=1-Math.min(1,held);
  const unilateral=Math.max(left,right)*free;
  const shared=Math.min(1-unilateral,Math.max(auto,both)*free);
  return {both:shared,left:left*free,right:right*free,room:1-shared-unilateral};
}
