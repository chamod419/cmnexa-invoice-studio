export const currencies = ["LKR", "USD", "GBP", "EUR", "AUD"] as const;
export type Currency = (typeof currencies)[number];

export type LineItem = {
  id: number;
  description: string;
  quantity: string;
  price: string;
};

export type Quote = {
  businessName: string;
  customerName: string;
  title: string;
  issueDate: string;
  validUntil: string;
  currency: Currency;
  items: LineItem[];
  discount: string;
  tax: string;
  notes: string;
};

const zero = BigInt(0);

export function newItem(id: number): LineItem {
  return { id, description: "", quantity: "1", price: "" };
}

export function newQuote(): Quote {
  return {
    businessName: "",
    customerName: "",
    title: "",
    issueDate: "",
    validUntil: "",
    currency: "LKR",
    items: [newItem(1)],
    discount: "",
    tax: "",
    notes: "",
  };
}

function localDateInput(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function sampleQuote(): Quote {
  const today = new Date();
  const expiry = new Date(today);
  expiry.setDate(expiry.getDate() + 14);

  return {
    ...newQuote(),
    businessName: "CMNexa",
    customerName: "Selani Restaurant",
    title: "Restaurant POS software setup",
    issueDate: localDateInput(today),
    validUntil: localDateInput(expiry),
    items: [
      { id: 1, description: "POS licence and setup", quantity: "1", price: "80000" },
      { id: 2, description: "Configuration and training", quantity: "1", price: "15000" },
    ],
    notes: "A deposit of LKR 30,000 is due on acceptance. The balance is due after installation.",
  };
}

function decimalUnits(value: string, places: number) {
  const input = value.trim();
  if (!/^\d{1,7}(\.\d{1,3})?$/.test(input)) return null;

  const [whole, fraction = ""] = input.split(".");
  if (fraction.length > places) return null;

  return BigInt(whole + fraction.padEnd(places, "0"));
}

function percentage(value: string) {
  if (!value.trim()) return zero;

  const rate = decimalUnits(value, 2);
  return rate !== null && rate <= BigInt(10_000) ? rate : null;
}

function roundDivide(value: bigint, divisor: bigint) {
  return (value + divisor / BigInt(2)) / divisor;
}

function lineTotal(item: LineItem) {
  const quantity = decimalUnits(item.quantity, 3);
  const price = decimalUnits(item.price, 2);

  if (quantity === null || quantity === zero || price === null) return null;

  return roundDivide(quantity * price, BigInt(1000));
}

export function calculateQuote(quote: Quote) {
  const lines = quote.items.map(lineTotal);
  const subtotal = lines.reduce<bigint>((sum, line) => sum + (line ?? zero), zero);
  const discountRate = percentage(quote.discount);
  const taxRate = percentage(quote.tax);
  const discount = roundDivide(subtotal * (discountRate ?? zero), BigInt(10_000));
  const taxable = subtotal - discount;
  const tax = roundDivide(taxable * (taxRate ?? zero), BigInt(10_000));

  return {
    lines,
    subtotal,
    discount,
    tax,
    total: taxable + tax,
    complete:
      discountRate !== null &&
      taxRate !== null &&
      lines.every((line) => line !== null),
  };
}

const wholeAmount = new Intl.NumberFormat("en-GB");

export function formatAmount(value: bigint) {
  const whole = wholeAmount.format(value / BigInt(100));
  const cents = String(value % BigInt(100)).padStart(2, "0");

  return `${whole}.${cents}`;
}

export function formatPrice(value: string) {
  const cents = decimalUnits(value, 2);
  return cents === null ? "—" : formatAmount(cents);
}

function parseDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return null;

  const date = new Date(`${value}T00:00:00Z`);

  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    return null;
  }

  return date;
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDate(value: string) {
  const date = parseDate(value);
  return date ? dateFormat.format(date) : "—";
}

export function validateQuote(quote: Quote) {
  if (!quote.businessName.trim()) return "Enter your business name.";
  if (!quote.customerName.trim()) return "Enter the customer name.";

  if (!parseDate(quote.issueDate) || !parseDate(quote.validUntil)) {
    return "Enter the issue date and the expiry date.";
  }

  if (quote.validUntil < quote.issueDate) {
    return "The expiry date must be on or after the issue date.";
  }

  for (const [index, item] of quote.items.entries()) {
    if (!item.description.trim()) return `Enter a description for item ${index + 1}.`;

    if (lineTotal(item) === null) {
      return `Check item ${index + 1}. Enter a positive quantity and a valid unit price.`;
    }
  }

  if (percentage(quote.discount) === null || percentage(quote.tax) === null) {
    return "Enter discount and tax rates between 0% and 100%, with up to two decimal places.";
  }

  return null;
}