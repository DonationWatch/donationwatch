import type { CountryConfig } from "@donationwatch/core/types/country-config";

/** Laws of the Game, law 2: 68 to 70 cm around. */
const BALL_CIRCUMFERENCE = 0.69;
/** All lengths are in meters. */
export const BALL_RADIUS = BALL_CIRCUMFERENCE / (2 * Math.PI);

/** The size that FIFA recommends; the markings are from law 1. */
export const FIELD = {
  length: 105,
  width: 68,
  penaltyDepth: 16.5,
  penaltyWidth: 40.32,
  goalAreaDepth: 5.5,
  goalAreaWidth: 18.32,
  goalWidth: 7.32,
  penaltyMark: 11,
  circle: 9.15,
  corner: 1,
};

/** The goal: its height, and how far the net reaches back. */
export const GOAL_HEIGHT = 2.44;
export const GOAL_DEPTH = 2;

/** Balls side by side: every second row sits in the gaps of the first. */
export const PITCH = BALL_RADIUS * 2;
export const ROW_PITCH = PITCH * (Math.sqrt(3) / 2);
export const COLUMNS = Math.floor(FIELD.length / PITCH - 0.5);
export const ROWS = Math.floor((FIELD.width - PITCH) / ROW_PITCH) + 1;
export const BALLS_PER_FIELD = COLUMNS * ROWS;

const ballsOn = (length: number, width: number) =>
  Math.floor((length * width) / (PITCH * ROW_PITCH));
export const BALLS_PER_PENALTY_AREA = ballsOn(
  FIELD.penaltyDepth,
  FIELD.penaltyWidth,
);
export const BALLS_PER_GOAL_AREA = ballsOn(
  FIELD.goalAreaDepth,
  FIELD.goalAreaWidth,
);

/**
 * Share of the ball that coins fill, the rest is air between them. Discs as
 * flat as a €1 coin fill 51% when poured and 61% when shaken: Zou and Yu,
 * Powder Technology 88 (1996), read between their two nearest discs.
 */
export const COIN_SHARE = 0.55;

interface Coin {
  value: number;
  /** In millimeters. */
  diameter: number;
  thickness: number;
}

const COINS = {
  AUD: { value: 1, diameter: 25, thickness: 2.8 },
  BRL: { value: 1, diameter: 27, thickness: 1.95 },
  CAD: { value: 1, diameter: 26.5, thickness: 1.95 },
  CHF: { value: 1, diameter: 23.2, thickness: 1.55 },
  CZK: { value: 50, diameter: 27.5, thickness: 2.55 },
  EUR: { value: 1, diameter: 23.25, thickness: 2.33 },
  GBP: { value: 1, diameter: 23.23, thickness: 2.8 },
  GEL: { value: 2, diameter: 27, thickness: 2.15 },
  NOK: { value: 20, diameter: 27.5, thickness: 2.2 },
  RSD: { value: 20, diameter: 28, thickness: 2.1 },
  SEK: { value: 10, diameter: 20.5, thickness: 2.9 },
  // from the weight of 10 g: the central bank gives no thickness
  TWD: { value: 50, diameter: 28, thickness: 2.07 },
  UAH: { value: 10, diameter: 23.5, thickness: 2.3 },
  USD: { value: 1, diameter: 26.49, thickness: 2 },
  ZAR: { value: 5, diameter: 26, thickness: 3 },
} satisfies Record<string, Coin>;

const coinOf = (currency: string): Coin =>
  COINS[currency as keyof typeof COINS] ?? COINS.EUR;

/** One digit, or a half: 3,084 becomes 3,000 and 2,577 becomes 2,500. */
const roundRoughly = (value: number): number => {
  const step = 10 ** Math.floor(Math.log10(value)) / 2;
  return Math.round(value / step) * step;
};

export interface BallMeasure {
  /** The money in one ball. Rounded, because the coins never lie the same. */
  ballValue: number;
  coinValue: number;
}

/** How much money in coins fits into a soccer ball. */
export const measureBall = ({
  currency,
}: Pick<CountryConfig, "currency">): BallMeasure => {
  const coin = coinOf(currency);
  const ballVolume = (4 / 3) * Math.PI * (BALL_RADIUS * 1000) ** 3;
  const coinVolume = Math.PI * (coin.diameter / 2) ** 2 * coin.thickness;
  const coins = (ballVolume * COIN_SHARE) / coinVolume;
  return {
    ballValue: roundRoughly(coins * coin.value),
    coinValue: coin.value,
  };
};

/** Three digits are enough: the money in a ball is rounded too. */
export const roundBalls = (balls: number): number => {
  const step =
    10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, balls))) - 2);
  return Math.round(balls / step) * step;
};

/** From this share on, the balls look like a part of the field. */
const MIN_FIELD_SHARE = 0.001;

export interface AreaMeasure {
  /** Covered soccer fields, or `null` for a handful of balls. */
  fields: number | null;
  /** The covered share of a small part of the field that readers know. */
  part: { id: "penalty_area" | "goal_area"; share: number } | null;
}

/** The covered ground, always measured in whole fields. */
export const measureArea = (balls: number): AreaMeasure => {
  const fields = balls / BALLS_PER_FIELD;
  if (fields < MIN_FIELD_SHARE) return { fields: null, part: null };
  if (balls <= BALLS_PER_GOAL_AREA) {
    return {
      fields,
      part: { id: "goal_area", share: balls / BALLS_PER_GOAL_AREA },
    };
  }
  if (balls <= BALLS_PER_PENALTY_AREA) {
    return {
      fields,
      part: { id: "penalty_area", share: balls / BALLS_PER_PENALTY_AREA },
    };
  }
  return { fields, part: null };
};
