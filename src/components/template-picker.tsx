"use client";

import { useMemo } from "react";
import { QuotationDocument } from "@/components/quotation-document";
import {
  layouts,
  resolveTemplate,
  studioSample,
  themes,
} from "@/lib/quotation-studio";

// Each thumbnail is the real QuotationDocument, scaled down with CSS,
// so the picker can never drift out of sync with the actual designs.
export function TemplatePicker({
  templateId,
  onChange,
}: {
  templateId: string;
  onChange: (id: string) => void;
}) {
  const current = resolveTemplate(templateId);
  const sample = useMemo(() => {
  const example = studioSample();

  return {
    ...example,
    issueDate: "2026-01-10",
    validUntil: "2026-01-24",
    details: { ...example.details, number: "Q-2026-001" },
  };
}, []);

  return (
    <section className="panel template-picker" aria-labelledby="design-heading">
      <h2 id="design-heading">Design</h2>

      <div className="tp-grid" role="group" aria-label="Layout">
        {layouts.map((layout) => {
          const id = `${layout.id}-${current.theme}`;
          const active = layout.id === current.layout;

          return (
            <div
              key={layout.id}
              className={`tp-card${active ? " is-active" : ""}`}
            >
              <div className="tp-thumb" aria-hidden="true">
                <QuotationDocument
                  quote={{ ...sample, templateId: id }}
                  logo={null}
                />
              </div>
              <span className="tp-name">{layout.name}</span>
              <button
                type="button"
                className="tp-hit"
                aria-label={`${layout.name} layout`}
                aria-pressed={active}
                onClick={() => onChange(id)}
              />
            </div>
          );
        })}
      </div>

      <div className="tp-swatches" role="group" aria-label="Colour">
        {themes.map((theme) => (
          <button
            key={theme.id}
            type="button"
            className="tp-swatch"
            title={theme.name}
            aria-label={`${theme.name} colour`}
            aria-pressed={theme.id === current.theme}
            style={{ background: theme.swatch }}
            onClick={() => onChange(`${current.layout}-${theme.id}`)}
          />
        ))}
      </div>
    </section>
  );
}

/* Usage in QuotationEditor, right after <BusinessSetup ... />:

   <TemplatePicker
     templateId={quote.templateId}
     onChange={(id) => update("templateId", id)}
   />
*/