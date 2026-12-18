"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { X, Check, Copy, CheckCircle2, FileUp, AlertCircle } from "lucide-react";
import {
  TournamentItem,
  PreRegFormConfig,
  PreRegFormField,
  EventFormPhase,
  PRE_REG_FILE_TYPE_META,
  createDefaultPreRegForm,
  createDefaultSlotConfirmationForm,
  getActiveEventForm,
  getTournamentCategories,
} from "@/content/siteContent";
import { submitRegistration, RegistrationRecord } from "@/lib/supabase";
import { useCMS } from "@/context/CMSContext";
import { uploadWithLosslessCompression, formatBytes } from "@/lib/clientCompression";
import { haptics } from "@/lib/haptics";
import { useSheetSwipe } from "@/lib/useSheetSwipe";

interface PreRegisterModalProps {
  isOpen: boolean;
  tournament?: TournamentItem | null;
  tournamentTitle: string;
  forcedPhase?: EventFormPhase | null;
  forcedFormId?: string | null;
  forcedFormConfig?: PreRegFormConfig | null;
  forcedFormKind?: EventFormPhase | null;
  previewOnly?: boolean;
  inline?: boolean;
  onClose: () => void;
}

interface UploadedFileItem {
  name: string;
  url: string;
  size: number;
}

const STANDARD_KEYS = new Set([
  "teamName",
  "institution",
  "division",
  "teamLeaderName",
  "leaderEmail",
  "leaderPhone",
  "speaker2Name",
  "speaker3Name",
  "adjudicatorName",
]);

