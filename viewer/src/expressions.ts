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
  startled: {
    Fcl_BRW_Surprised: 0.8,
    Fcl_EYE_Surprised: 0.6,
    Fcl_EYE_Spread: 0.45,
    Fcl_MTH_Surprised: 0.75,
  },
  pout: {
    Fcl_BRW_Angry: 0.65,
    Fcl_EYE_Angry: 0.3,
    Fcl_MTH_Angry: 0.55,
    Fcl_MTH_Down: 0.35,
  },
  sleepy: {
    Fcl_EYE_Close: 0.8,
    Fcl_BRW_Sorrow: 0.25,
    Fcl_MTH_Small: 0.45,
  },
  shy: {
    Fcl_BRW_Sorrow: 0.4,
    Fcl_EYE_Spread: 0.25,
    Fcl_MTH_Small: 0.55,
    Fcl_MTH_Up: 0.35,
  },
};

export const TALK_EXPRESSION: ExpressionRecipe = {
  Fcl_MTH_Joy: 0.28,
  Fcl_BRW_Joy: 0.15,
};

export const CUSTOM_EXPRESSION_ORDER = ["smile", "laugh", "wink", "startled", "pout", "sleepy", "shy"];

export function isCustomExpression(name: unknown) {
  return typeof name === "string" && Object.hasOwn(CUSTOM_EXPRESSIONS, name.trim().toLowerCase());
}

export function customExpressionKey(name: unknown): string | null {
  if (typeof name !== "string") return null;
  const key = name.trim().toLowerCase();
  return Object.hasOwn(CUSTOM_EXPRESSIONS, key) ? key : null;
}
