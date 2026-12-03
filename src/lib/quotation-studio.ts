import {
  newItem,
  newQuote,
  sampleQuote,
  validateQuote,
  type LineItem,
  type Quote,
} from "./quotation";

import { defaultCategoryId, getBusinessCategory } from "./business-categories";

export const layouts = [
  { id: "executive", name: "Executive" },
  { id: "swiss", name: "Swiss" },
  { id: "editorial", name: "Editorial" },
  { id: "sidebar", name: "Sidebar" },
  { id: "colorblock", name: "Colour Block" },
  { id: "luxe", name: "Luxe" },
  { id: "tech", name: "Tech" },
  { id: "boutique", name: "Boutique" },
  { id: "ledger", name: "Ledger" },
  { id: "diagonal", name: "Diagonal" },
  { id: "split", name: "Split" },
  { id: "poster", name: "Poster" },
] as const;

export const themes = [
  { id: "navy", name: "Navy", swatch: "#14284b" },
  { id: "forest", name: "Forest", swatch: "#17402f" },
  { id: "ocean", name: "Ocean", swatch: "#0b5c73" },
  { id: "clay", name: "Clay", swatch: "#7c2d12" },
  { id: "plum", name: "Plum", swatch: "#4a1d5c" },
  { id: "graphite", name: "Graphite", swatch: "#1b1d22" },
] as const;

export const templates = layouts.flatMap((layout) =>
  themes.map((theme) => ({
    id: `${layout.id}-${theme.id}`,
    name: `${layout.name} / ${theme.name}`,
    layout: layout.id,
    theme: theme.id,
  })),
);

type LayoutId = (typeof layouts)[number]["id"];

const legacyLayouts = {
  letterhead: "executive",
  centered: "boutique",
  blueprint: "tech",
  brief: "swiss",
  classic: "luxe",
  minimal: "swiss",
  statement: "split",
  proposal: "editorial",
} as const satisfies Record<string, LayoutId>;

export type LayoutPreference = LayoutId | keyof typeof legacyLayouts;

export function resolveLayoutPreference(id: string) {
  return Object.hasOwn(legacyLayouts, id)
    ? legacyLayouts[id as keyof typeof legacyLayouts]
    : id;
}

export function resolveTemplate(id: string) {
  const separator = id.lastIndexOf("-");
  const layout = resolveLayoutPreference(id.slice(0, separator));
  const theme = id.slice(separator + 1);

  return templates.find((template) =>
    template.layout === layout && template.theme === theme,
  ) ?? templates[0];
}

export const contactFields = [
  { key: "email", label: "Email", type: "email" },
  { key: "phone", label: "Phone", type: "tel" },
  { key: "taxId", label: "Tax ID", type: "text" },
] as const;

export type Contact = {
  address: string;
  email: string;
  phone: string;
  taxId: string;
};

export type StudioItem = LineItem & {
  unit: string;
  reference: string;
  referenceLabel: string;
};

export type TextDetail =
  | "number"
  | "reference"
  | "scope"
  | "delivery"
  | "payment"
  | "deposit";

export type Details = Record<TextDetail, string> & {
  business: Contact;
  customer: Contact;
  showAcceptance: boolean;
};

export type StudioQuote = Omit<Quote, "items"> & {
  items: StudioItem[];
  categoryId: string;
  details: Details;
  templateId: string;
};

function emptyContact(): Contact {
  return { address: "", email: "", phone: "", taxId: "" };
}

export function studioItem(id: number): StudioItem {
  return { ...newItem(id), unit: "", reference: "", referenceLabel: "" };
}

export function emptyStudioQuote(): StudioQuote {
  return {
    ...newQuote(),
    items: [studioItem(1)],
    categoryId: defaultCategoryId,
    templateId: templates[0].id,
    details: {
      number: "",
      reference: "",
      scope: "",
      delivery: "",
      payment: "",
      deposit: "",
      business: emptyContact(),
      customer: emptyContact(),
      showAcceptance: false,
    },
  };
}

export function studioSample(categoryId = defaultCategoryId): StudioQuote {
  const initial = emptyStudioQuote();
  const sample = sampleQuote();
  const category = getBusinessCategory(categoryId);
  const softwareExample = category.id === defaultCategoryId || category.id === "software";

  const items = softwareExample
    ? sample.items.map((item) => ({ ...studioItem(item.id), ...item, unit: "service" }))
    : category.starters.slice(0, 2).map((description, index) => ({
        ...studioItem(index + 1),
        description,
        price: index === 0 ? "1000" : "500",
      }));

  return {
    ...initial,
    ...sample,
    businessName: softwareExample ? sample.businessName : "Demo Business",
    customerName: softwareExample ? sample.customerName : "Sample Customer",
    title: softwareExample ? sample.title : `Sample ${category.name} quotation`,
    items,
    categoryId: softwareExample ? "software" : category.id,
    notes: "The quotation covers the items listed. Any additional work requires approval.",
    details: {
      ...initial.details,
      number: `Q-${sample.issueDate.slice(0, 4)}-001`,
      reference: softwareExample ? "SEL-POS" : "DEMO",
      scope: softwareExample ? "Set up the restaurant POS software and train the staff." : "",
      delivery: softwareExample ? "Installation date to be agreed after acceptance." : "",
      payment: "The deposit is due on acceptance and the balance after completion.",
      deposit: "30",
      showAcceptance: true,
    },
  };
}

function depositRate(value: string) {
  const text = value.trim();

  if (!text) return BigInt(0);
  if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(text)) return null;

  const [whole, fraction = ""] = text.split(".");
  const rate = BigInt(whole + fraction.padEnd(2, "0"));

  return rate <= BigInt(10_000) ? rate : null;
}

export function calculateDeposit(total: bigint, value: string) {
  const rate = depositRate(value);
  if (rate === null) return null;

  const amount = (total * rate + BigInt(5000)) / BigInt(10_000);
  return { amount, balance: total - amount };
}

export function validateStudioQuote(quote: StudioQuote) {
  if (!quote.details.number.trim()) return "Enter a quotation number.";

  for (const [party, contact] of [
    ["business", quote.details.business],
    ["customer", quote.details.customer],
  ] as const) {
    if (
      contact.email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email.trim())
    ) {
      return `Check the ${party} email address.`;
    }
  }

  if (depositRate(quote.details.deposit) === null) {
    return "Enter a deposit between 0% and 100%, with up to two decimal places.";
  }

  return validateQuote(quote);
}