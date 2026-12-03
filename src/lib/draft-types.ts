import type { StudioQuote } from "./quotation-studio";

export type DraftSnapshot = {
  quote: StudioQuote;
  logo: string | null;
};

export type DraftMeta = {
  id: string;
  version: number;
  updatedAt: string;
};

export type DraftSummary = DraftMeta & {
  title: string;
  customer: string;
  number: string;
};

export type SavedDraft = DraftMeta & DraftSnapshot;

export type DraftList = {
  drafts: DraftSummary[];
  nextCursor: string | null;
};