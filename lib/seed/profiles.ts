import type { Scale, Sector } from "@/lib/schemas";

/**
 * A merchant profile is data: it only shapes the synthetic history produced by
 * the generator. The forecast engine never reads a profile field, so adding a
 * sector or a scale is a data change, never a code path (roadmap §3).
 */
export interface MerchantProfile {
  id: string;
  merchantName: string;
  label: string;
  sector: Sector;
  scale: Scale;
  /** Income transactions per average day. */
  dailyIncomeTxCount: number;
  avgTicketDzd: number;
  /** Index 0 = Sunday, matching Date#getUTCDay. */
  weekdayWeights: readonly number[];
  /** Index 0 = January. */
  monthlySeasonality: readonly number[];
  /** Share of receipts taken as cash; the rest is card, QR, or transfer. */
  cashShare: number;
  /** Day-to-day running costs as a share of gross sales (excluding stock invoices). */
  miscExpenseRatio: number;
  demandTrendPerDay: number;
  volatility: number;
  openingBalanceDzd: number;
  reserveDzd: number;
  staffCount: number;
  rent: { amountDzd: number; dayOfMonth: number };
  payroll: { amountDzd: number; dayOfMonth: number };
  supplier: {
    label: string;
    cadenceDays: number;
    amountDzd: number;
    variability: number;
    firstOffsetDays: number;
  };
  tax?: { amountDzd: number; months: readonly number[]; dayOfMonth: number };
  /** A one-off, dated outflow shortly before the forecast window. */
  preDemoOutflow?: {
    daysBeforeAsOf: number;
    amountDzd: number;
    label: string;
  };
  customerPayments: readonly {
    offsetDays: number;
    amountDzd: number;
    lateProbability: number;
    label?: string;
  }[];
}

