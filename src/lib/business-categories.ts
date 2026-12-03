import type { LayoutPreference } from "./quotation-studio";

// type LayoutId = (typeof layouts)[number]["id"];

export type BusinessCategory = {
  id: string;
  name: string;
  referenceLabel: string;
  unit: string;
  recommendedLayouts: readonly LayoutPreference[];
  starters: readonly string[];
};

type CategoryGroup = {
  name: string;
  categories: readonly BusinessCategory[];
};

const defaultCategory: BusinessCategory = {
  id: "general",
  name: "General business or other",
  referenceLabel: "Item reference",
  unit: "unit",
  recommendedLayouts: ["ledger", "letterhead"],
  starters: ["Product", "Service", "Delivery"],
};

export const defaultCategoryId = defaultCategory.id;

export const categoryGroups = [
  {
    name: "Technology and professional services",
    categories: [
      { id: "software", name: "Software company", referenceLabel: "Project reference", unit: "service",
        recommendedLayouts: ["proposal", "brief"], starters: ["Discovery and planning", "Development", "Support and maintenance"] },
      { id: "it-parts", name: "IT equipment and computer parts", referenceLabel: "Model or part number", unit: "pcs",
        recommendedLayouts: ["blueprint", "ledger"], starters: ["Computer component", "Accessory", "Installation service"] },
      { id: "it-repair", name: "Computer and device repair", referenceLabel: "Device model", unit: "service",
        recommendedLayouts: ["brief", "ledger"], starters: ["Diagnostics", "Replacement part", "Repair labour"] },
      { id: "mobile", name: "Mobile phones and accessories", referenceLabel: "Model or SKU", unit: "pcs",
        recommendedLayouts: ["minimal", "ledger"], starters: ["Mobile device", "Accessory", "Setup service"] },
      { id: "network", name: "Networking and CCTV", referenceLabel: "Model or specification", unit: "unit",
        recommendedLayouts: ["blueprint", "proposal"], starters: ["Network equipment", "Camera", "Installation"] },
      { id: "agency", name: "Design and marketing agency", referenceLabel: "Deliverable reference", unit: "service",
        recommendedLayouts: ["centered", "proposal"], starters: ["Creative design", "Campaign management", "Content production"] },
      { id: "consulting", name: "Consultancy and training", referenceLabel: "Engagement reference", unit: "hour",
        recommendedLayouts: ["letterhead", "brief"], starters: ["Consultation", "Workshop", "Written report"] },
    ],
  },
  {
    name: "Retail and wholesale",
    categories: [
      { id: "books", name: "Bookshop and stationery", referenceLabel: "ISBN or SKU", unit: "copy",
        recommendedLayouts: ["ledger", "classic"], starters: ["Book title", "Stationery item", "School supply pack"] },
      { id: "furniture", name: "Furniture and homewares", referenceLabel: "Model or dimensions", unit: "unit",
        recommendedLayouts: ["centered", "minimal"], starters: ["Furniture item", "Custom finish", "Delivery and assembly"] },
      { id: "grocery", name: "Grocery and supermarket", referenceLabel: "Barcode or SKU", unit: "pack",
        recommendedLayouts: ["ledger", "statement"], starters: ["Grocery item", "Bulk pack", "Delivery"] },
      { id: "apparel", name: "Clothing and uniforms", referenceLabel: "Style, size or SKU", unit: "pcs",
        recommendedLayouts: ["minimal", "centered"], starters: ["Garment", "Embroidery", "Uniform pack"] },
      { id: "beauty", name: "Beauty and cosmetics retail", referenceLabel: "Variant or SKU", unit: "pcs",
        recommendedLayouts: ["centered", "classic"], starters: ["Beauty product", "Gift set", "Delivery"] },
      { id: "office", name: "Office and school supplies", referenceLabel: "Product code", unit: "pack",
        recommendedLayouts: ["letterhead", "ledger"], starters: ["Office supply", "School supply", "Bulk pack"] },
      { id: "wholesale", name: "Wholesale and distribution", referenceLabel: "SKU or carton code", unit: "carton",
        recommendedLayouts: ["statement", "ledger"], starters: ["Wholesale product", "Carton pack", "Delivery charge"] },
    ],
  },
  {
    name: "Automotive and industrial",
    categories: [
      { id: "spares", name: "Vehicle spare parts", referenceLabel: "OEM or part number", unit: "pcs",
        recommendedLayouts: ["blueprint", "ledger"], starters: ["Replacement part", "Filter", "Gasket or fitting"] },
      { id: "garage", name: "Automotive workshop", referenceLabel: "Vehicle or job reference", unit: "service",
        recommendedLayouts: ["statement", "brief"], starters: ["Inspection", "Replacement part", "Workshop labour"] },
      { id: "tyres", name: "Tyres and batteries", referenceLabel: "Size or model", unit: "pcs",
        recommendedLayouts: ["ledger", "statement"], starters: ["Tyre", "Battery", "Fitting"] },
      { id: "industrial", name: "Industrial supplies", referenceLabel: "Specification or SKU", unit: "unit",
        recommendedLayouts: ["blueprint", "letterhead"], starters: ["Industrial component", "Consumable", "Delivery"] },
      { id: "machinery", name: "Machinery and equipment", referenceLabel: "Model or asset number", unit: "unit",
        recommendedLayouts: ["blueprint", "proposal"], starters: ["Equipment", "Commissioning", "Training"] },
      { id: "rental", name: "Equipment rental", referenceLabel: "Asset reference", unit: "day",
        recommendedLayouts: ["statement", "brief"], starters: ["Equipment rental", "Mobilisation", "Operator service"] },
      { id: "logistics", name: "Transport and logistics", referenceLabel: "Route or shipment reference", unit: "trip",
        recommendedLayouts: ["ledger", "statement"], starters: ["Transport", "Handling", "Additional stop"] },
    ],
  },
  {
    name: "Construction and property",
    categories: [
      { id: "building", name: "Construction and renovation", referenceLabel: "Work or BOQ reference", unit: "job",
        recommendedLayouts: ["proposal", "blueprint"], starters: ["Site preparation", "Materials", "Labour"] },
      { id: "hardware", name: "Hardware and building materials", referenceLabel: "Material or SKU", unit: "unit",
        recommendedLayouts: ["ledger", "blueprint"], starters: ["Building material", "Hardware fitting", "Delivery"] },
      { id: "interior", name: "Interior design", referenceLabel: "Room or finish reference", unit: "job",
        recommendedLayouts: ["centered", "proposal"], starters: ["Design concept", "Materials and finishes", "Installation"] },
      { id: "electric", name: "Electrical and solar services", referenceLabel: "Rating or model", unit: "unit",
        recommendedLayouts: ["blueprint", "proposal"], starters: ["Electrical materials", "Installation", "Testing"] },
      { id: "plumbing", name: "Plumbing and water systems", referenceLabel: "Pipe or fixture specification", unit: "unit",
        recommendedLayouts: ["blueprint", "ledger"], starters: ["Plumbing fixture", "Pipework", "Installation"] },
      { id: "hvac", name: "Air conditioning and refrigeration", referenceLabel: "Capacity or model", unit: "unit",
        recommendedLayouts: ["blueprint", "brief"], starters: ["Air conditioning unit", "Installation", "Servicing"] },
      { id: "landscape", name: "Landscaping and gardening", referenceLabel: "Area or plant reference", unit: "job",
        recommendedLayouts: ["proposal", "centered"], starters: ["Site preparation", "Plants and materials", "Maintenance"] },
    ],
  },
  {
    name: "Hospitality, events and media",
    categories: [
      { id: "restaurant", name: "Restaurant and catering", referenceLabel: "Menu or package reference", unit: "guest",
        recommendedLayouts: ["classic", "centered"], starters: ["Menu package", "Beverage package", "Service staff"] },
      { id: "hotel", name: "Hotel and accommodation", referenceLabel: "Room or package reference", unit: "night",
        recommendedLayouts: ["classic", "letterhead"], starters: ["Room package", "Meal plan", "Extra service"] },
      { id: "event", name: "Event planning and venues", referenceLabel: "Event or package reference", unit: "event",
        recommendedLayouts: ["centered", "proposal"], starters: ["Venue hire", "Planning service", "Decor and setup"] },
      { id: "photo", name: "Photography and video", referenceLabel: "Package or shoot reference", unit: "session",
        recommendedLayouts: ["minimal", "centered"], starters: ["Photography session", "Editing", "Additional coverage"] },
      { id: "print", name: "Printing, packaging and signage", referenceLabel: "Size, stock or artwork code", unit: "pcs",
        recommendedLayouts: ["blueprint", "statement"], starters: ["Artwork preparation", "Print run", "Finishing"] },
      { id: "travel", name: "Travel and tours", referenceLabel: "Tour or booking reference", unit: "person",
        recommendedLayouts: ["letterhead", "proposal"], starters: ["Tour package", "Accommodation", "Transport"] },
      { id: "bakery", name: "Bakery and confectionery", referenceLabel: "Product or flavour", unit: "box",
        recommendedLayouts: ["centered", "classic"], starters: ["Bakery product", "Custom order", "Delivery"] },
    ],
  },
  {
    name: "Other goods and services",
    categories: [
      defaultCategory,
      { id: "cleaning", name: "Cleaning and facilities", referenceLabel: "Site or service reference", unit: "visit",
        recommendedLayouts: ["brief", "proposal"], starters: ["Cleaning service", "Supplies", "Maintenance visit"] },
      { id: "security", name: "Security and safety services", referenceLabel: "Site or equipment reference", unit: "shift",
        recommendedLayouts: ["statement", "letterhead"], starters: ["Security service", "Equipment", "Site visit"] },
      { id: "agri", name: "Agriculture and garden supplies", referenceLabel: "Variety or product code", unit: "pack",
        recommendedLayouts: ["ledger", "classic"], starters: ["Seed or plant", "Growing supplies", "Delivery"] },
      { id: "medical", name: "Medical and laboratory supplies", referenceLabel: "Model or product reference", unit: "pack",
        recommendedLayouts: ["blueprint", "letterhead"], starters: ["Medical supply", "Lab consumable", "Equipment"] },
      { id: "sports", name: "Sports and fitness equipment", referenceLabel: "Size or model", unit: "unit",
        recommendedLayouts: ["statement", "minimal"], starters: ["Sports equipment", "Accessory", "Assembly"] },
      { id: "gifts", name: "Gifts and promotional products", referenceLabel: "Design or SKU", unit: "pcs",
        recommendedLayouts: ["centered", "minimal"], starters: ["Gift item", "Personalisation", "Packaging"] },
    ],
  },
] satisfies readonly CategoryGroup[];

const categories = categoryGroups.flatMap((group) => group.categories);

export function getBusinessCategory(id: string): BusinessCategory {
  return categories.find((category) => category.id === id) ?? defaultCategory;
}