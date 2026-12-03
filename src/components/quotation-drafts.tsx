"use client";

import { useRef, useState } from "react";
import type {
  DraftList,
  DraftMeta,
  DraftSnapshot,
  DraftSummary,
  SavedDraft,
} from "@/lib/draft-types";

type ActiveDraft = {
  meta: DraftMeta;
  snapshot: DraftSnapshot;
};

class DraftRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function draftRequest<T>(query = "", options?: RequestInit) {
  const response = await fetch(`/api/quotation-drafts${query}`, options);
  const result = await response.json().catch(() => null);

  if (!response.ok || !result) {
    throw new DraftRequestError(
      result?.error ?? "The draft request failed.",
      response.status,
    );
  }

  return result as T;
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function QuotationDrafts({
  quote,
  logo,
  loadingLogo,
  onApply,
  onOpeningChange,
}: DraftSnapshot & {
  loadingLogo: boolean;
  onApply: (snapshot: DraftSnapshot | null) => DraftSnapshot;
  onOpeningChange: (opening: boolean) => void;
}) {
  const [baseline, setBaseline] = useState<DraftSnapshot>(() => ({ quote, logo }));
  const [active, setActive] = useState<ActiveDraft | null>(null);
  const [showList, setShowList] = useState(false);
  const [drafts, setDrafts] = useState<DraftSummary[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "open" | "list" | null>(null);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);

  const pendingId = useRef<string | null>(null);
  const copyId = useRef<string | null>(null);
  const lastSnapshot = active?.snapshot ?? baseline;
  const dirty = quote !== lastSnapshot.quote || logo !== lastSnapshot.logo;
  const disabled = busy !== null || loadingLogo;

  async function saveDraft(asCopy = false) {
    if (disabled) return;

    const snapshot = { quote, logo };
    const known = asCopy ? null : active?.meta;

    setBusy("save");
    setError("");
    setConflict(false);

    try {
      const id =
        known?.id ??
        (asCopy
          ? (copyId.current ??= crypto.randomUUID())
          : (pendingId.current ??= crypto.randomUUID()));

      const { draft } = await draftRequest<{ draft: DraftMeta }>("", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, version: known?.version ?? 0, ...snapshot }),
      });

      setActive({ meta: draft, snapshot });
      setShowList(false);
      pendingId.current = null;
      copyId.current = null;
    } catch (error) {
      setConflict(error instanceof DraftRequestError && error.status === 409);
      setError(error instanceof Error ? error.message : "Could not save the draft.");
    } finally {
      setBusy(null);
    }
  }

  async function loadList(before?: string) {
    if (disabled) return;

    setBusy("list");
    setError("");

    try {
      const query = before ? `?${new URLSearchParams({ before })}` : "";
      const list = await draftRequest<DraftList>(query);

      setDrafts((current) => {
        if (!before) return list.drafts;

        const loadedIds = new Set(current.map((draft) => draft.id));

        return [
          ...current,
          ...list.drafts.filter((draft) => !loadedIds.has(draft.id)),
        ];
      });

      setCursor(list.nextCursor);
      setShowList(true);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not load saved drafts.");
    } finally {
      setBusy(null);
    }
  }

  async function openDraft(id: string) {
    if (
      disabled ||
      (dirty && !window.confirm("Replace the unsaved changes in this editor?"))
    ) {
      return;
    }

    setBusy("open");
    setError("");
    onOpeningChange(true);

    try {
      const { draft } = await draftRequest<{ draft: SavedDraft }>(
        `?${new URLSearchParams({ id })}`,
      );

      const { quote, logo, ...meta } = draft;
      const snapshot = onApply({ quote, logo });

      setActive({ meta, snapshot });
      setShowList(false);
      setConflict(false);
      pendingId.current = null;
      copyId.current = null;
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not open the draft.");
    } finally {
      onOpeningChange(false);
      setBusy(null);
    }
  }

  function startNew() {
    if (
      disabled ||
      (dirty && !window.confirm("Discard the unsaved changes in this editor?"))
    ) {
      return;
    }

    setBaseline(onApply(null));
    setActive(null);
    setShowList(false);
    setError("");
    setConflict(false);
    pendingId.current = null;
    copyId.current = null;
  }

  return (
    <section className="draft-controls" aria-label="Quotation drafts">
      <div className="actions">
        <button
          className="button primary"
          type="button"
          onClick={() => saveDraft()}
          disabled={disabled || Boolean(active && !dirty)}
        >
          {busy === "save" ? "Saving…" : "Save draft"}
        </button>

        <button
          className="button"
          type="button"
          disabled={disabled}
          aria-expanded={showList}
          onClick={() => (showList ? setShowList(false) : loadList())}
        >
          {busy === "list" ? "Loading…" : "Saved drafts"}
        </button>

        <button className="button" type="button" disabled={disabled} onClick={startNew}>
          Start new
        </button>

        {conflict && (
          <button
            className="button"
            type="button"
            disabled={disabled}
            onClick={() => saveDraft(true)}
          >
            Save a copy
          </button>
        )}
      </div>

      <p className="hint" role="status">
        {busy === "open"
          ? "Opening draft…"
          : dirty
            ? "Unsaved changes"
            : active
              ? `Saved ${dateFormat.format(new Date(active.meta.updatedAt))}`
              : "New draft"}
      </p>

      {error && <p className="error" role="alert">{error}</p>}

      {showList && (
        <div className="catalog-panel">
          {drafts.length === 0 ? (
            <p className="hint">No saved drafts yet.</p>
          ) : (
            <ul className="catalog-list">
              {drafts.map((draft) => (
                <li key={draft.id} className="catalog-row">
                  <div>
                    <strong>
                      {draft.title.trim() || draft.number.trim() || "Untitled quotation"}
                    </strong>
                    <p className="hint">
                      {[draft.number, draft.customer, dateFormat.format(new Date(draft.updatedAt))]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>

                  <button
                    className="button"
                    type="button"
                    disabled={disabled}
                    onClick={() => openDraft(draft.id)}
                  >
                    Open
                  </button>
                </li>
              ))}
            </ul>
          )}

          {cursor && (
            <button
              className="button"
              type="button"
              disabled={disabled}
              onClick={() => loadList(cursor)}
            >
              Load more drafts
            </button>
          )}
        </div>
      )}
    </section>
  );
}