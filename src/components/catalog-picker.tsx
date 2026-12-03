"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import {
  maxCatalogRows,
  maxWorkbookBytes,
  type CatalogItem,
  type CatalogPreview,
  type CatalogRow,
} from "@/lib/catalog";
import { formatPrice, type Currency } from "@/lib/quotation";

type View = "closed" | "browse" | "import";

type SearchResult = {
  key: string;
  items: CatalogItem[];
  hasMore: boolean;
  error?: string;
};

type ImportResult = {
  inserted: number;
  skipped: number;
  invalid: number;
};

const columnAliases = {
  sku: ["sku", "skuisbn", "isbn", "partnumber", "partno", "barcode", "productcode", "itemcode"],
  name: ["itemname", "productname", "name", "description"],
  price: ["unitprice", "price", "sellingprice", "rate"],
  currency: ["currency", "currencycode"],
  unit: ["unit", "uom", "unitofmeasure"],
};

async function catalogJson<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => null);

  if (!response.ok || !data) {
    throw new Error(data?.error ?? "Catalog request failed.");
  }

  return data as T;
}

async function readCatalogSheet(file: File): Promise<CatalogRow[]> {
  if (!file.name.toLowerCase().endsWith(".xlsx") || file.size > maxWorkbookBytes) {
    throw new Error("Choose an .xlsx file up to 2 MB.");
  }

  const { readSheet } = await import("read-excel-file/browser");
  const sheet = await readSheet(file, 1, { parseNumber: (value) => value });

  if (sheet.length < 2 || sheet.length > maxCatalogRows + 1) {
    throw new Error(`The first worksheet needs a header and 1–${maxCatalogRows} item rows.`);
  }

  function text(value: unknown) {
    return typeof value === "string" ? value.trim() : "";
  }

  const [header, ...data] = sheet;

  const headers = header.map((cell) =>
    text(cell).toLowerCase().replace(/[^a-z0-9]/g, ""),
  );

  function column(aliases: readonly string[]) {
    for (const alias of aliases) {
      const index = headers.indexOf(alias);
      if (index >= 0) return index;
    }

    return -1;
  }

  const sku = column(columnAliases.sku);
  const name = column(columnAliases.name);
  const price = column(columnAliases.price);
  const currency = column(columnAliases.currency);
  const unit = column(columnAliases.unit);

  if (sku < 0 || name < 0 || price < 0) {
    throw new Error("The first row needs SKU, Item Name, and Unit Price columns.");
  }

  const rows = data.map((cells, index) => ({
    row: index + 2,
    sku: text(cells[sku]),
    name: text(cells[name]),
    price: text(cells[price]),
    currency: text(cells[currency]),
    unit: text(cells[unit]),
  })).filter((row) => row.sku || row.name || row.price || row.currency || row.unit);

  if (!rows.length) throw new Error("The first worksheet has no item rows.");

  return rows;
}

function sendRows<T>(mode: "preview" | "import", rows: CatalogRow[]) {
  return fetch("/api/catalog", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode, rows }),
  }).then((response) => catalogJson<T>(response));
}

