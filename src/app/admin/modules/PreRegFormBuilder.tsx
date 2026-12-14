"use client";

import React, { useState } from "react";
import {
  Plus,
  Trash2,
  Copy,
  ChevronUp,
  ChevronDown,
  Eye,
  EyeOff,
  X,
  Image as ImageIcon,
  FileUp,
  Type,
  SplitSquareVertical,
  GitBranch,
} from "lucide-react";
import {
  PreRegFieldType,
  PreRegFileCategory,
  PreRegFormConfig,
  PreRegFormField,
  PreRegConditionOperator,
  PreRegFieldCondition,
  FormSurfaceTheme,
  PRE_REG_FILE_TYPE_META,
  TournamentCategory,
  TOURNAMENT_CATEGORIES,
  createDefaultPreRegForm,
} from "@/content/siteContent";
import { uploadWithLosslessCompression } from "@/lib/clientCompression";
import { AdminSelect } from "../components/AdminPolish";

interface PreRegFormBuilderProps {
  value: PreRegFormConfig;
  eventCategories?: TournamentCategory[];
  onChange: (next: PreRegFormConfig) => void;
  hidePresets?: boolean;
}

const ACCENT_COLORS = [
  { value: "#4374DA", label: "BDS Blue" },
  { value: "#293581", label: "Navy" },
  { value: "#059669", label: "Emerald" },
  { value: "#4F46E5", label: "Indigo" },
  { value: "#D97706", label: "Amber" },
  { value: "#E11D48", label: "Rose" },
];

const QUESTION_TYPE_LABELS: { value: PreRegFieldType; label: string }[] = [
  { value: "text", label: "Short answer" },
  { value: "textarea", label: "Paragraph" },
  { value: "radio", label: "Multiple choice" },
  { value: "checkbox", label: "Checkboxes" },
  { value: "select", label: "Dropdown" },
  { value: "file", label: "File upload" },
  { value: "linear_scale", label: "Linear scale" },
  { value: "date", label: "Date" },
  { value: "time", label: "Time" },
  { value: "email", label: "Email" },
  { value: "tel", label: "Phone" },
  { value: "number", label: "Number" },
  { value: "url", label: "Link / URL" },
];

const CHOICE_TYPES = new Set<PreRegFieldType>(["select", "radio", "checkbox"]);
const FILE_CATEGORIES = Object.keys(PRE_REG_FILE_TYPE_META) as PreRegFileCategory[];

function slugifyKey(label: string, fallbackIndex: number): string {
  const base = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32);
  return base || `question_${fallbackIndex}`;
}

