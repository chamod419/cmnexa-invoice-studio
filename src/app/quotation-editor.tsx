"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentProps,
} from "react";
import { AuthButton } from "@/components/auth-button";
import {
  BusinessSetup,
  SuggestedItems,
} from "@/components/business-category-picker";
import { CatalogPicker } from "@/components/catalog-picker";
import { QuotationDocument } from "@/components/quotation-document";
import { TemplatePicker } from "@/components/template-picker";
import { getBusinessCategory } from "@/lib/business-categories";
import type { CatalogItem } from "@/lib/catalog";
import { currencies, type Currency } from "@/lib/quotation";
import {
  contactFields,
  emptyStudioQuote,
  resolveTemplate,
  studioItem,
  studioSample,
  validateStudioQuote,
  type Contact,
  type Details,
  type StudioItem,
  type StudioQuote,
  type TextDetail,
} from "@/lib/quotation-studio";
import type { WorkspaceProfile } from "@/lib/workspaces";
import "./quotation-templates.css";

import { QuotationDrafts } from "@/components/quotation-drafts";
import type { DraftSnapshot } from "@/lib/draft-types";


function Input({
  label,
  ...props
}: ComponentProps<"input"> & { label: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input {...props} />
    </label>
  );
}

function TextArea({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <textarea
        rows={2}
        maxLength={1000}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function ContactEditor({
  title,
  contact,
  change,
}: {
  title: string;
  contact: Contact;
  change: (key: keyof Contact, value: string) => void;
}) {
  return (
    <fieldset className="line-item">
      <legend>{title}</legend>

      <div className="field-grid">
        <div className="full-width">
          <TextArea
            label="Address"
            value={contact.address}
            onChange={(value) => change("address", value)}
          />
        </div>

        {contactFields.map(({ key, label, type }) => (
          <Input
            key={key}
            label={label}
            type={type}
            value={contact[key]}
            maxLength={254}
            onChange={(event) => change(key, event.target.value)}
          />
        ))}
      </div>
    </fieldset>
  );
}

const logoTypes = ["image/png", "image/jpeg", "image/webp"];
const maxItems = 50;

const textSections: { key: TextDetail; label: string }[] = [
  { key: "scope", label: "Scope of work" },
  { key: "delivery", label: "Delivery or project timeline" },
  { key: "payment", label: "Payment instructions" },
];

function workspaceDraft(workspace?: WorkspaceProfile): StudioQuote {
  const draft = emptyStudioQuote();
  if (!workspace) return draft;

  return {
    ...draft,
    businessName: workspace.name,
    categoryId: workspace.categoryId,
    currency: workspace.currency,
    templateId: workspace.templateId ?? draft.templateId,
    details: {
      ...draft.details,
      business: workspace.business ?? draft.details.business,
    },
  };
}

export default function QuotationEditor({
  workspace,
}: {
  workspace?: WorkspaceProfile;
}) {
  const [businessDefaults, setBusinessDefaults] = useState(workspace);
  const [quote, setQuote] = useState(() => workspaceDraft(workspace));
  const [logo, setLogo] = useState<string | null>(() => workspace?.logo ?? null);
  const [savingDefaults, setSavingDefaults] = useState(false);
  const [defaultsNotice, setDefaultsNotice] = useState("");
  const [defaultsError, setDefaultsError] = useState("");
  const [loadingLogo, setLoadingLogo] = useState(false);
  const [logoError, setLogoError] = useState("");
  const [printError, setPrintError] = useState("");

  const [openingDraft, setOpeningDraft] = useState(false);
const [draftSession, setDraftSession] = useState(0);

  const previewFrame = useRef<HTMLDivElement>(null);

  const errorBox = useRef<HTMLDivElement>(null);
  const nextId = useRef(3);
  const category = getBusinessCategory(quote.categoryId);
  const itemLimitReached = quote.items.length >= maxItems;

  useEffect(() => {
  const frame = previewFrame.current;
  if (!frame) return;

  const a4Width = 210 * 96 / 25.4;
  const observer = new ResizeObserver(([entry]) => {
    const scale = Math.min(1, entry.contentRect.width / a4Width);
    frame.style.setProperty("--quote-preview-scale", String(scale));
  });

  observer.observe(frame);
  return () => observer.disconnect();
}, []);

  function update<K extends keyof StudioQuote>(key: K, value: StudioQuote[K]) {
    setQuote((current) => ({ ...current, [key]: value }));
  }

  function updateDetail<K extends keyof Details>(key: K, value: Details[K]) {
    setQuote((current) => ({
      ...current,
      details: { ...current.details, [key]: value },
    }));
  }

  function updateContact(
    party: "business" | "customer",
    key: keyof Contact,
    value: string,
  ) {
    setQuote((current) => ({
      ...current,
      details: {
        ...current.details,
        [party]: { ...current.details[party], [key]: value },
      },
    }));
  }

  function updateItem(
    id: number,
    key: keyof Omit<StudioItem, "id">,
    value: string,
  ) {
    setQuote((current) => ({
      ...current,
      items: current.items.map((item) => {
        if (item.id !== id) return item;

        const next = { ...item, [key]: value };

        if (key === "reference") {
          next.referenceLabel = value.trim()
            ? item.referenceLabel || category.referenceLabel
            : "";
        }

        return next;
      }),
    }));
  }

  function insertItem(item: StudioItem, requiredCurrency?: Currency) {
    setQuote((current) => {
      if (requiredCurrency && current.currency !== requiredCurrency) {
        return current;
      }

      if (current.items.length >= maxItems) return current;

      const emptyIndex = item.description
        ? current.items.findIndex(
            (line) =>
              !line.description.trim() &&
              !line.price.trim() &&
              !line.reference.trim() &&
              !line.unit.trim() &&
              line.quantity === "1",
          )
        : -1;

      if (emptyIndex >= 0) {
        return {
          ...current,
          items: current.items.map((line, index) =>
            index === emptyIndex ? { ...item, id: line.id } : line,
          ),
        };
      }

      return { ...current, items: [...current.items, item] };
    });
  }

  function addItem(description = "") {
    insertItem({ ...studioItem(nextId.current++), description });
  }

  function addCatalogItem(product: CatalogItem) {
    insertItem(
      {
        ...studioItem(nextId.current++),
        description: product.name,
        price: product.price,
        unit: product.unit,
        reference: product.sku,
        referenceLabel: category.referenceLabel,
      },
      product.currency,
    );
  }

  function changeCurrency(currency: Currency) {
    if (currency === quote.currency) return;

    const hasPrices = quote.items.some((item) => item.price.trim());

    if (
      hasPrices &&
      !window.confirm(
        "Changing currency clears the unit prices in this draft. Continue?",
      )
    ) {
      return;
    }

    setQuote((current) => ({
      ...current,
      currency,
      items: current.items.map((item) => ({ ...item, price: "" })),
    }));
  }

  function removeItem(id: number) {
    setQuote((current) =>
      current.items.length <= 1
        ? current
        : {
            ...current,
            items: current.items.filter((item) => item.id !== id),
          },
    );
  }

  function applyDraft(snapshot: DraftSnapshot | null): DraftSnapshot {
    const next = snapshot ?? {
      quote: workspaceDraft(businessDefaults),
      logo: businessDefaults?.logo ?? null,
    };

    setQuote(next.quote);
    setLogo(next.logo);
    setLogoError("");
    setPrintError("");
    setDefaultsNotice("");
    setDefaultsError("");
    nextId.current = Math.max(0, ...next.quote.items.map((item) => item.id)) + 1;

    return next;
  }

  function loadSample() {
    const hasContent = logo !== (businessDefaults?.logo ?? null) ||
      JSON.stringify(quote) !== JSON.stringify(workspaceDraft(businessDefaults));

    if (hasContent && !window.confirm("Replace the current draft with the sample?")) {
      return;
    }

    applyDraft({
      quote: { ...studioSample(quote.categoryId), templateId: quote.templateId },
      logo: null,
    });

    setDraftSession((current) => current + 1);
  }

  async function saveBusinessDefaults() {
    if (!workspace || savingDefaults || loadingLogo) return;

    setSavingDefaults(true);
    setDefaultsNotice("");
    setDefaultsError("");

    try {
      const response = await fetch("/api/workspace", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: quote.businessName,
          categoryId: quote.categoryId,
          currency: quote.currency,
          templateId: resolveTemplate(quote.templateId).id,
          business: quote.details.business,
          logo,
        }),
      });
      const result: { profile?: WorkspaceProfile; error?: string } = await response.json();

      if (!response.ok || !result.profile) {
        setDefaultsError(result.error ?? "Could not save your business defaults.");
        return;
      }

      setBusinessDefaults(result.profile);
      setDefaultsNotice("Business defaults saved for new quotations.");
    } catch {
      setDefaultsError("Could not save your business defaults. Try again.");
    } finally {
      setSavingDefaults(false);
    }
  }

  async function uploadLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";

    if (!file) return;

    if (!logoTypes.includes(file.type) || file.size > 1024 * 1024) {
      setLogoError("Choose a PNG, JPEG, or WebP logo up to 1 MB.");
      return;
    }

    setLoadingLogo(true);
    setLogoError("");

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const image = new window.Image();
      image.src = dataUrl;
      await image.decode();

      if (image.naturalWidth > 2048 || image.naturalHeight > 2048) {
        setLogoError("The logo must fit within 2048 × 2048 pixels.");
        return;
      }

      setLogo(dataUrl);
    } catch {
      setLogoError("This image could not be opened. Choose another logo.");
    } finally {
      setLoadingLogo(false);
    }
  }

  function printQuote() {
    const error = validateStudioQuote(quote);
    setPrintError(error ?? "");

    if (error) {
      errorBox.current?.focus();
      return;
    }

    window.print();
  }

  const designOptions = (
    <>
      <BusinessSetup
        categoryId={quote.categoryId}
        templateId={quote.templateId}
        onCategoryChange={(id) => update("categoryId", id)}
        onTemplateChange={(id) => update("templateId", id)}
      />
      <TemplatePicker
        templateId={quote.templateId}
        onChange={(id) => update("templateId", id)}
      />
    </>
  );

  return (
    <main className="quotation-workspace">
      <header className="workspace-heading">
        <div>
          <p className="brand-name">{businessDefaults?.name ?? "CMNexa Invoice Studio"}</p>
          <h1>New quotation</h1>
          {!workspace && (
            <nav className="account-links guest-account-links" aria-label="Account">
              <Link href="/?auth=sign-in">Sign in</Link>
              <Link href="/?auth=sign-up">Create an account</Link>
            </nav>
          )}
        </div>

        <div className="actions">
          <button
            className="button"
            type="button"
            onClick={loadSample}
            disabled={loadingLogo || openingDraft}
          >
            Load sample
          </button>

          <a className="button preview-link" href="#quotation-preview">
            Preview
          </a>

          <button
            className="button primary"
            type="button"
            onClick={printQuote}
            disabled={loadingLogo || openingDraft}
          >
            Print / Save PDF
          </button>

          {workspace && <AuthButton mode="sign-out" />}
        </div>
      </header>

      {workspace && (
        <QuotationDrafts
          key={draftSession}
          quote={quote}
          logo={logo}
          loadingLogo={loadingLogo}
          onApply={applyDraft}
          onOpeningChange={setOpeningDraft}
        />
      )}

      <div className="print-alert" role="alert" tabIndex={-1} ref={errorBox}>
        {printError && <p>{printError}</p>}
      </div>

      <div className="quotation-grid">
        <div className="editor" inert={openingDraft}>
          {workspace ? designOptions : (
            <details className="panel guest-design">
              <summary>Design and business type</summary>
              <div className="guest-design-settings">{designOptions}</div>
            </details>
          )}

          <section className="panel" aria-labelledby="details-heading">
            <h2 id="details-heading">Quotation details</h2>
            <p className="hint">
              {workspace
                ? "Use Save draft to continue editing later."
                : "You can download a PDF without an account. Save it before leaving this page."}
            </p>

            <div className="field-grid">
              <Input
                label="Quotation number"
                value={quote.details.number}
                maxLength={40}
                placeholder="Q-2026-001"
                onChange={(event) => updateDetail("number", event.target.value)}
              />

              <Input
                label="Customer reference"
                value={quote.details.reference}
                maxLength={80}
                onChange={(event) =>
                  updateDetail("reference", event.target.value)
                }
              />

              <Input
                label="Your business name"
                value={quote.businessName}
                maxLength={120}
                onChange={(event) => update("businessName", event.target.value)}
              />

              <Input
                label="Customer name"
                value={quote.customerName}
                maxLength={120}
                onChange={(event) => update("customerName", event.target.value)}
              />

              <div className="full-width">
                <Input
                  label="Quotation title"
                  value={quote.title}
                  maxLength={140}
                  onChange={(event) => update("title", event.target.value)}
                />
              </div>

              <Input
                label="Issue date"
                type="date"
                value={quote.issueDate}
                onChange={(event) => update("issueDate", event.target.value)}
              />

              <Input
                label="Valid until"
                type="date"
                min={quote.issueDate || undefined}
                value={quote.validUntil}
                onChange={(event) => update("validUntil", event.target.value)}
              />
            </div>

            <details className="contact-editor">
              <summary>Addresses, contact details and tax IDs</summary>

              <ContactEditor
                title="Your business"
                contact={quote.details.business}
                change={(key, value) => updateContact("business", key, value)}
              />

              <ContactEditor
                title="Customer"
                contact={quote.details.customer}
                change={(key, value) => updateContact("customer", key, value)}
              />
            </details>

            <div className="actions logo-actions">
              <label className="button upload">
                {loadingLogo ? "Reading logo…" : logo ? "Replace logo" : "Add logo"}
                <input
                  type="file"
                  accept={logoTypes.join(",")}
                  onChange={uploadLogo}
                  disabled={loadingLogo}
                />
              </label>

              {logo && (
                <button
                  className="button"
                  type="button"
                  onClick={() => setLogo(null)}
                  disabled={loadingLogo}
                >
                  Remove logo
                </button>
              )}
            </div>

            {logoError && <p className="error" role="alert">{logoError}</p>}

            {workspace && (
              <div className="business-defaults">
                <button className="button" type="button" onClick={saveBusinessDefaults}
                  disabled={loadingLogo || savingDefaults} aria-describedby="business-defaults-hint">
                  {savingDefaults ? "Saving business defaults…" : "Save business defaults"}
                </button>
                <p className="hint" id="business-defaults-hint">
                  Reuse your business details, logo, currency, and design on new quotations.
                </p>
                {defaultsNotice && <p className="hint" role="status">{defaultsNotice}</p>}
                {defaultsError && <p className="error" role="alert">{defaultsError}</p>}
              </div>
            )}
          </section>

          <section className="panel" aria-labelledby="items-heading">
            <div className="section-heading">
              <h2 id="items-heading">Items</h2>

              <label className="field">
                <span>Currency</span>
                <select
                  value={quote.currency}
                  onChange={(event) =>
                    changeCurrency(event.target.value as Currency)
                  }
                >
                  {currencies.map((currency) => (
                    <option key={currency}>{currency}</option>
                  ))}
                </select>
              </label>
            </div>

            {quote.items.map((item, index) => (
              <fieldset className="line-item" key={item.id}>
                <legend>Item {index + 1}</legend>

                <div className="field-grid">
                  <div className="full-width">
                    <Input
                      label="Description"
                      value={item.description}
                      maxLength={240}
                      onChange={(event) =>
                        updateItem(item.id, "description", event.target.value)
                      }
                    />
                  </div>

                  <Input
                    label="Quantity"
                    inputMode="decimal"
                    maxLength={11}
                    value={item.quantity}
                    onChange={(event) =>
                      updateItem(item.id, "quantity", event.target.value)
                    }
                  />

                  <Input
                    label="Unit price"
                    inputMode="decimal"
                    maxLength={10}
                    value={item.price}
                    onChange={(event) =>
                      updateItem(item.id, "price", event.target.value)
                    }
                  />

                  <Input
                    label="Unit"
                    placeholder={category.unit}
                    maxLength={24}
                    value={item.unit}
                    onChange={(event) =>
                      updateItem(item.id, "unit", event.target.value)
                    }
                  />

                  <Input
                    label={item.referenceLabel || category.referenceLabel}
                    maxLength={80}
                    value={item.reference}
                    onChange={(event) =>
                      updateItem(item.id, "reference", event.target.value)
                    }
                  />
                </div>

                {quote.items.length > 1 && (
                  <button
                    className="button remove"
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label={`Remove item ${index + 1}`}
                  >
                    Remove item
                  </button>
                )}
              </fieldset>
            ))}

            {businessDefaults && (
              <CatalogPicker
                currency={quote.currency}
                defaultCurrency={businessDefaults.currency}
                onAdd={addCatalogItem}
                disabled={itemLimitReached}
              />
            )}

            <SuggestedItems
              category={category}
              onAdd={addItem}
              disabled={itemLimitReached}
            />

            <button
              className="button"
              type="button"
              onClick={() => addItem()}
              disabled={itemLimitReached}
            >
              Add item manually
            </button>
          </section>

          <section className="panel" aria-labelledby="terms-heading">
            <h2 id="terms-heading">Pricing and terms</h2>

            <div className="field-grid">
              <Input
                label="Discount %"
                inputMode="decimal"
                maxLength={6}
                value={quote.discount}
                onChange={(event) => update("discount", event.target.value)}
              />

              <Input
                label="Tax %"
                inputMode="decimal"
                maxLength={6}
                value={quote.tax}
                onChange={(event) => update("tax", event.target.value)}
              />

              <Input
                label="Deposit %"
                inputMode="decimal"
                maxLength={6}
                value={quote.details.deposit}
                onChange={(event) => updateDetail("deposit", event.target.value)}
              />

              {textSections.map(({ key, label }) => (
                <div className="full-width" key={key}>
                  <TextArea
                    label={label}
                    value={quote.details[key]}
                    onChange={(value) => updateDetail(key, value)}
                  />
                </div>
              ))}

              <div className="full-width">
                <TextArea
                  label="Terms and conditions"
                  value={quote.notes}
                  onChange={(value) => update("notes", value)}
                />
              </div>
            </div>

            <label className="acceptance-toggle">
              <input
                type="checkbox"
                checked={quote.details.showAcceptance}
                onChange={(event) =>
                  updateDetail("showAcceptance", event.target.checked)
                }
              />
              Include signature lines
            </label>
          </section>
        </div>

        <section
  className="preview"
  id="quotation-preview"
  aria-labelledby="preview-heading"
>
  <h2 id="preview-heading">Live preview</h2>
  <div
    className="quote-preview-frame"
    ref={previewFrame}
    role="region"
    aria-label="Quotation document"
    tabIndex={0}
  >
    <QuotationDocument quote={quote} logo={logo} />
  </div>
</section>
      </div>
    </main>
  );
}