export const PROFILES: readonly MerchantProfile[] = [
  {
    id: "grocery-micro",
    merchantName: "Épicerie El Nour",
    label: "Corner grocery",
    sector: "grocery",
    scale: "micro",
    dailyIncomeTxCount: 40,
    avgTicketDzd: 450,
    weekdayWeights: [1.0, 0.9, 0.9, 0.92, 0.95, 1.05, 1.18],
    monthlySeasonality: [
      1.03, 1.0, 1.0, 1.02, 1.02, 1.0, 0.98, 0.98, 1.02, 1.0, 1.0, 1.06,
    ],
    cashShare: 0.85,
    miscExpenseRatio: 0.05,
    demandTrendPerDay: 0.0002,
    volatility: 0.16,
    openingBalanceDzd: 110_000,
    reserveDzd: 20_000,
    staffCount: 2,
    rent: { amountDzd: 45_000, dayOfMonth: 5 },
    payroll: { amountDzd: 60_000, dayOfMonth: 30 },
    supplier: {
      label: "Stock delivery — wholesale market",
      cadenceDays: 10,
      amountDzd: 130_000,
      variability: 0.08,
      firstOffsetDays: 2,
    },
    tax: { amountDzd: 85_000, months: [3, 6, 9, 12], dayOfMonth: 20 },
    preDemoOutflow: {
      daysBeforeAsOf: 3,
      amountDzd: 240_000,
      label: "Cold-room equipment purchase",
    },
    customerPayments: [
      {
        offsetDays: 16,
        amountDzd: 15_000,
        lateProbability: 0.2,
        label: "Customer payment — credit sale",
      },
    ],
  },
  {
    id: "wholesaler-small",
    merchantName: "SARL Sahel Distribution",
    label: "Wholesaler",
    sector: "wholesaler",
    scale: "small",
    dailyIncomeTxCount: 10,
    avgTicketDzd: 22_000,
    weekdayWeights: [0.85, 1.05, 1.08, 1.05, 1.0, 0.9, 0.85],
    monthlySeasonality: [
      1.0, 1.0, 1.05, 1.05, 1.0, 0.95, 0.95, 0.95, 1.0, 1.05, 1.0, 1.08,
    ],
    cashShare: 0.25,
    miscExpenseRatio: 0.04,
    demandTrendPerDay: 0.0003,
    volatility: 0.12,
    openingBalanceDzd: 1_500_000,
    reserveDzd: 250_000,
    staffCount: 6,
    rent: { amountDzd: 350_000, dayOfMonth: 5 },
    payroll: { amountDzd: 900_000, dayOfMonth: 30 },
    supplier: {
      label: "Stock delivery — main supplier",
      cadenceDays: 10,
      amountDzd: 1_600_000,
      variability: 0.06,
      firstOffsetDays: 2,
    },
    tax: { amountDzd: 500_000, months: [3, 6, 9, 12], dayOfMonth: 20 },
    customerPayments: [
      {
        offsetDays: 9,
        amountDzd: 350_000,
        lateProbability: 0.25,
        label: "Customer payment — regular client",
      },
      {
        offsetDays: 20,
        amountDzd: 250_000,
        lateProbability: 0.35,
        label: "Customer payment — contract client",
      },
    ],
  },
  {
    id: "cafe-small",
    merchantName: "Café El Manar",
    label: "Café / snack",
    sector: "cafe",
    scale: "small",
    dailyIncomeTxCount: 55,
    avgTicketDzd: 220,
    weekdayWeights: [0.85, 0.8, 0.82, 0.85, 0.95, 1.25, 1.3],
    monthlySeasonality: [
      1.05, 1.05, 1.05, 1.05, 1.08, 1.0, 0.8, 0.8, 1.05, 1.05, 1.0, 1.02,
    ],
    cashShare: 0.9,
    miscExpenseRatio: 0.08,
    demandTrendPerDay: 0,
    volatility: 0.22,
    openingBalanceDzd: 80_000,
    reserveDzd: 15_000,
    staffCount: 2,
    rent: { amountDzd: 38_000, dayOfMonth: 5 },
    payroll: { amountDzd: 55_000, dayOfMonth: 30 },
    supplier: {
      label: "Daily provisions — milk and bread",
      cadenceDays: 7,
      amountDzd: 45_000,
      variability: 0.12,
      firstOffsetDays: 3,
    },
    tax: { amountDzd: 30_000, months: [3, 6, 9, 12], dayOfMonth: 20 },
    customerPayments: [
      { offsetDays: 18, amountDzd: 9_000, lateProbability: 0.15 },
    ],
  },
  {
    id: "clothing-retail",
    merchantName: "Boutique Nour",
    label: "Clothing / textile",
    sector: "clothing",
    scale: "small",
    dailyIncomeTxCount: 22,
    avgTicketDzd: 2_800,
    weekdayWeights: [0.55, 0.5, 0.55, 0.65, 0.85, 1.15, 1.2],
    monthlySeasonality: [
      0.85, 0.9, 1.0, 1.05, 1.05, 0.95, 0.8, 0.8, 1.05, 1.1, 1.15, 1.25,
    ],
    cashShare: 0.55,
    miscExpenseRatio: 0.1,
    demandTrendPerDay: 0,
    volatility: 0.28,
    openingBalanceDzd: 350_000,
    reserveDzd: 50_000,
    staffCount: 2,
    rent: { amountDzd: 80_000, dayOfMonth: 5 },
    payroll: { amountDzd: 90_000, dayOfMonth: 30 },
    supplier: {
      label: "Seasonal stock purchase",
      cadenceDays: 21,
      amountDzd: 850_000,
      variability: 0.15,
      firstOffsetDays: 7,
    },
    tax: { amountDzd: 60_000, months: [3, 6, 9, 12], dayOfMonth: 20 },
    customerPayments: [
      { offsetDays: 22, amountDzd: 40_000, lateProbability: 0.2 },
    ],
  },
  {
    id: "pharmacy",
    merchantName: "Pharmacie El Amel",
    label: "Pharmacy",
    sector: "pharmacy",
    scale: "small",
    dailyIncomeTxCount: 55,
    avgTicketDzd: 900,
    weekdayWeights: [1.0, 1.0, 1.0, 1.0, 1.0, 0.9, 0.9],
    monthlySeasonality: [
      1.05, 1.0, 1.0, 1.0, 1.0, 1.0, 0.95, 0.95, 1.0, 1.0, 1.0, 1.08,
    ],
    cashShare: 0.45,
    miscExpenseRatio: 0.04,
    demandTrendPerDay: 0.0001,
    volatility: 0.12,
    openingBalanceDzd: 300_000,
    reserveDzd: 40_000,
    staffCount: 3,
    rent: { amountDzd: 70_000, dayOfMonth: 5 },
    payroll: { amountDzd: 130_000, dayOfMonth: 30 },
    supplier: {
      label: "Wholesaler invoice — medicines",
      cadenceDays: 7,
      amountDzd: 260_000,
      variability: 0.1,
      firstOffsetDays: 4,
    },
    tax: { amountDzd: 70_000, months: [3, 6, 9, 12], dayOfMonth: 20 },
    customerPayments: [
      { offsetDays: 12, amountDzd: 25_000, lateProbability: 0.3 },
    ],
  },
  {
    id: "hardware",
    merchantName: "Quincaillerie El Bina",
    label: "Hardware / building",
    sector: "hardware",
    scale: "small",
    dailyIncomeTxCount: 7,
    avgTicketDzd: 12_000,
    weekdayWeights: [0.7, 1.0, 1.05, 1.05, 1.0, 0.9, 0.8],
    monthlySeasonality: [
      0.9, 0.9, 1.0, 1.05, 1.1, 1.1, 1.0, 0.95, 1.05, 1.05, 0.95, 0.85,
    ],
    cashShare: 0.35,
    miscExpenseRatio: 0.06,
    demandTrendPerDay: 0,
    volatility: 0.2,
    openingBalanceDzd: 450_000,
    reserveDzd: 60_000,
    staffCount: 2,
    rent: { amountDzd: 90_000, dayOfMonth: 5 },
    payroll: { amountDzd: 110_000, dayOfMonth: 30 },
    supplier: {
      label: "Supplier invoice — building materials",
      cadenceDays: 14,
      amountDzd: 900_000,
      variability: 0.12,
      firstOffsetDays: 5,
    },
    tax: { amountDzd: 90_000, months: [3, 6, 9, 12], dayOfMonth: 20 },
    customerPayments: [
      { offsetDays: 14, amountDzd: 120_000, lateProbability: 0.25 },
    ],
  },
  {
    id: "services-company",
    merchantName: "Bureau d'études Medina",
    label: "Small company / services",
    sector: "services",
    scale: "medium",
    dailyIncomeTxCount: 5,
    avgTicketDzd: 45_000,
    weekdayWeights: [0.3, 1.1, 1.15, 1.15, 1.1, 0.85, 0.35],
    monthlySeasonality: [
      1.0, 1.0, 1.05, 1.05, 1.0, 0.9, 0.8, 0.85, 1.05, 1.05, 1.0, 1.0,
    ],
    cashShare: 0.08,
    miscExpenseRatio: 0.05,
    demandTrendPerDay: 0.0002,
    volatility: 0.18,
    openingBalanceDzd: 900_000,
    reserveDzd: 150_000,
    staffCount: 18,
    rent: { amountDzd: 150_000, dayOfMonth: 5 },
    payroll: { amountDzd: 2_500_000, dayOfMonth: 30 },
    supplier: {
      label: "Subcontractor invoice",
      cadenceDays: 30,
      amountDzd: 2_500_000,
      variability: 0.1,
      firstOffsetDays: 10,
    },
    tax: { amountDzd: 200_000, months: [3, 6, 9, 12], dayOfMonth: 20 },
    customerPayments: [
      { offsetDays: 11, amountDzd: 600_000, lateProbability: 0.3 },
      { offsetDays: 24, amountDzd: 450_000, lateProbability: 0.4 },
    ],
  },
];

/** Two profiles prove scale independence live: one micro, one noticeably larger. */
export const DEMO_PROFILE_IDS: readonly string[] = [
  "grocery-micro",
  "wholesaler-small",
];

const PROFILES_BY_ID = new Map(PROFILES.map((profile) => [profile.id, profile]));

export function getProfile(id: string): MerchantProfile {
  const profile = PROFILES_BY_ID.get(id);
  if (!profile) throw new Error(`Unknown merchant profile: ${id}`);
  return profile;
}
