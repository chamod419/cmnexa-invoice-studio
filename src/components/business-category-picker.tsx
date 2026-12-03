"use client";

import { useState } from "react";
import {
  categoryGroups,
  getBusinessCategory,
  type BusinessCategory,
} from "@/lib/business-categories";
import { layouts, templates } from "@/lib/quotation-studio";

function BusinessCategoryPicker({ value, onChange }: {
  value: string;
  onChange: (id: string) => void;
}) {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const current = getBusinessCategory(value);

  const groups = categoryGroups.map((group) => ({
    ...group,
    categories: group.categories.filter((category) =>
      `${group.name} ${category.name} ${category.referenceLabel} ${category.starters.join(" ")}`
        .toLowerCase()
        .includes(query),
    ),
  })).filter((group) => group.categories.length > 0);

  const currentIsVisible = groups.some((group) =>
    group.categories.some((category) => category.id === current.id),
  );

  return (
    <div className="category-picker">
      <label className="field">
        <span>Find a business type</span>
        <input
          type="search"
          placeholder="e.g. books, furniture, spare parts"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>

      <div className="field">
        <label htmlFor="business-category">Business type</label>
        <select
          id="business-category"
          value={current.id}
          onChange={(event) => {
            onChange(event.target.value);
            setSearch("");
          }}
        >
          {!currentIsVisible && <option value={current.id}>{current.name} (current)</option>}
          {groups.map((group) => (
            <optgroup key={group.name} label={group.name}>
              {group.categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      {groups.length === 0 && (
        <p className="hint" role="status">
          No matching business type. Clear the search to see all choices.
        </p>
      )}
    </div>
  );
}

export function BusinessSetup({
  categoryId,
  templateId,
  onCategoryChange,
  onTemplateChange,
}: {
  categoryId: string;
  templateId: string;
  onCategoryChange: (id: string) => void;
  onTemplateChange: (id: string) => void;
}) {
  const category = getBusinessCategory(categoryId);
  const recommended = templates.filter((template) =>
    category.recommendedLayouts.includes(template.layout),
  );

  return (
    <section className="panel" aria-labelledby="template-heading">
      <h2 id="template-heading">Business and design</h2>
      <BusinessCategoryPicker value={categoryId} onChange={onCategoryChange} />

      <div className="field template-field">
        <label htmlFor="quote-template">Template</label>
        <select
          id="quote-template"
          value={templateId}
          onChange={(event) => onTemplateChange(event.target.value)}
        >
          <optgroup label={`Recommended for ${category.name}`}>
            {recommended.map((template) => (
              <option key={template.id} value={template.id}>{template.name}</option>
            ))}
          </optgroup>

          {layouts.filter((layout) => !category.recommendedLayouts.includes(layout.id)).map((layout) => (
            <optgroup key={layout.id} label={layout.name}>
              {templates.filter((template) => template.layout === layout.id).map((template) => (
                <option key={template.id} value={template.id}>{template.name}</option>
              ))}
            </optgroup>
          ))}
        </select>
        <p className="hint">All {templates.length} templates are available for every business type.</p>
      </div>
    </section>
  );
}

export function SuggestedItems({ category, onAdd, disabled }: {
  category: BusinessCategory;
  onAdd: (description: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="item-suggestions">
      <p className="hint">Suggested items</p>
      <div className="actions">
        {category.starters.map((description) => (
          <button
            key={description}
            className="button"
            type="button"
            disabled={disabled}
            onClick={() => onAdd(description)}
          >
            Add {description.toLowerCase()}
          </button>
        ))}
      </div>
    </div>
  );
}