export function CatalogPicker({
  currency,
  defaultCurrency,
  onAdd,
  disabled,
}: {
  currency: Currency;
  defaultCurrency: Currency;
  onAdd: (item: CatalogItem) => void;
  disabled: boolean;
}) {
  const [view, setView] = useState<View>("closed");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [rows, setRows] = useState<CatalogRow[]>([]);
  const [preview, setPreview] = useState<CatalogPreview | null>(null);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const key = `${currency}:${query.trim()}:${refresh}`;
  const visibleResults = results?.key === key ? results : null;

  useEffect(() => {
    if (view !== "browse") return;

    const controller = new AbortController();

    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: query.trim(), currency });
        const response = await fetch(`/api/catalog?${params}`, {
          signal: controller.signal,
        });
        const data = await catalogJson<{ items: CatalogItem[]; hasMore: boolean }>(response);

        if (!controller.signal.aborted) setResults({ ...data, key });
      } catch (error) {
        if (!controller.signal.aborted) {
          setResults({
            key,
            items: [],
            hasMore: false,
            error: error instanceof Error ? error.message : "Could not search the catalog.",
          });
        }
      }
    }, 200);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [currency, key, query, view]);

  async function loadWorkbook(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    setRows([]);
    setPreview(null);
    setFileName(file.name);
    setError("");
    setNotice("");
    setBusy(true);

    try {
      const parsed = await readCatalogSheet(file);
      const checked = await sendRows<CatalogPreview>("preview", parsed);

      setRows(parsed);
      setPreview(checked);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not preview the workbook.");
    } finally {
      setBusy(false);
    }
  }

  async function saveWorkbook() {
    if (busy || !preview?.newCount) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {
      const result = await sendRows<ImportResult>("import", rows);

      setRows([]);
      setPreview(null);
      setFileName("");
      setNotice(
        `${result.inserted} saved, ${result.skipped} existing SKUs skipped, ${result.invalid} invalid rows skipped.`,
      );
      setQuery("");
      setRefresh((value) => value + 1);
      setView("browse");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save the catalog.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="catalog-picker">
      <div className="actions">
        <button
          className="button"
          type="button"
          disabled={busy}
          aria-expanded={view === "browse"}
          onClick={() => setView(view === "browse" ? "closed" : "browse")}
        >
          Add from catalog
        </button>

        <button
          className="button"
          type="button"
          disabled={busy}
          aria-expanded={view === "import"}
          onClick={() => setView(view === "import" ? "closed" : "import")}
        >
          Import Excel
        </button>
      </div>

      {notice && <p className="hint" role="status">{notice}</p>}
      {error && <p className="error" role="alert">{error}</p>}

      {view === "browse" && (
        <div className="catalog-panel">
          <label className="field">
            <span>Search products by name or SKU</span>
            <input
              type="search"
              value={query}
              maxLength={80}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>

          <p className="hint">Showing items priced in {currency}.</p>

          {!visibleResults && (
            <p className="hint" role="status">Searching catalog…</p>
          )}

          {visibleResults?.error && (
            <p className="error" role="alert">{visibleResults.error}</p>
          )}

          {visibleResults && !visibleResults.error && (
            visibleResults.items.length ? (
              <ul className="catalog-list">
                {visibleResults.items.map((item) => (
                  <li key={item.sku} className="catalog-row">
                    <div>
                      <strong>{item.name}</strong>
                      <p className="hint">{item.sku}{item.unit && ` · ${item.unit}`}</p>
                    </div>

                    <button
                      className="button"
                      type="button"
                      disabled={disabled}
                      aria-label={`Add ${item.name} (${item.sku})`}
                      onClick={() => {
                        onAdd(item);
                        setNotice(`Added ${item.name} (${item.sku}) to the quotation.`);
                      }}
                    >
                      Add {item.currency} {formatPrice(item.price)}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="hint">No matching products. Import Excel or add an item manually.</p>
            )
          )}

          {visibleResults?.hasMore && (
            <p className="hint">Search for a name or SKU to see more matches.</p>
          )}
        </div>
      )}

      {view === "import" && (
        <div className="catalog-panel">
          <p className="hint">
            Put SKU, Item Name and Unit Price in row 1 of the first worksheet.
            Currency and Unit are optional. A blank currency uses {defaultCurrency}.
          </p>

          <label className="field">
            <span>Excel workbook</span>
            <input
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              disabled={busy}
              onChange={loadWorkbook}
            />
          </label>

          {busy && <p className="hint" role="status">Please wait…</p>}

          {preview && (
            <div className="catalog-preview">
              <p><strong>{fileName}</strong></p>
              <p className="hint">
                {preview.newCount} new, {preview.existingCount} existing SKUs, {preview.issues.length} invalid rows.
              </p>

              {preview.examples.length > 0 && (
                <ul className="catalog-list">
                  {preview.examples.map((item) => (
                    <li key={item.sku} className="catalog-row">
                      <div>
                        <strong>{item.name}</strong>
                        <p className="hint">{item.sku}</p>
                      </div>
                      <span>{item.currency} {formatPrice(item.price)}</span>
                    </li>
                  ))}
                </ul>
              )}

              {preview.issues.length > 0 && (
                <details>
                  <summary>Review invalid rows</summary>
                  <ul className="catalog-issues">
                    {preview.issues.map((issue, index) => (
                      <li key={index}>Row {issue.row} — {issue.message}</li>
                    ))}
                  </ul>
                </details>
              )}

              <button
                className="button primary"
                type="button"
                onClick={saveWorkbook}
                disabled={busy || preview.newCount === 0}
              >
                Save {preview.newCount} new items
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}