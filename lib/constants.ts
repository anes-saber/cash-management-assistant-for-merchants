export const APP_NAME = "Cash Management Assistant for Merchants";
export const APP_TAGLINE = "DZD cash-flow advisor";
export const APP_VERSION = "0.1.0";

/** One seed drives the whole demo; changing it changes every synthetic figure. */
export const DEMO_SEED = 20261213;

export const GENERATOR_VERSION = "c2-seed/1";

export const DEFAULT_RESERVE_DZD = 20_000;

/** History requested from the data side (roadmap §7: 141-day design minimum). */
export const MIN_HISTORY_DAYS = 150;

export const HORIZON_DAYS = [7, 30] as const;
export const DEFAULT_HORIZON = 30;

export const BAND_LOWER_PERCENTILE = 10;
export const BAND_UPPER_PERCENTILE = 90;
export const BAND_NOMINAL_COVERAGE = 0.8;
