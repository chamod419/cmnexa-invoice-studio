import { currencies, type Currency } from "./quotation";

export const maxCatalogRows = 500;
export const maxWorkbookBytes = 2 * 1024 * 1024;

export type CatalogItem = {
  sku: string;
  name: string;
  price: string;
  unit: string;
  currency: Currency;
};

export type CatalogRow = {
  row: number;
  sku: string;
  name: string;
  price: string;
  unit: string;
  currency: string;
};

export type CatalogIssue = {
  row: number;
  message: string;
};

export type CatalogPreview = {
  newCount: number;
  existingCount: number;
  issues: CatalogIssue[];
  examples: CatalogItem[];
};

export function isCurrency(value: unknown): value is Currency {
  return currencies.some((currency) => currency === value);
}

export function catalogKey(value: string) {
  return value.normalize("NFKC").trim().toLowerCase();
}

function field(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function validateCatalogRows(rows: unknown[], defaultCurrency: Currency) {
  const items: CatalogItem[] = [];
  const issues: CatalogIssue[] = [];
  const seen = new Set<string>();

  for (const [index, candidate] of rows.entries()) {
    const raw =
      candidate && typeof candidate === "object" && !Array.isArray(candidate)
        ? (candidate as Record<string, unknown>)
        : {};

    const row =
      typeof raw.row === "number" && Number.isSafeInteger(raw.row) && raw.row >= 2
        ? raw.row
        : index + 2;

    const sku = field(raw.sku);
    const name = field(raw.name);
    const price = field(raw.price);
    const unit = field(raw.unit);
    const currency = field(raw.currency).toUpperCase() || defaultCurrency;
    const key = catalogKey(sku);

    if (!sku || sku.length > 80) {
      issues.push({ row, message: "Enter a SKU of 1–80 characters." });
    } else if (!name || name.length > 160) {
      issues.push({ row, message: "Enter an item name of 1–160 characters." });
    } else if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(price)) {
      issues.push({ row, message: "Enter a unit price with up to two decimal places." });
    } else if (!isCurrency(currency)) {
      issues.push({ row, message: "Use LKR, USD, GBP, EUR, or AUD." });
    } else if (unit.length > 24) {
      issues.push({ row, message: "Keep the unit within 24 characters." });
    } else if (seen.has(key)) {
      issues.push({ row, message: "This SKU already appears in the sheet." });
    } else {
      const [whole, decimals = ""] = price.split(".");
      seen.add(key);

      items.push({
        sku,
        name,
        price: `${Number(whole)}.${decimals.padEnd(2, "0")}`,
        unit,
        currency,
      });
    }
  }

  return { items, issues };
}