export default function PreRegisterModal({
  isOpen,
  tournament,
  tournamentTitle,
  forcedPhase,
  forcedFormId,
  forcedFormConfig,
  forcedFormKind,
  previewOnly = false,
  inline = false,
  onClose,
}: PreRegisterModalProps) {
  const { tournamentForms } = useCMS();
  const [mounted, setMounted] = useState(false);
  const [isRendered, setIsRendered] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [otherText, setOtherText] = useState<Record<string, string>>({});
  const [uploadedFiles, setUploadedFiles] = useState<Record<string, UploadedFileItem[]>>({});
  const [uploadingFieldId, setUploadingFieldId] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState<RegistrationRecord | null>(null);
  const [copied, setCopied] = useState(false);

  const sheetSwipe = useSheetSwipe(onClose, 1024);

  const { phase: resolvedPhase, config: formConfig, formId: resolvedFormId } = useMemo(() => {
    if (forcedFormConfig) {
      return {
        phase: (forcedFormKind || "custom") as EventFormPhase,
        config: forcedFormConfig,
        formId: forcedFormId || undefined,
      };
    }
    if (forcedFormId && Array.isArray(tournamentForms)) {
      const matched = tournamentForms.find((f) => f.id === forcedFormId);
      if (matched) {
        return {
          phase: matched.kind,
          config: matched.config,
          formId: matched.id,
        };
      }
    }
    if (forcedPhase === "slot_confirmation") {
      const cats = tournament ? getTournamentCategories(tournament) : undefined;
      return {
        phase: "slot_confirmation" as EventFormPhase,
        config: tournament?.slotConfirmationForm?.fields
          ? tournament.slotConfirmationForm
          : createDefaultSlotConfirmationForm(cats),
        formId: undefined,
      };
    }
    if (forcedPhase === "pre_registration") {
      const cats = tournament ? getTournamentCategories(tournament) : undefined;
      return {
        phase: "pre_registration" as EventFormPhase,
        config: tournament?.preRegForm?.fields
          ? tournament.preRegForm
          : createDefaultPreRegForm(cats),
        formId: undefined,
      };
    }
    return getActiveEventForm(tournament, tournamentForms);
  }, [tournament, forcedPhase, forcedFormId, forcedFormConfig, forcedFormKind, tournamentForms]);

  const accentColor = formConfig.accentColor || "#4374DA";

  const activeFields = useMemo(
    () => formConfig.fields.filter((f) => f.enabled),
    [formConfig.fields]
  );

  const hasRequiredFields = useMemo(
    () =>
      activeFields.some(
        (f) =>
          f.required &&
          f.type !== "section" &&
          f.type !== "title_block" &&
          f.type !== "image_block"
      ),
    [activeFields]
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  const resetFormState = () => {
    setAnswers({});
    setOtherText({});
    setUploadedFiles({});
    setFieldErrors({});
    setSubmitError("");
    setSubmittedRecord(null);
  };

  useEffect(() => {
    if (isOpen) {
      setIsRendered(true);
      const raf = requestAnimationFrame(() => setIsVisible(true));
      return () => cancelAnimationFrame(raf);
    } else {
      setIsVisible(false);
      const timer = setTimeout(() => {
        setIsRendered(false);
        resetFormState();
      }, 280);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen, onClose]);

  if (!inline && (!mounted || !isRendered)) return null;

  const setFieldValue = (field: PreRegFormField, val: string | string[]) => {
    setAnswers((prev) => ({ ...prev, [field.key]: val }));
    if (fieldErrors[field.id]) {
      setFieldErrors((prev) => ({ ...prev, [field.id]: "" }));
    }
    if (submitError) setSubmitError("");
  };

  const toggleCheckboxOption = (field: PreRegFormField, option: string) => {
    const current = Array.isArray(answers[field.key]) ? (answers[field.key] as string[]) : [];
    const next = current.includes(option)
      ? current.filter((x) => x !== option)
      : [...current, option];
    setFieldValue(field, next);
  };

  const handleFileSelect = async (field: PreRegFormField, files: FileList | null) => {
    if (!files || files.length === 0) return;
    const maxFiles = field.maxFiles || 1;
    const maxBytes = (field.maxFileSizeMb || 10) * 1024 * 1024;
    const existing = uploadedFiles[field.id] || [];

    if (existing.length + files.length > maxFiles) {
      setFieldErrors((prev) => ({
        ...prev,
        [field.id]: `You can upload at most ${maxFiles} file${maxFiles > 1 ? "s" : ""}.`,
      }));
      return;
    }

    const allowedExts =
      field.fileRestrictTypes && field.allowedFileTypes && field.allowedFileTypes.length > 0
        ? new Set(field.allowedFileTypes.flatMap((cat) => PRE_REG_FILE_TYPE_META[cat].extensions))
        : null;

    setUploadingFieldId(field.id);
    setFieldErrors((prev) => ({ ...prev, [field.id]: "" }));

    const added: UploadedFileItem[] = [];
    try {
      for (const file of Array.from(files)) {
        if (file.size > maxBytes) {
          setFieldErrors((prev) => ({
            ...prev,
            [field.id]: `"${file.name}" exceeds the ${field.maxFileSizeMb || 10} MB limit.`,
          }));
          continue;
        }
        if (allowedExts) {
          const ext = file.name.split(".").pop()?.toLowerCase() || "";
          if (!allowedExts.has(ext)) {
            setFieldErrors((prev) => ({
              ...prev,
              [field.id]: `"${file.name}" is not an allowed file type.`,
            }));
            continue;
          }
        }
        const res = await uploadWithLosslessCompression(file, "receipts");
        const url = res.url || res.dataUrl;
        if (res.success && url) {
          added.push({ name: file.name, url, size: file.size });
        }
      }
      if (added.length > 0) {
        setUploadedFiles((prev) => ({
          ...prev,
          [field.id]: [...(prev[field.id] || []), ...added],
        }));
      }
    } finally {
      setUploadingFieldId(null);
    }
  };

  const resolveFieldAnswer = (field: PreRegFormField): string => {
    if (field.type === "file") {
      const files = uploadedFiles[field.id] || [];
      return files.map((f) => f.url).join(", ");
    }
    const raw = answers[field.key];
    if (field.type === "checkbox") {
      const list = Array.isArray(raw) ? raw : [];
      return list
        .map((item) => (item === "__other__" ? `Other: ${otherText[field.id] || ""}`.trim() : item))
        .filter(Boolean)
        .join(", ");
    }
    if (field.type === "radio") {
      if (raw === "__other__") return otherText[field.id]?.trim() || "";
      return typeof raw === "string" ? raw.trim() : "";
    }
    if (field.type === "select") {
      return typeof raw === "string" && raw.trim() ? raw.trim() : field.options?.[0] || "";
    }
    return typeof raw === "string" ? raw.trim() : "";
  };

  const evaluateFieldCondition = (field: PreRegFormField): boolean => {
    if (!field.condition?.enabled || !field.condition.rules || field.condition.rules.length === 0) {
      return true;
    }
    const checkRule = (rule: NonNullable<PreRegFormField["condition"]>["rules"][number]) => {
      const target = activeFields.find((f) => f.id === rule.fieldId);
      if (!target) return true;
      const ans = resolveFieldAnswer(target).toLowerCase();
      const expected = (rule.value || "").trim().toLowerCase();
      switch (rule.operator) {
        case "equals":
          return ans === expected;
        case "not_equals":
          return ans !== expected;
        case "contains":
          return ans.includes(expected);
        case "is_empty":
          return ans.length === 0;
        case "is_not_empty":
          return ans.length > 0;
        default:
          return true;
      }
    };
    return field.condition.match === "any"
      ? field.condition.rules.some(checkRule)
      : field.condition.rules.every(checkRule);
  };

  const visibleFields = activeFields.filter(evaluateFieldCondition);

  const validateFieldFormat = (field: PreRegFormField, val: string): string | null => {
    const v = val.trim();
    if (!v) return null;
    switch (field.type) {
      case "email": {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
          return "Please enter a valid email address (e.g. name@example.com).";
        }
        return null;
      }
      case "tel": {
        const cleaned = v.replace(/[\s\-().]/g, "");
        if (!/^\+?\d{7,15}$/.test(cleaned)) {
          return "Please enter a valid phone number (7–15 digits).";
        }
        const bdLocal = cleaned.startsWith("+880")
          ? cleaned.slice(3)
          : cleaned.startsWith("880")
          ? cleaned.slice(2)
          : cleaned;
        if (bdLocal.startsWith("01") && !/^01[3-9]\d{8}$/.test(bdLocal)) {
          return "Please enter a valid 11-digit Bangladesh mobile number (01XXXXXXXXX).";
        }
        return null;
      }
      case "number": {
        if (!/^-?\d+(\.\d+)?$/.test(v) || !Number.isFinite(Number(v))) {
          return "Please enter a valid number.";
        }
        return null;
      }
      case "url": {
        try {
          const parsed = new URL(v);
          if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
            return "URL must start with http:// or https://.";
          }
        } catch {
          return "Please enter a valid URL (e.g. https://example.com).";
        }
        return null;
      }
      case "date": {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) {
          return "Please select a valid date.";
        }
        return null;
      }
      case "time": {
        if (!/^\d{2}:\d{2}(:\d{2})?$/.test(v)) {
          return "Please select a valid time.";
        }
        return null;
      }
      default:
        return null;
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError("");

    const errors: Record<string, string> = {};
    for (const field of visibleFields) {
      if (field.type === "section" || field.type === "title_block" || field.type === "image_block") {
        continue;
      }
      const resolved = resolveFieldAnswer(field);
      if (field.required && !resolved) {
        errors[field.id] = "This is a required question";
        continue;
      }
      if (resolved) {
        const fmtErr = validateFieldFormat(field, resolved);
        if (fmtErr) errors[field.id] = fmtErr;
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setSubmitError("Please fix the highlighted fields before submitting.");
      haptics.error();
      const firstId = Object.keys(errors)[0];
      const el = document.querySelector(`[data-field-id="${firstId}"]`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setSubmitting(true);
    const refCode = `BDS-INV26-${Math.floor(1000 + Math.random() * 9000)}`;

    const getStd = (key: string, fallback = "") => {
      const f = visibleFields.find((x) => x.key === key);
      if (!f) return fallback;
      return resolveFieldAnswer(f) || fallback;
    };

    const customAnswers: Record<string, string> = {};
    let firstFileUrl: string | undefined;

    for (const field of visibleFields) {
      if (field.type === "section" || field.type === "title_block" || field.type === "image_block") {
        continue;
      }
      const val = resolveFieldAnswer(field);
      if (field.type === "file" && val && !firstFileUrl) {
        firstFileUrl = val.split(",")[0]?.trim();
      }
      if (!STANDARD_KEYS.has(field.key) && val) {
        customAnswers[field.label] = val;
      }
    }

    const divisionField = activeFields.find((f) => f.key === "division");
    const defaultDivision = divisionField?.options?.[0] || "Open";

    const adjRole = getStd("adjudicatorRole");
    const leaderName = getStd("teamLeaderName");
    const resolvedTeamName =
      getStd("teamName") ||
      (adjRole && leaderName ? `${leaderName} (${adjRole})` : leaderName);

    const newRecord: Omit<RegistrationRecord, "id" | "created_at"> = {
      reference_code: refCode,
      tournament_id: tournament?.id,
      tournament_title: tournament?.title || tournamentTitle,
      form_id: resolvedFormId,
      form_title: formConfig.title || "Pre-Registration Form",
      form_phase: resolvedPhase,
      team_name: resolvedTeamName,
      institution: getStd("institution"),
      division: getStd("division", defaultDivision),
      team_leader_name: getStd("teamLeaderName"),
      leader_email: getStd("leaderEmail"),
      leader_phone: getStd("leaderPhone"),
      speaker_2_name: getStd("speaker2Name"),
      speaker_3_name: getStd("speaker3Name"),
      adjudicator_name: getStd("adjudicatorName") || undefined,
      payment_slip_url: firstFileUrl,
      custom_answers: Object.keys(customAnswers).length > 0 ? customAnswers : undefined,
      status: "Pending Verification",
    };

    if (previewOnly) {
      setSubmitting(false);
      setSubmittedRecord({ ...newRecord, reference_code: refCode });
      haptics.success();
      return;
    }

    try {
      const res = await submitRegistration(newRecord);
      setSubmitting(false);
      setSubmittedRecord({ ...newRecord, reference_code: res.refCode || refCode });
      haptics.success();
    } catch (err) {
      setSubmitting(false);
      setSubmitError(
        err instanceof Error ? err.message : "Could not submit pre-registration. Please try again."
      );
      haptics.error();
    }
  };

  const copyRefCode = () => {
    const code = submittedRecord?.reference_code;
    if (!code) return;
    const markCopied = () => {
      setCopied(true);
      haptics.success();
      setTimeout(() => setCopied(false), 2500);
    };
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).then(markCopied).catch(() => {});
    }
  };

  const displayTournament = tournament?.title || tournamentTitle;

  const cardInner = (
      <div
        className={
          inline
            ? "bg-[#F4F6FA] dark:bg-[#0B1222] rounded-2xl w-full max-w-2xl mx-auto shadow-xl overflow-hidden flex flex-col border border-slate-200/80 dark:border-white/15"
            : `bg-[#F4F6FA] dark:bg-[#0B1222] lg:bg-[#F4F6FA]/95 lg:dark:bg-[#0B1222]/95 lg:backdrop-blur-2xl rounded-t-[24px] lg:rounded-2xl w-full sm:max-w-[540px] lg:max-w-[580px] shadow-2xl overflow-hidden max-h-[90vh] max-h-[90dvh] lg:max-h-[86vh] flex flex-col border-t lg:border border-white/60 dark:border-white/15 transition-transform duration-280 ease-[cubic-bezier(0.16,1,0.3,1)] transform ${
                isVisible ? "translate-y-0 opacity-100" : "translate-y-full lg:translate-y-6 opacity-0"
              }`
        }
        style={inline ? undefined : { willChange: "transform", ...sheetSwipe.sheetStyle }}
      >
        {!inline && (
          <div
            {...sheetSwipe.bind}
            className="w-full pt-2.5 pb-1.5 lg:hidden shrink-0 cursor-grab bg-white dark:bg-[#080E1E]"
            style={sheetSwipe.bind.style}
          >
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/20 mx-auto" />
          </div>
        )}

        {/* Single Original Accented Header */}
        <div
          {...sheetSwipe.bind}
          className="px-4 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between gap-3 border-b border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#080E1E] shrink-0"
          style={{ borderTop: `5px solid ${accentColor}` }}
        >
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-[#0B2545] dark:text-white font-editorial-en tracking-tight truncate">
              {formConfig.title || "Pre-Registration Form"}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              haptics.light();
              onClose();
            }}
            aria-label="Close Form"
            className="w-10 h-10 rounded-full flex items-center justify-center bg-slate-200/60 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-600 dark:text-slate-300 border border-slate-300/40 dark:border-white/10 shadow-xs transition active:scale-95 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submittedRecord ? (
          <div className="p-6 sm:p-8 overflow-y-auto overscroll-contain no-scrollbar flex-1 min-h-0 space-y-5 bg-white/80 dark:bg-transparent">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <Check className="w-7 h-7" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="font-bold text-base sm:text-lg text-[#0B2545] dark:text-white font-editorial-en">
                Response Recorded
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                Your pre-registration has been submitted for verification.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-center space-y-2">
              <div className="text-xs uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">
                Reference Code
              </div>
              <div className="flex items-center justify-center gap-2">
                <span className="font-mono text-xl font-bold text-[#293581] dark:text-[#96CCDE] tracking-wider">
                  {submittedRecord.reference_code}
                </span>
                <button
                  type="button"
                  onClick={copyRefCode}
                  className="p-2 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                  title="Copy Reference Code"
                >
                  {copied ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
              {copied && <div className="text-xs text-emerald-600 font-semibold">Copied to clipboard!</div>}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[44px] py-2.5 rounded-full btn-bds-primary font-bold text-xs sm:text-sm cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="flex flex-col flex-1 min-h-0 overflow-hidden text-xs sm:text-sm"
            {...({
              toolname: "pre_register_bds_tournament",
              tooldescription:
                "Pre-register a debate team or submit slot confirmation for an official Bangladesh Debaters Society (BDS) tournament.",
            } as Record<string, string>)}
          >
            {/* Google-Forms-Style Scrollable Card Canvas */}
            <div
              {...sheetSwipe.bindScrollArea}
              className="px-3.5 sm:px-5 py-3.5 sm:py-4 space-y-3 overflow-y-auto overscroll-contain no-scrollbar flex-1 min-h-0"
            >
              {/* Header Cover Photo */}
              {formConfig.headerImageUrl && (
                <div className="rounded-2xl overflow-hidden border border-slate-200/80 dark:border-white/10 bg-white dark:bg-white/5 shadow-xs">
                  <img
                    src={formConfig.headerImageUrl}
                    alt={formConfig.title || "Form header"}
                    className="w-full max-h-44 object-cover block"
                  />
                </div>
              )}

              {/* Form Description & Required Note (Scrollable so header stays compact) */}
              {((formConfig.description && formConfig.description.trim() !== "") || hasRequiredFields) && (
                <div className="p-3.5 sm:p-4 rounded-xl sm:rounded-2xl bg-white dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 shadow-xs space-y-1.5">
                  {formConfig.description && formConfig.description.trim() !== "" && (
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                      {formConfig.description}
                    </p>
                  )}
                  {hasRequiredFields && (
                    <p className="text-[11px] font-medium text-rose-500">
                      * Indicates required question
                    </p>
                  )}
                </div>
              )}

              {submitError && (
                <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <span>{submitError}</span>
                </div>
              )}

              {/* Google-Forms-Style Question & Content Cards */}
              {visibleFields.map((field) => {
                if (field.type === "section") {
                  return (
                    <div
                      key={field.id}
                      className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 shadow-xs space-y-1.5"
                      style={{ borderTop: `4px solid ${accentColor}` }}
                    >
                      <h4 className="text-base font-bold text-[#0B2545] dark:text-white font-editorial-en">
                        {field.label}
                      </h4>
                      {field.helpText && (
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">
                          {field.helpText}
                        </p>
                      )}
                    </div>
                  );
                }

                if (field.type === "title_block") {
                  return (
                    <div
                      key={field.id}
                      className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 shadow-xs space-y-1.5"
                    >
                      <h4 className="text-sm sm:text-base font-bold text-[#0B2545] dark:text-white">
                        {field.label}
                      </h4>
                      {field.helpText && (
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">
                          {field.helpText}
                        </p>
                      )}
                    </div>
                  );
                }

                if (field.type === "image_block") {
                  return (
                    <div
                      key={field.id}
                      className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 shadow-xs space-y-2.5"
                    >
                      {field.label && (
                        <h4 className="text-sm font-bold text-[#0B2545] dark:text-white">
                          {field.label}
                        </h4>
                      )}
                      {field.imageUrl && (
                        <img
                          src={field.imageUrl}
                          alt={field.label || "Form image"}
                          className="w-full max-h-64 object-contain rounded-xl border border-slate-200/80 dark:border-white/10"
                        />
                      )}
                    </div>
                  );
                }

                const err = fieldErrors[field.id];
                const val = answers[field.key];

                return (
                  <div
                    key={field.id}
                    data-field-id={field.id}
                    className={`p-3.5 sm:p-4 rounded-xl sm:rounded-2xl bg-white dark:bg-white/[0.04] border shadow-xs space-y-2.5 transition ${
                      err
                        ? "border-rose-500 ring-1 ring-rose-500/40"
                        : "border-slate-200/80 dark:border-white/10"
                    }`}
                  >
                    <div>
                      <label className="block font-semibold text-slate-800 dark:text-slate-100 text-xs sm:text-sm">
                        {field.label} {field.required && <span className="text-rose-500">*</span>}
                      </label>
                      {field.helpText && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {field.helpText}
                        </p>
                      )}
                    </div>

                    {field.imageUrl && (
                      <img
                        src={field.imageUrl}
                        alt={field.label}
                        className="w-full max-h-52 object-contain rounded-xl border border-slate-200/80 dark:border-white/10"
                      />
                    )}

                    {field.type === "select" ? (
                      <select
                        value={typeof val === "string" ? val : field.options?.[0] || ""}
                        onChange={(e) => {
                          haptics.selection();
                          setFieldValue(field, e.target.value);
                        }}
                        className="glass-input w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200/80 dark:border-white/10 text-slate-900 dark:text-white text-[16px] lg:text-sm focus:outline-none cursor-pointer"
                      >
                        {(field.options || []).map((opt) => (
                          <option key={opt} value={opt} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : field.type === "radio" ? (
                      <div className="space-y-1.5">
                        {(field.options || []).map((opt) => {
                          const checked = val === opt;
                          return (
                            <label
                              key={opt}
                              className={`min-h-[44px] flex items-center gap-2.5 px-3 py-2.5 rounded-xl border cursor-pointer transition ${
                                checked
                                  ? "border-[#4374DA] bg-[#4374DA]/10 dark:bg-[#4374DA]/20 text-[#0B2545] dark:text-white font-semibold"
                                  : "border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-300"
                              }`}
                            >
                              <input
                                type="radio"
                                name={field.id}
                                checked={checked}
                                onChange={() => {
                                  haptics.selection();
                                  setFieldValue(field, opt);
                                }}
                                className="accent-[#4374DA] w-4 h-4"
                              />
                              <span className="text-xs sm:text-sm">{opt}</span>
                            </label>
                          );
                        })}
                        {field.allowOther && (
                          <div
                            className={`flex items-center gap-2.5 p-2.5 rounded-xl border transition ${
                              val === "__other__"
                                ? "border-[#4374DA] bg-[#4374DA]/10 dark:bg-[#4374DA]/20"
                                : "border-slate-200/80 dark:border-white/10"
                            }`}
                          >
                            <input
                              type="radio"
                              name={field.id}
                              checked={val === "__other__"}
                              onChange={() => setFieldValue(field, "__other__")}
                              className="accent-[#4374DA] w-4 h-4 shrink-0"
                            />
                            <span className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 shrink-0">Other:</span>
                            <input
                              type="text"
                              value={otherText[field.id] || ""}
                              onFocus={() => setFieldValue(field, "__other__")}
                              onChange={(e) => {
                                setFieldValue(field, "__other__");
                                setOtherText((prev) => ({ ...prev, [field.id]: e.target.value }));
                              }}
                              placeholder="Your answer"
                              className="flex-1 bg-transparent border-b border-slate-300 dark:border-white/20 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#4374DA] py-0.5"
                            />
                          </div>
                        )}
                      </div>
                    ) : field.type === "checkbox" ? (
                      <div className="space-y-1.5">
                        {(field.options || []).map((opt) => {
                          const selected = Array.isArray(val) && val.includes(opt);
                          return (
                            <label
                              key={opt}
                              className={`min-h-[44px] flex items-center gap-2.5 px-3 py-2.5 rounded-xl border cursor-pointer transition ${
                                selected
                                  ? "border-[#4374DA] bg-[#4374DA]/10 dark:bg-[#4374DA]/20 text-[#0B2545] dark:text-white font-semibold"
                                  : "border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-300"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={selected}
                                onChange={() => {
                                  haptics.selection();
                                  toggleCheckboxOption(field, opt);
                                }}
                                className="accent-[#4374DA] w-4 h-4 rounded"
                              />
                              <span className="text-xs sm:text-sm">{opt}</span>
                            </label>
                          );
                        })}
                        {field.allowOther && (
                          <div
                            className={`flex items-center gap-2.5 p-2.5 rounded-xl border transition ${
                              Array.isArray(val) && val.includes("__other__")
                                ? "border-[#4374DA] bg-[#4374DA]/10 dark:bg-[#4374DA]/20"
                                : "border-slate-200/80 dark:border-white/10"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={Array.isArray(val) && val.includes("__other__")}
                              onChange={() => toggleCheckboxOption(field, "__other__")}
                              className="accent-[#4374DA] w-4 h-4 rounded shrink-0"
                            />
                            <span className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 shrink-0">Other:</span>
                            <input
                              type="text"
                              value={otherText[field.id] || ""}
                              onChange={(e) => {
                                if (!Array.isArray(val) || !val.includes("__other__")) {
                                  toggleCheckboxOption(field, "__other__");
                                }
                                setOtherText((prev) => ({ ...prev, [field.id]: e.target.value }));
                              }}
                              placeholder="Your answer"
                              className="flex-1 bg-transparent border-b border-slate-300 dark:border-white/20 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#4374DA] py-0.5"
                            />
                          </div>
                        )}
                      </div>
                    ) : field.type === "linear_scale" ? (
                      <div className="pt-1 space-y-2">
                        <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar py-1">
                          {Array.from(
                            { length: (field.scaleMax ?? 5) - (field.scaleMin ?? 1) + 1 },
                            (_, idx) => String((field.scaleMin ?? 1) + idx)
                          ).map((numStr) => {
                            const selected = val === numStr;
                            return (
                              <label
                                key={numStr}
                                className="flex flex-col items-center gap-1.5 cursor-pointer min-w-[32px]"
                              >
                                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                  {numStr}
                                </span>
                                <input
                                  type="radio"
                                  name={field.id}
                                  checked={selected}
                                  onChange={() => setFieldValue(field, numStr)}
                                  className="accent-[#4374DA] w-4 h-4"
                                />
                              </label>
                            );
                          })}
                        </div>
                        {(field.scaleMinLabel || field.scaleMaxLabel) && (
                          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                            <span>{field.scaleMinLabel || ""}</span>
                            <span>{field.scaleMaxLabel || ""}</span>
                          </div>
                        )}
                      </div>
                    ) : field.type === "file" ? (
                      <div className="space-y-2">
                        <label className="min-h-[44px] px-4 py-2.5 rounded-xl border border-dashed border-slate-300 dark:border-white/20 hover:border-[#4374DA] cursor-pointer inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#4374DA] dark:text-[#96CCDE] transition">
                          <FileUp className="w-4 h-4" />
                          <span>
                            {uploadingFieldId === field.id ? "Uploading..." : "Add file"}
                          </span>
                          <input
                            type="file"
                            multiple={(field.maxFiles || 1) > 1}
                            accept={
                              field.fileRestrictTypes && field.allowedFileTypes?.length
                                ? field.allowedFileTypes.map((c) => PRE_REG_FILE_TYPE_META[c].accept).join(",")
                                : undefined
                            }
                            className="hidden"
                            onChange={(e) => void handleFileSelect(field, e.target.files)}
                          />
                        </label>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Max {field.maxFiles || 1} file{(field.maxFiles || 1) > 1 ? "s" : ""}, up to {field.maxFileSizeMb || 10} MB each
                          {field.fileRestrictTypes && field.allowedFileTypes?.length
                            ? ` • Allowed: ${field.allowedFileTypes.map((c) => PRE_REG_FILE_TYPE_META[c].label).join(", ")}`
                            : ""}
                        </p>
                        {(uploadedFiles[field.id] || []).length > 0 && (
                          <div className="space-y-1.5">
                            {(uploadedFiles[field.id] || []).map((f, fIdx) => (
                              <div
                                key={fIdx}
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-xs"
                              >
                                <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                                  {f.name} ({formatBytes(f.size)})
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setUploadedFiles((prev) => ({
                                      ...prev,
                                      [field.id]: (prev[field.id] || []).filter((_, i) => i !== fIdx),
                                    }))
                                  }
                                  className="text-rose-500 hover:text-rose-600 font-bold shrink-0 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : field.type === "textarea" ? (
                      <textarea
                        value={typeof val === "string" ? val : ""}
                        onChange={(e) => setFieldValue(field, e.target.value)}
                        placeholder={field.placeholder || "Your answer"}
                        rows={3}
                        className="glass-input w-full px-3.5 py-2.5 rounded-xl border border-slate-200/80 dark:border-white/10 text-slate-900 dark:text-white text-[16px] lg:text-sm focus:outline-none"
                      />
                    ) : (
                      <input
                        type={field.type}
                        value={typeof val === "string" ? val : ""}
                        onChange={(e) => setFieldValue(field, e.target.value)}
                        placeholder={field.placeholder || "Your answer"}
                        className="glass-input w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200/80 dark:border-white/10 text-slate-900 dark:text-white text-[16px] lg:text-sm focus:outline-none"
                      />
                    )}

                    {err && (
                      <p className="text-rose-500 text-xs font-semibold flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{err}</span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Pinned Footer */}
            <div className="px-4 sm:px-5 py-3 sm:py-3.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3.5 bg-white/95 dark:bg-[#080E1E]/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  haptics.light();
                  resetFormState();
                }}
                className="text-xs sm:text-sm font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition cursor-pointer"
              >
                Clear form
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-700 dark:text-slate-300 font-bold text-xs sm:text-sm active:scale-95 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || uploadingFieldId !== null}
                  className="min-h-[44px] px-7 rounded-xl btn-bds-shader font-bold text-xs sm:text-sm active:scale-95 transition disabled:opacity-50 cursor-pointer"
                >
                  <span>{submitting ? "Submitting..." : formConfig.submitLabel || "Submit"}</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
  );

  if (inline) {
    return cardInner;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-hidden={!isVisible}
      className={`fixed inset-0 z-[9999] bg-black/60 dark:bg-black/80 flex items-end lg:items-center justify-center p-0 lg:p-4 transition-opacity duration-280 ease-out ${
        isVisible
          ? "opacity-100 backdrop-blur-sm lg:backdrop-blur-md pointer-events-auto visible"
          : "opacity-0 pointer-events-none invisible"
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {cardInner}
    </div>,
    document.body
  );
}
