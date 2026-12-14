import type { EventCategory, Scale, Sector } from "@/lib/schemas";

/** Human labels shared by pages, narratives, and the merchant switcher. */

export const EVENT_CATEGORY_LABELS: Record<EventCategory, string> = {
  rent: "Rent",
  salary: "Payroll",
  supplier_invoice: "Supplier invoice",
  customer_payment: "Customer payment",
  tax: "Tax",
  other: "Other",
};

export const SECTOR_LABELS: Record<Sector, string> = {
  grocery: "Grocery",
  cafe: "Café",
  clothing: "Clothing",
  pharmacy: "Pharmacy",
  hardware: "Hardware",
  wholesaler: "Wholesaler",
  services: "Services",
};

export const SCALE_LABELS: Record<Scale, string> = {
  micro: "Micro",
  small: "Small",
  medium: "Medium",
};
