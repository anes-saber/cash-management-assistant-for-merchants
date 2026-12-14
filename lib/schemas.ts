import { z } from "zod";

/**
 * Runtime validation at every boundary: API requests, CSV imports, and the
 * JSON store. The persisted formats are defined here once.
 */

export const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD")
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return (
      !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  }, "invalid calendar date");

export const isoDateTimeSchema = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), "invalid ISO datetime");

/** Amounts are positive integer DZD. Direction is carried by type/direction. */
export const amountDzdSchema = z
  .number()
  .int()
  .positive("amount must be a positive integer in DZD");

export const sectorSchema = z.enum([
  "grocery",
  "cafe",
  "clothing",
  "pharmacy",
  "hardware",
  "wholesaler",
  "services",
]);

export const scaleSchema = z.enum(["micro", "small", "medium"]);

export const transactionTypeSchema = z.enum(["income", "expense"]);

export const paymentMethodSchema = z.enum(["cash", "card", "qr", "transfer"]);

export const eventDirectionSchema = z.enum(["in", "out"]);

export const eventCategorySchema = z.enum([
  "rent",
  "salary",
  "supplier_invoice",
  "customer_payment",
  "tax",
  "other",
]);

export const recurrenceSchema = z.enum(["none", "weekly", "monthly"]);

export const eventStatusSchema = z.enum(["expected", "paid", "late"]);

export const scenarioTypeSchema = z.enum([
  "late_invoice",
  "extra_expense",
  "payment_delay",
]);

export const provenanceSchema = z.object({
  origin: z.string().min(1),
  generatorVersion: z.string().min(1),
  generatedAt: isoDateTimeSchema,
  fieldsSynthetic: z.array(z.string().min(1)),
  license: z.string().min(1),
  preprocessing: z.string().min(1),
  notes: z.string(),
});

export const merchantSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  profileId: z.string().min(1),
  sector: sectorSchema,
  scale: scaleSchema,
  openingBalanceDzd: z.number().int().nonnegative(),
  reserveDzd: z.number().int().nonnegative(),
  currency: z.literal("DZD"),
  createdAt: isoDateTimeSchema,
  dataProvenance: provenanceSchema,
});

export const transactionSchema = z.object({
  id: z.string().min(1),
  merchantId: z.string().min(1),
  date: dateOnlySchema,
  type: transactionTypeSchema,
  category: z.string().min(1),
  label: z.string().min(1),
  amountDzd: amountDzdSchema,
  method: paymentMethodSchema,
  isScheduledEvent: z.boolean(),
  eventId: z.string().min(1).optional(),
});

export const merchantEventSchema = z.object({
  id: z.string().min(1),
  merchantId: z.string().min(1),
  dueDate: dateOnlySchema,
  direction: eventDirectionSchema,
  category: eventCategorySchema,
  amountDzd: amountDzdSchema,
  recurrence: recurrenceSchema,
  lateProbability: z.number().min(0).max(1),
  status: eventStatusSchema,
  label: z.string().min(1).optional(),
});

export const scenarioSchema = z.object({
  id: z.string().min(1),
  merchantId: z.string().min(1),
  type: scenarioTypeSchema,
  targetEventId: z.string().min(1).optional(),
  shiftDays: z.number().int().min(0),
  amountDzd: amountDzdSchema.optional(),
  label: z.string().min(1).optional(),
});

export const databaseSchema = z.object({
  merchants: z.array(merchantSchema),
  transactions: z.array(transactionSchema),
  events: z.array(merchantEventSchema),
  scenarios: z.array(scenarioSchema),
  meta: z.object({
    seed: z.number().int(),
    generatorVersion: z.string().min(1),
    generatedAt: isoDateTimeSchema,
  }),
});

/** CSV contract with the AI/data teammate — §5 of the roadmap. */
export const csvTransactionRowSchema = z.object({
  date: dateOnlySchema,
  type: transactionTypeSchema,
  category: z.string().min(1),
  label: z.string().min(1),
  amount_dzd: amountDzdSchema,
  method: paymentMethodSchema,
});

export const csvEventRowSchema = z.object({
  due_date: dateOnlySchema,
  direction: eventDirectionSchema,
  category: eventCategorySchema,
  amount_dzd: amountDzdSchema,
  recurrence: recurrenceSchema,
  late_probability: z.number().min(0).max(1),
});

export const CSV_TRANSACTION_HEADERS = [
  "date",
  "type",
  "category",
  "label",
  "amount_dzd",
  "method",
] as const;

export const CSV_EVENT_HEADERS = [
  "due_date",
  "direction",
  "category",
  "amount_dzd",
  "recurrence",
  "late_probability",
] as const;

export type Sector = z.infer<typeof sectorSchema>;
export type Scale = z.infer<typeof scaleSchema>;
export type Provenance = z.infer<typeof provenanceSchema>;
export type Merchant = z.infer<typeof merchantSchema>;
export type Transaction = z.infer<typeof transactionSchema>;
export type TransactionType = z.infer<typeof transactionTypeSchema>;
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;
export type MerchantEvent = z.infer<typeof merchantEventSchema>;
export type EventDirection = z.infer<typeof eventDirectionSchema>;
export type EventCategory = z.infer<typeof eventCategorySchema>;
export type Recurrence = z.infer<typeof recurrenceSchema>;
export type EventStatus = z.infer<typeof eventStatusSchema>;
export type Scenario = z.infer<typeof scenarioSchema>;
export type ScenarioType = z.infer<typeof scenarioTypeSchema>;
export type Database = z.infer<typeof databaseSchema>;
export type CsvTransactionRow = z.infer<typeof csvTransactionRowSchema>;
export type CsvEventRow = z.infer<typeof csvEventRowSchema>;