export default function PreRegFormBuilder({
  value,
  eventCategories,
  onChange,
  hidePresets = false,
}: PreRegFormBuilderProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [newOptionDrafts, setNewOptionDrafts] = useState<Record<string, string>>({});
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [showThemePanel, setShowThemePanel] = useState(false);

  const accentColor = value.accentColor || "#4374DA";
  const surfaceTheme: FormSurfaceTheme = value.surfaceTheme || "clean";

  const updateConfig = (patch: Partial<PreRegFormConfig>) => {
    onChange({ ...value, ...patch });
  };

  const updateField = (id: string, patch: Partial<PreRegFormField>) => {
    onChange({
      ...value,
      fields: value.fields.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    });
  };

  const moveField = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= value.fields.length) return;
    const next = [...value.fields];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onChange({ ...value, fields: next });
  };

  const duplicateField = (index: number) => {
    const src = value.fields[index];
    const copy: PreRegFormField = {
      ...src,
      id: `pr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      key: `${src.key}_copy`,
      label: `${src.label} (Copy)`,
      options: src.options ? [...src.options] : undefined,
      allowedFileTypes: src.allowedFileTypes ? [...src.allowedFileTypes] : undefined,
    };
    const next = [...value.fields];
    next.splice(index + 1, 0, copy);
    onChange({ ...value, fields: next });
    setActiveId(copy.id);
  };

  const deleteField = (id: string) => {
    onChange({
      ...value,
      fields: value.fields.filter((f) => f.id !== id),
    });
  };

  const createBlockField = (type: PreRegFieldType, idx: number): PreRegFormField => {
    const id = `pr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    return {
      id,
      key: `${type}_${idx}`,
      label:
        type === "section"
          ? "Untitled Section"
          : type === "title_block"
          ? "Information"
          : type === "image_block"
          ? "Image"
          : type === "file"
          ? "Upload File"
          : `Question ${idx}`,
      type,
      required: false,
      enabled: true,
      ...(CHOICE_TYPES.has(type) ? { options: ["Option 1", "Option 2"] } : {}),
      ...(type === "file"
        ? {
            fileRestrictTypes: false,
            allowedFileTypes: ["pdf", "image"] as PreRegFileCategory[],
            maxFiles: 1 as const,
            maxFileSizeMb: 10 as const,
          }
        : {}),
      ...(type === "linear_scale"
        ? { scaleMin: 1, scaleMax: 5, scaleMinLabel: "", scaleMaxLabel: "" }
        : {}),
    };
  };

  const addBlock = (type: PreRegFieldType) => {
    const base = createBlockField(type, value.fields.length + 1);
    onChange({ ...value, fields: [...value.fields, base] });
    setActiveId(base.id);
  };

  const insertFieldAfter = (index: number, type: PreRegFieldType = "text") => {
    const base = createBlockField(type, value.fields.length + 1);
    const next = [...value.fields];
    next.splice(index + 1, 0, base);
    onChange({ ...value, fields: next });
    setActiveId(base.id);
  };

  const applyTemplate = (preset: "3v3" | "2v2" | "solo" | "blank") => {
    const cats =
      eventCategories && eventCategories.length > 0
        ? [...eventCategories]
        : [...TOURNAMENT_CATEGORIES];

    if (preset === "blank") {
      onChange({
        ...value,
        title: value.title || "Pre-Registration Form",
        fields: [
          {
            id: `pr-${Date.now()}`,
            key: "question_1",
            label: "Untitled Question",
            type: "text",
            required: true,
            enabled: true,
          },
        ],
      });
      return;
    }

    if (preset === "3v3") {
      onChange({
        ...createDefaultPreRegForm(cats),
        title: value.title || "Pre-Registration Form",
        description: value.description || "",
        headerImageUrl: value.headerImageUrl || "",
        accentColor,
      });
      return;
    }

    if (preset === "2v2") {
      onChange({
        ...value,
        title: value.title || "Pre-Registration Form",
        fields: [
          { id: "pr-team-name", key: "teamName", label: "Team Name", type: "text", required: true, placeholder: "e.g. DUDS Alpha", enabled: true },
          { id: "pr-institution", key: "institution", label: "Institution / Club", type: "text", required: true, placeholder: "School, College, or University", enabled: true },
          { id: "pr-division", key: "division", label: "Category / Division", type: "select", required: true, options: cats, enabled: true },
          { id: "pr-leader-name", key: "teamLeaderName", label: "Speaker 1 (Team Leader)", type: "text", required: true, placeholder: "Full name", enabled: true },
          { id: "pr-leader-phone", key: "leaderPhone", label: "Phone / WhatsApp", type: "tel", required: true, placeholder: "+880 1XXX-XXXXXX", enabled: true },
          { id: "pr-leader-email", key: "leaderEmail", label: "Email Address", type: "email", required: true, placeholder: "name@example.com", enabled: true },
          { id: "pr-speaker-2", key: "speaker2Name", label: "Speaker 2 Name", type: "text", required: true, placeholder: "Full name", enabled: true },
          { id: "pr-adjudicator", key: "adjudicatorName", label: "Adjudicator Name", type: "text", required: false, placeholder: "Optional", enabled: true },
        ],
      });
      return;
    }

    onChange({
      ...value,
      title: value.title || "Pre-Registration Form",
      fields: [
        { id: "pr-leader-name", key: "teamLeaderName", label: "Full Name", type: "text", required: true, placeholder: "Your full name", enabled: true },
        { id: "pr-institution", key: "institution", label: "Institution / Club", type: "text", required: true, placeholder: "School, College, or University", enabled: true },
        { id: "pr-leader-phone", key: "leaderPhone", label: "Phone / WhatsApp", type: "tel", required: true, placeholder: "+880 1XXX-XXXXXX", enabled: true },
        { id: "pr-leader-email", key: "leaderEmail", label: "Email Address", type: "email", required: true, placeholder: "name@example.com", enabled: true },
        { id: "pr-role", key: "participantRole", label: "Registration Role", type: "radio", required: true, options: ["Debater (Pool)", "Adjudicator", "Observer"], enabled: true },
      ],
    });
  };

  const addOption = (field: PreRegFormField) => {
    const raw = (newOptionDrafts[field.id] || "").trim();
    const nextOpt = raw || `Option ${(field.options?.length || 0) + 1}`;
    updateField(field.id, { options: [...(field.options || []), nextOpt] });
    setNewOptionDrafts((prev) => ({ ...prev, [field.id]: "" }));
  };

  const handleImageUpload = async (
    file: File,
    target: "header" | string
  ) => {
    setUploadingId(target);
    try {
      const res = await uploadWithLosslessCompression(file, target === "header" ? "banners" : "general");
      const url = res.url || res.dataUrl;
      if (res.success && url) {
        if (target === "header") {
          updateConfig({ headerImageUrl: url });
        } else {
          updateField(target, { imageUrl: url });
        }
      }
    } finally {
      setUploadingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      {/* Google-Forms-Style Header & Theme Card */}
      <div
        className="p-4 sm:p-6 flex flex-col gap-4"
        style={{
          borderRadius: "14px",
          border: "1px solid var(--wp-line, #E6E6EA)",
          borderTop: `5px solid ${accentColor}`,
          background: "var(--wp-card, #FFFFFF)",
          boxShadow: "var(--wp-shadow-sm)",
        }}
      >
        {/* Collapsible Theme & Header Photo Disclosure */}
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => setShowThemePanel((prev) => !prev)}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[var(--wp-line)] bg-[var(--wp-surface)] hover:bg-[var(--wp-surface-hover)] text-left transition cursor-pointer"
          >
            <span className="flex items-center gap-2 text-xs font-semibold text-[var(--wp-text)] min-w-0">
              <span
                className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/10"
                style={{ background: accentColor }}
              />
              <span className="truncate">Customize Theme &amp; Header</span>
              <span className="text-[11px] font-normal text-[var(--wp-muted)] capitalize">
                · {surfaceTheme}
                {value.headerImageUrl ? " · Header photo set" : ""}
              </span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[var(--wp-muted)] shrink-0 transition-transform ${
                showThemePanel ? "rotate-180" : ""
              }`}
            />
          </button>

          {showThemePanel && (
            <div className="p-3 rounded-xl border border-[var(--wp-line)] bg-[var(--wp-surface)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="wp-hint m-0">Theme:</span>
                {ACCENT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    title={c.label}
                    onClick={() => updateConfig({ accentColor: c.value })}
                    className="!min-h-0 shrink-0"
                    style={{
                      width: "22px",
                      height: "22px",
                      minHeight: "22px",
                      borderRadius: "999px",
                      background: c.value,
                      border: accentColor === c.value ? "2px solid var(--wp-text, #15171A)" : "2px solid transparent",
                      cursor: "pointer",
                    }}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Custom theme color"
                  title="Custom theme color"
                  value={accentColor}
                  onChange={(e) => updateConfig({ accentColor: e.target.value })}
                  style={{
                    width: "24px",
                    height: "24px",
                    padding: 0,
                    border: "1px solid var(--wp-line, #E6E6EA)",
                    borderRadius: "999px",
                    background: "transparent",
                    cursor: "pointer",
                  }}
                />
                <span className="wp-hint m-0 ml-1">Surface:</span>
                <AdminSelect
                  ariaLabel="Form surface theme"
                  value={surfaceTheme}
                  onChange={(v) => updateConfig({ surfaceTheme: v as FormSurfaceTheme })}
                  options={[
                    { value: "clean", label: "Clean" },
                    { value: "tinted", label: "Tinted" },
                    { value: "editorial", label: "Editorial" },
                  ]}
                  className="!h-8 !px-2.5"
                />
              </div>

              <div className="flex items-center gap-2">
                <label className="wp-btn" style={{ cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <ImageIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                  <span>{uploadingId === "header" ? "Uploading..." : value.headerImageUrl ? "Change Header Photo" : "Add Header Photo"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleImageUpload(file, "header");
                    }}
                  />
                </label>
                {value.headerImageUrl && (
                  <button
                    type="button"
                    className="wp-btn"
                    onClick={() => updateConfig({ headerImageUrl: "" })}
                    style={{ color: "var(--wp-red, #B42318)" }}
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {value.headerImageUrl && (
          <div style={{ borderRadius: "8px", overflow: "hidden", border: "1px solid var(--wp-line, #E6E6EA)", maxHeight: "150px" }}>
            <img
              src={value.headerImageUrl}
              alt="Form header"
              style={{ width: "100%", height: "150px", objectFit: "cover", display: "block" }}
            />
          </div>
        )}

        <label className="wp-field">
          <span className="wp-label">Form Title</span>
          <input
            type="text"
            value={value.title}
            onChange={(e) => updateConfig({ title: e.target.value })}
            placeholder="Pre-Registration Form"
            className="text-base font-semibold"
          />
        </label>

        <label className="wp-field">
          <span className="wp-label">Form Description</span>
          <textarea
            rows={4}
            value={value.description || ""}
            onChange={(e) => updateConfig({ description: e.target.value })}
            placeholder="Form description, payment instructions, or eligibility notes..."
            className="w-full min-h-[104px] resize-y leading-relaxed"
          />
        </label>

        <div className="wp-grid">
          <label className="wp-field">
            <span className="wp-label">Frontend Button Text</span>
            <input
              type="text"
              value={value.ctaLabel || ""}
              onChange={(e) => updateConfig({ ctaLabel: e.target.value })}
              placeholder="Confirm your slot / Register as Adjudicator"
            />
            <span className="text-[11px] text-[var(--wp-muted)]">
              Shown on tournament cards on the public website.
            </span>
          </label>
          <label className="wp-field">
            <span className="wp-label">Submit Button Label</span>
            <input
              type="text"
              value={value.submitLabel || ""}
              onChange={(e) => updateConfig({ submitLabel: e.target.value })}
              placeholder="Submit"
            />
          </label>
        </div>
      </div>

      {/* Quick Presets */}
      {!hidePresets && (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
          <span className="wp-hint" style={{ margin: 0 }}>Presets:</span>
          <button type="button" className="wp-btn" onClick={() => applyTemplate("3v3")}>
            Standard 3v3 Team
          </button>
          <button type="button" className="wp-btn" onClick={() => applyTemplate("2v2")}>
            2v2 BP Team
          </button>
          <button type="button" className="wp-btn" onClick={() => applyTemplate("solo")}>
            Solo / Adjudicator
          </button>
          <button type="button" className="wp-btn" onClick={() => applyTemplate("blank")}>
            Blank Form
          </button>
        </div>
      )}

      {/* Cards List */}
      <div className="flex flex-col gap-3 sm:gap-3.5">
        {value.fields.map((field, index) => {
          const isActive = activeId === field.id;
          const isSection = field.type === "section";
          const isTitleBlock = field.type === "title_block";
          const isImageBlock = field.type === "image_block";
          const isLayoutBlock = isSection || isTitleBlock || isImageBlock;
          const hasChoices = CHOICE_TYPES.has(field.type);

          return (
            <div
              key={field.id}
              onClick={() => setActiveId(field.id)}
              className="p-4 sm:p-5 flex flex-col gap-3"
              style={{
                borderRadius: "14px",
                border: "1px solid var(--wp-line, #E6E6EA)",
                borderLeft: isActive ? `4px solid ${accentColor}` : "1px solid var(--wp-line, #E6E6EA)",
                borderTop: isSection ? `4px solid ${accentColor}` : undefined,
                background: field.enabled ? "var(--wp-card, #FFFFFF)" : "var(--wp-surface, #F8F8F9)",
                boxShadow: isActive ? "var(--wp-shadow-sm)" : "var(--wp-shadow-xs)",
                opacity: field.enabled ? 1 : 0.7,
                transition: "box-shadow 220ms cubic-bezier(0.16, 1, 0.3, 1), border-color 180ms ease, transform 200ms cubic-bezier(0.16, 1, 0.3, 1)",
              }}
            >
              {/* Header Row */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--wp-muted, #6E717A)", minWidth: "22px" }}>
                    #{index + 1}
                  </span>

                  {isSection && (
                    <span style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", padding: "2px 6px", borderRadius: "4px", background: `${accentColor}1A`, color: accentColor }}>
                      Section
                    </span>
                  )}
                  {isTitleBlock && (
                    <span style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", padding: "2px 6px", borderRadius: "4px", background: "#EFF6FF", color: "#1D4ED8" }}>
                      Title &amp; Text
                    </span>
                  )}
                  {isImageBlock && (
                    <span style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", padding: "2px 6px", borderRadius: "4px", background: "#ECFDF3", color: "#067647" }}>
                      Image
                    </span>
                  )}

                  <input
                    type="text"
                    value={field.label}
                    onChange={(e) => {
                      const nextLabel = e.target.value;
                      const isCustomKey = field.key.startsWith("question_") || field.key.startsWith("file_") || field.key.startsWith("text_");
                      updateField(field.id, {
                        label: nextLabel,
                        ...(isCustomKey ? { key: slugifyKey(nextLabel, index + 1) } : {}),
                      });
                    }}
                    placeholder={isSection ? "Section title" : isTitleBlock ? "Block title" : isImageBlock ? "Image title / caption" : "Question"}
                    className="flex-1 min-w-0 font-semibold"
                  />
                </div>

                {!isLayoutBlock && (
                  <div className="flex items-center gap-2">
                    <AdminSelect
                      ariaLabel="Question type"
                      value={field.type}
                      onChange={(v) => {
                        const nextType = v as PreRegFieldType;
                        updateField(field.id, {
                          type: nextType,
                          options: CHOICE_TYPES.has(nextType)
                            ? field.options && field.options.length > 0
                              ? field.options
                              : ["Option 1", "Option 2"]
                            : field.options,
                          ...(nextType === "file" && !field.maxFiles ? { maxFiles: 1, maxFileSizeMb: 10, allowedFileTypes: ["pdf", "image"] } : {}),
                          ...(nextType === "linear_scale" && field.scaleMin === undefined ? { scaleMin: 1, scaleMax: 5 } : {}),
                        });
                      }}
                      options={QUESTION_TYPE_LABELS.map((t) => ({ value: t.value, label: t.label }))}
                      className="flex-1 sm:flex-none sm:w-[170px]"
                    />

                    <label
                      className="wp-btn shrink-0"
                      title="Attach photo to question"
                      style={{ cursor: "pointer", padding: "5px 10px", display: "inline-flex", alignItems: "center", gap: "4px" }}
                    >
                      <ImageIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                      <span>{uploadingId === field.id ? "..." : "Photo"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: "none" }}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleImageUpload(file, field.id);
                        }}
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Image Block Uploader */}
              {isImageBlock && (
                <div className="pl-0 sm:pl-6 flex flex-col gap-2">
                  <label className="wp-btn" style={{ alignSelf: "flex-start", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <ImageIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>{uploadingId === field.id ? "Uploading..." : field.imageUrl ? "Change Image" : "Upload Image"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: "none" }}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleImageUpload(file, field.id);
                      }}
                    />
                  </label>
                </div>
              )}

              {/* Attached Image Preview */}
              {field.imageUrl && (
                <div className="pl-0 sm:pl-6 relative max-w-[360px]">
                  <img
                    src={field.imageUrl}
                    alt={field.label || "Question attachment"}
                    style={{ width: "100%", maxHeight: "180px", objectFit: "cover", borderRadius: "8px", border: "1px solid var(--wp-line, #E6E6EA)" }}
                  />
                  <button
                    type="button"
                    className="wp-btn"
                    onClick={() => updateField(field.id, { imageUrl: "" })}
                    style={{ marginTop: "6px", color: "var(--wp-red, #B42318)" }}
                  >
                    Remove photo
                  </button>
                </div>
              )}

              {/* Section / Title Block Description */}
              {(isSection || isTitleBlock) && (
                <div className="pl-0 sm:pl-6">
                  <textarea
                    rows={3}
                    value={field.helpText || ""}
                    onChange={(e) => updateField(field.id, { helpText: e.target.value })}
                    placeholder="Description (optional)"
                    className="w-full min-h-[84px] resize-y leading-relaxed"
                  />
                </div>
              )}

              {/* Choice Options Editor (Radio / Checkbox / Select) */}
              {hasChoices && (
                <div className="pl-0 sm:pl-6 flex flex-col gap-1.5">
                  {(field.options || []).map((opt, optIdx) => (
                    <div key={optIdx} style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span style={{ fontSize: "12px", color: "var(--wp-muted, #6E717A)", width: "16px" }}>
                        {field.type === "radio" ? "○" : field.type === "checkbox" ? "☐" : `${optIdx + 1}.`}
                      </span>
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => {
                          const nextOpts = [...(field.options || [])];
                          nextOpts[optIdx] = e.target.value;
                          updateField(field.id, { options: nextOpts });
                        }}
                        style={{ flex: 1 }}
                      />
                      <button
                        type="button"
                        className="wp-btn"
                        style={{ padding: "4px 6px", minHeight: "28px" }}
                        onClick={() => {
                          const nextOpts = (field.options || []).filter((_, i) => i !== optIdx);
                          updateField(field.id, { options: nextOpts });
                        }}
                        title="Remove option"
                      >
                        <X className="w-3.5 h-3.5" strokeWidth={1.6} />
                      </button>
                    </div>
                  ))}
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                    <input
                      type="text"
                      value={newOptionDrafts[field.id] || ""}
                      onChange={(e) => setNewOptionDrafts((prev) => ({ ...prev, [field.id]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addOption(field);
                        }
                      }}
                      placeholder="Add option..."
                      style={{ flex: "1 1 180px" }}
                    />
                    <button type="button" className="wp-btn" onClick={() => addOption(field)}>
                      <Plus className="w-3.5 h-3.5" strokeWidth={1.6} />
                      <span>Add</span>
                    </button>
                    {(field.type === "radio" || field.type === "checkbox") && (
                      <label className="wp-check" style={{ margin: 0 }}>
                        <input
                          type="checkbox"
                          checked={Boolean(field.allowOther)}
                          onChange={(e) => updateField(field.id, { allowOther: e.target.checked })}
                        />
                        <span>Add &ldquo;Other&rdquo;</span>
                      </label>
                    )}
                  </div>
                </div>
              )}

              {/* File Upload Settings (Google Forms style) */}
              {field.type === "file" && (
                <div
                  className="ml-0 sm:ml-6 p-3 rounded-xl bg-[var(--wp-surface)] border border-[var(--wp-line)] flex flex-col gap-2.5"
                >
                  <label className="wp-check" style={{ margin: 0 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(field.fileRestrictTypes)}
                      onChange={(e) => updateField(field.id, { fileRestrictTypes: e.target.checked })}
                    />
                    <span>Allow only specific file types</span>
                  </label>

                  {field.fileRestrictTypes && (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: "6px" }}>
                      {FILE_CATEGORIES.map((cat) => {
                        const checked = (field.allowedFileTypes || []).includes(cat);
                        return (
                          <label key={cat} className="wp-check" style={{ margin: 0 }}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const cur = field.allowedFileTypes || [];
                                const next = e.target.checked
                                  ? [...cur, cat]
                                  : cur.filter((x) => x !== cat);
                                updateField(field.id, { allowedFileTypes: next });
                              }}
                            />
                            <span>{PRE_REG_FILE_TYPE_META[cat].label}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  <div className="wp-grid">
                    <label className="wp-field">
                      <span className="wp-label">Maximum number of files</span>
                      <AdminSelect
                        ariaLabel="Maximum number of files"
                        value={String(field.maxFiles || 1)}
                        onChange={(v) => updateField(field.id, { maxFiles: Number(v) as 1 | 5 | 10 })}
                        options={[
                          { value: "1", label: "1" },
                          { value: "5", label: "5" },
                          { value: "10", label: "10" },
                        ]}
                        className="w-full !rounded-xl !h-10"
                      />
                    </label>
                    <label className="wp-field">
                      <span className="wp-label">Maximum file size</span>
                      <AdminSelect
                        ariaLabel="Maximum file size"
                        value={String(field.maxFileSizeMb || 10)}
                        onChange={(v) => updateField(field.id, { maxFileSizeMb: Number(v) as 1 | 10 | 25 | 50 | 100 })}
                        options={[
                          { value: "1", label: "1 MB" },
                          { value: "10", label: "10 MB" },
                          { value: "25", label: "25 MB" },
                          { value: "50", label: "50 MB" },
                          { value: "100", label: "100 MB" },
                        ]}
                        className="w-full !rounded-xl !h-10"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* Linear Scale Settings */}
              {field.type === "linear_scale" && (
                <div className="pl-0 sm:pl-6 flex flex-col gap-2">
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <AdminSelect
                      ariaLabel="Scale minimum"
                      value={String(field.scaleMin ?? 1)}
                      onChange={(v) => updateField(field.id, { scaleMin: Number(v) })}
                      options={[
                        { value: "0", label: "0" },
                        { value: "1", label: "1" },
                      ]}
                      className="w-[74px] !h-8"
                    />
                    <span className="wp-hint" style={{ margin: 0 }}>to</span>
                    <AdminSelect
                      ariaLabel="Scale maximum"
                      value={String(field.scaleMax ?? 5)}
                      onChange={(v) => updateField(field.id, { scaleMax: Number(v) })}
                      options={[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({
                        value: String(n),
                        label: String(n),
                      }))}
                      className="w-[74px] !h-8"
                    />
                  </div>
                  <div className="wp-grid">
                    <input
                      type="text"
                      value={field.scaleMinLabel || ""}
                      onChange={(e) => updateField(field.id, { scaleMinLabel: e.target.value })}
                      placeholder="Label for min (optional)"
                    />
                    <input
                      type="text"
                      value={field.scaleMaxLabel || ""}
                      onChange={(e) => updateField(field.id, { scaleMaxLabel: e.target.value })}
                      placeholder="Label for max (optional)"
                    />
                  </div>
                </div>
              )}

              {/* Placeholder / Helper Note for standard inputs */}
              {!isLayoutBlock && !hasChoices && field.type !== "linear_scale" && (
                <div className="wp-grid pl-0 sm:pl-6">
                  {field.type !== "file" && field.type !== "date" && field.type !== "time" && (
                    <input
                      type="text"
                      value={field.placeholder || ""}
                      onChange={(e) => updateField(field.id, { placeholder: e.target.value })}
                      placeholder="Placeholder (optional)"
                    />
                  )}
                  <input
                    type="text"
                    value={field.helpText || ""}
                    onChange={(e) => updateField(field.id, { helpText: e.target.value })}
                    placeholder="Description / helper text (optional)"
                  />
                </div>
              )}

              {/* Conditional Logic (If / Else) Panel */}
              {field.condition?.enabled && (() => {
                const earlierQuestions = value.fields
                  .slice(0, index)
                  .filter((f) => f.type !== "section" && f.type !== "title_block" && f.type !== "image_block");
                const rules = field.condition.rules || [];
                const setLogic = (patch: Partial<NonNullable<PreRegFormField["condition"]>>) =>
                  updateField(field.id, {
                    condition: {
                      enabled: true,
                      match: field.condition?.match || "all",
                      rules,
                      ...patch,
                    },
                  });

                return (
                  <div
                    className="ml-0 sm:ml-6 p-3 rounded-xl bg-[var(--wp-surface)] border border-[var(--wp-line)] flex flex-col gap-2"
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
                      <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--wp-text, #15171A)", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                        <GitBranch className="w-3.5 h-3.5" strokeWidth={1.6} />
                        <span>Show this when</span>
                      </span>
                      <AdminSelect
                        ariaLabel="Condition match mode"
                        value={field.condition.match}
                        onChange={(v) => setLogic({ match: v as "all" | "any" })}
                        options={[
                          { value: "all", label: "All conditions match (AND)" },
                          { value: "any", label: "Any condition matches (OR)" },
                        ]}
                        className="w-full sm:w-[210px] !h-8"
                      />
                    </div>

                    {earlierQuestions.length === 0 ? (
                      <p className="wp-hint" style={{ margin: 0 }}>
                        Add a question above this one to reference it in a condition.
                      </p>
                    ) : (
                      <>
                        {rules.map((rule, rIdx) => {
                          const refField = earlierQuestions.find((q) => q.id === rule.fieldId) || earlierQuestions[0];
                          const needsValue = rule.operator !== "is_empty" && rule.operator !== "is_not_empty";
                          const updateRule = (patch: Partial<PreRegFieldCondition>) => {
                            const nextRules = rules.map((r, i) => (i === rIdx ? { ...r, ...patch } : r));
                            setLogic({ rules: nextRules });
                          };

                          return (
                            <div key={rIdx} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px" }}>
                              <AdminSelect
                                ariaLabel="Condition question"
                                value={refField?.id || ""}
                                onChange={(v) => updateRule({ fieldId: v, value: "" })}
                                options={earlierQuestions.map((q) => ({
                                  value: q.id,
                                  label: q.label || q.key,
                                }))}
                                className="flex-1 min-w-[150px] !h-8"
                              />

                              <AdminSelect
                                ariaLabel="Condition operator"
                                value={rule.operator}
                                onChange={(v) => updateRule({ operator: v as PreRegConditionOperator })}
                                options={[
                                  { value: "equals", label: "is" },
                                  { value: "not_equals", label: "is not" },
                                  { value: "contains", label: "contains" },
                                  { value: "is_not_empty", label: "is answered" },
                                  { value: "is_empty", label: "is empty" },
                                ]}
                                className="w-[130px] !h-8"
                              />

                              {needsValue && (
                                refField?.options && refField.options.length > 0 && (rule.operator === "equals" || rule.operator === "not_equals") ? (
                                  <AdminSelect
                                    ariaLabel="Condition value"
                                    value={rule.value || ""}
                                    onChange={(v) => updateRule({ value: v })}
                                    placeholder="Select value..."
                                    options={[
                                      { value: "", label: "Select value..." },
                                      ...refField.options.map((opt) => ({ value: opt, label: opt })),
                                    ]}
                                    className="flex-1 min-w-[130px] !h-8"
                                  />
                                ) : (
                                  <input
                                    type="text"
                                    value={rule.value || ""}
                                    onChange={(e) => updateRule({ value: e.target.value })}
                                    placeholder="Value..."
                                    style={{ flex: "1 1 130px" }}
                                  />
                                )
                              )}

                              <button
                                type="button"
                                className="wp-btn"
                                style={{ padding: "4px 6px", minHeight: "28px" }}
                                onClick={() => {
                                  const nextRules = rules.filter((_, i) => i !== rIdx);
                                  setLogic({ rules: nextRules, enabled: nextRules.length > 0 });
                                }}
                                title="Remove condition"
                              >
                                <X className="w-3.5 h-3.5" strokeWidth={1.6} />
                              </button>
                            </div>
                          );
                        })}

                        <button
                          type="button"
                          className="wp-btn"
                          style={{ alignSelf: "flex-start" }}
                          onClick={() =>
                            setLogic({
                              rules: [
                                ...rules,
                                {
                                  fieldId: earlierQuestions[0].id,
                                  operator: "equals",
                                  value: earlierQuestions[0].options?.[0] || "",
                                },
                              ],
                            })
                          }
                        >
                          <Plus className="w-3.5 h-3.5" strokeWidth={1.6} />
                          <span>Add condition</span>
                        </button>
                      </>
                    )}
                  </div>
                );
              })()}

              {/* Footer Toolbar */}
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "8px",
                  paddingTop: "8px",
                  borderTop: "1px solid var(--wp-line-soft, #EFEFF3)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  {!isLayoutBlock && (
                    <label className="wp-check" style={{ margin: 0 }}>
                      <input
                        type="checkbox"
                        checked={field.required}
                        onChange={(e) => updateField(field.id, { required: e.target.checked })}
                      />
                      <span>Required</span>
                    </label>
                  )}
                  <button
                    type="button"
                    className="wp-link"
                    onClick={() => {
                      const earlier = value.fields
                        .slice(0, index)
                        .filter((f) => f.type !== "section" && f.type !== "title_block" && f.type !== "image_block");
                      const curEnabled = Boolean(field.condition?.enabled);
                      updateField(field.id, {
                        condition: curEnabled
                          ? { ...field.condition!, enabled: false }
                          : {
                              enabled: true,
                              match: field.condition?.match || "all",
                              rules:
                                field.condition?.rules && field.condition.rules.length > 0
                                  ? field.condition.rules
                                  : earlier.length > 0
                                  ? [{ fieldId: earlier[0].id, operator: "equals", value: earlier[0].options?.[0] || "" }]
                                  : [],
                            },
                      });
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      color: field.condition?.enabled ? accentColor : undefined,
                      fontWeight: field.condition?.enabled ? 700 : undefined,
                    }}
                  >
                    <GitBranch className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>
                      {field.condition?.enabled
                        ? `If (${field.condition.rules?.length || 0})`
                        : "Logic"}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="wp-link"
                    onClick={() => updateField(field.id, { enabled: !field.enabled })}
                    style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}
                  >
                    {field.enabled ? <Eye className="w-3.5 h-3.5" strokeWidth={1.6} /> : <EyeOff className="w-3.5 h-3.5" strokeWidth={1.6} />}
                    <span>{field.enabled ? "Visible" : "Hidden"}</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    className="wp-btn min-h-[36px] min-w-[36px] inline-flex items-center justify-center !p-1.5"
                    onClick={(e) => {
                      e.stopPropagation();
                      insertFieldAfter(index, "text");
                    }}
                    title="Insert question below"
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={1.6} />
                  </button>
                  <button
                    type="button"
                    className="wp-btn min-h-[36px] min-w-[36px] inline-flex items-center justify-center !p-1.5"
                    disabled={index === 0}
                    onClick={() => moveField(index, -1)}
                    title="Move up"
                  >
                    <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.6} />
                  </button>
                  <button
                    type="button"
                    className="wp-btn min-h-[36px] min-w-[36px] inline-flex items-center justify-center !p-1.5"
                    disabled={index === value.fields.length - 1}
                    onClick={() => moveField(index, 1)}
                    title="Move down"
                  >
                    <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.6} />
                  </button>
                  <button
                    type="button"
                    className="wp-btn min-h-[36px] min-w-[36px] inline-flex items-center justify-center !p-1.5"
                    onClick={() => duplicateField(index)}
                    title="Duplicate"
                  >
                    <Copy className="w-3.5 h-3.5" strokeWidth={1.6} />
                  </button>
                  <button
                    type="button"
                    className="wp-btn min-h-[36px] min-w-[36px] inline-flex items-center justify-center !p-1.5"
                    style={{ color: "var(--wp-red, #B42318)" }}
                    onClick={() => deleteField(field.id)}
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Google-Forms-Style Bottom Add Toolbar */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 pt-1">
        <button type="button" className="wp-btn wp-btn-primary col-span-2 sm:w-auto justify-center inline-flex items-center gap-1.5" onClick={() => addBlock("text")}>
          <Plus className="w-4 h-4" strokeWidth={1.6} />
          <span>Add Question</span>
        </button>
        <button type="button" className="wp-btn justify-center inline-flex items-center gap-1.5" onClick={() => addBlock("file")}>
          <FileUp className="w-3.5 h-3.5" strokeWidth={1.6} />
          <span>Add File Upload</span>
        </button>
        <button type="button" className="wp-btn justify-center inline-flex items-center gap-1.5" onClick={() => addBlock("section")}>
          <SplitSquareVertical className="w-3.5 h-3.5" strokeWidth={1.6} />
          <span>Add Section</span>
        </button>
        <button type="button" className="wp-btn justify-center inline-flex items-center gap-1.5" onClick={() => addBlock("title_block")}>
          <Type className="w-3.5 h-3.5" strokeWidth={1.6} />
          <span>Add Title &amp; Text</span>
        </button>
        <button type="button" className="wp-btn justify-center inline-flex items-center gap-1.5" onClick={() => addBlock("image_block")}>
          <ImageIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
          <span>Add Image</span>
        </button>
      </div>
    </div>
  );
}
