"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  CloudUpload,
  GripVertical,
  Image as ImageIcon,
  Pencil,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useCMS } from "@/context/CMSContext";
import type { HeroMemoryItem } from "@/content/heroMemories";
import { generatePcCardFile, type PcCardFitMode } from "@/lib/heroImageProcessor";
import { uploadWithLosslessCompression } from "@/lib/clientCompression";
import LiquidInkHeading from "@/components/LiquidInkHeading";
import SegmentedToggle from "@/components/SegmentedToggle";

interface HeroMemoriesManagerProps {
  notify: (msg: string) => void;
}

export default function HeroMemoriesManager({ notify }: HeroMemoriesManagerProps) {
  const cms = useCMS();
  const memories = cms.heroMemories;

  // Upload & Auto-Expand state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [originalPreviewUrl, setOriginalPreviewUrl] = useState<string>("");
  const [pcPreviewUrl, setPcPreviewUrl] = useState<string>("");
  const [pcFile, setPcFile] = useState<File | null>(null);
  const [fitMode, setFitMode] = useState<PcCardFitMode>("auto");
  const [appliedMode, setAppliedMode] = useState<"expand" | "cover">("expand");
  const [dimensions, setDimensions] = useState<{ w: number; h: number } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  const flushAndReport = async (successMsg: string) => {
    setIsPublishing(true);
    try {
      const res = await cms.flushPushNow();
      if (res.success) {
        notify(successMsg);
      } else {
        notify(res.error || "Could not publish hero photos to live server.");
      }
    } finally {
      setIsPublishing(false);
    }
  };

  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [alt, setAlt] = useState("");
  const [addToTop, setAddToTop] = useState(true);

  // List preview & reorder state
  const [listPreviewMode, setListPreviewMode] = useState<"pc" | "mobile">("pc");
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editSubtitle, setEditSubtitle] = useState("");
  const [editAlt, setEditAlt] = useState("");

  useEffect(() => {
    return () => {
      if (originalPreviewUrl) URL.revokeObjectURL(originalPreviewUrl);
      if (pcPreviewUrl) URL.revokeObjectURL(pcPreviewUrl);
    };
  }, [originalPreviewUrl, pcPreviewUrl]);

  const processSelectedFile = async (file: File, mode: PcCardFitMode) => {
    setIsProcessing(true);
    try {
      const res = await generatePcCardFile(file, mode);
      setPcPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return res.previewUrl;
      });
      setPcFile(res.pcFile);
      setAppliedMode(res.appliedMode);
      setDimensions({ w: res.width, h: res.height });
    } catch (err) {
      console.error(err);
      notify("Failed to process image for PC 3:4 card.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      notify("Please select a valid image file.");
      return;
    }
    setSelectedFile(file);
    setOriginalPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });

    const cleanBase = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
    if (!title) setTitle(cleanBase || "BDS Moment");
    if (!alt) setAlt(cleanBase ? `${cleanBase} — Bangladesh Debaters Society` : "Bangladesh Debaters Society");

    await processSelectedFile(file, fitMode);
  };

  const handleModeChange = async (nextMode: PcCardFitMode) => {
    setFitMode(nextMode);
    if (selectedFile) {
      await processSelectedFile(selectedFile, nextMode);
    }
  };

  const clearUploadForm = () => {
    setSelectedFile(null);
    setPcFile(null);
    setDimensions(null);
    if (originalPreviewUrl) URL.revokeObjectURL(originalPreviewUrl);
    if (pcPreviewUrl) URL.revokeObjectURL(pcPreviewUrl);
    setOriginalPreviewUrl("");
    setPcPreviewUrl("");
    setTitle("");
    setSubtitle("");
    setAlt("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleUploadAndAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !pcFile) {
      notify("Please select an image first.");
      return;
    }
    setIsUploading(true);
    try {
      const [origRes, pcRes] = await Promise.all([
        uploadWithLosslessCompression(selectedFile, "banners"),
        uploadWithLosslessCompression(pcFile, "banners"),
      ]);

      const originalUrl = origRes.url || origRes.dataUrl;
      const pcUrl = pcRes.url || pcRes.dataUrl;

      if (!originalUrl || !pcUrl) {
        notify("Upload failed. Please try again.");
        return;
      }

      cms.addHeroMemory(
        {
          src: pcUrl,
          originalSrc: originalUrl,
          title: title.trim() || "BDS Moment",
          subtitle: subtitle.trim() || "Bangladesh Debaters Society",
          alt: alt.trim() || title.trim() || "Bangladesh Debaters Society",
        },
        addToTop
      );

      clearUploadForm();
      await flushAndReport("Hero photo uploaded and published to both PC & Mobile!");
    } catch (err) {
      console.error(err);
      notify("Error uploading hero photo.");
    } finally {
      setIsUploading(false);
    }
  };

  const moveItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= memories.length) return;
    const next = [...memories];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    cms.reorderHeroMemories(next);
    void flushAndReport("Hero photo order published to live site.");
  };

  const handleDrop = (targetIdx: number) => {
    if (dragIdx === null || dragIdx === targetIdx) {
      setDragIdx(null);
      setDragOverIdx(null);
      return;
    }
    const next = [...memories];
    const [moved] = next.splice(dragIdx, 1);
    next.splice(targetIdx, 0, moved);
    cms.reorderHeroMemories(next);
    setDragIdx(null);
    setDragOverIdx(null);
    void flushAndReport("Hero photo order published to live site.");
  };

  const startEdit = (item: HeroMemoryItem) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditSubtitle(item.subtitle);
    setEditAlt(item.alt);
  };

  const saveEdit = (id: string) => {
    cms.updateHeroMemory(id, {
      title: editTitle.trim() || "BDS Moment",
      subtitle: editSubtitle.trim() || "Bangladesh Debaters Society",
      alt: editAlt.trim() || editTitle.trim() || "Bangladesh Debaters Society",
    });
    setEditingId(null);
    void flushAndReport("Hero photo details published.");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="wp-card p-4 sm:p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <LiquidInkHeading
            as="h1"
            text="Hero Section Photos"
            segments={["Hero Section", "Photos"]}
            className="wp-h1"
            delayMs={40}
            staggerMs={110}
          />
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Add, delete, or reorder hero photos. Changes update both the PC 3:4 Card Stack and the Mobile/Tablet 3D Tape-Roll Slider live.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#4374DA]/15 text-[#293581] dark:text-[#96CCDE] border border-[#4374DA]/30">
            {memories.length} Photos
          </span>
          <button
            type="button"
            disabled={isPublishing}
            onClick={() => {
              cms.reorderHeroMemories([...memories]);
              void flushAndReport("Hero photo order published to live site.");
            }}
            className="wp-btn wp-btn-primary inline-flex items-center gap-1.5 text-xs"
          >
            <CloudUpload className="w-3.5 h-3.5" />
            <span>{isPublishing ? "Publishing..." : "Publish Order"}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Restore default BDS hero photos? Custom order/uploads will be replaced.")) {
                cms.resetHeroMemories();
                void flushAndReport("Restored and published default hero photos.");
              }
            }}
            className="wp-btn inline-flex items-center gap-1.5 text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore Defaults</span>
          </button>
        </div>
      </div>

      {/* Add New Hero Photo */}
      <form
        onSubmit={handleUploadAndAdd}
        className="wp-card p-3.5 sm:p-5 rounded-2xl space-y-3 sm:space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Upload className="w-4 h-4 text-[#4374DA] dark:text-[#96CCDE]" />
            <span>Upload New Hero Photo (Auto-Expands for PC 3:4 Card)</span>
          </h2>
          <div className="shrink-0 self-start sm:self-auto">
            <SegmentedToggle
              ariaLabel="PC Card Fit Mode"
              value={fitMode === "cover" ? "cover" : "auto"}
              onChange={(val) => void handleModeChange(val)}
              options={[
                { value: "auto", label: "Auto Fit" },
                { value: "cover", label: "Cover" },
              ]}
            />
          </div>
        </div>

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) void handleFileChange(f);
          }}
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-white/15 hover:border-[#4374DA]/60 rounded-2xl p-4 sm:p-6 text-center cursor-pointer bg-white/[0.02] hover:bg-white/[0.04] transition"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => void handleFileChange(e.target.files?.[0] || null)}
          />
          <ImageIcon className="w-8 h-8 text-[#96CCDE] mx-auto mb-2 opacity-80" />
          <p className="text-xs sm:text-sm font-semibold text-white">
            {selectedFile ? selectedFile.name : "Click or drag & drop a photo here"}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            {dimensions
              ? `Original: ${dimensions.w} × ${dimensions.h}px • PC Card: 900 × 1200px (${appliedMode === "expand" ? "Auto-Expanded Backdrop" : "Center Cover"})`
              : "Any aspect ratio supported — landscape/square photos automatically expand for PC 3:4 cards."}
          </p>
        </div>

        {selectedFile && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start pt-2">
            {/* Live Previews */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-[#96CCDE] uppercase tracking-wider">
                  PC 3:4 Card
                </div>
                <div className="aspect-[3/4] rounded-2xl overflow-hidden border border-white/15 bg-slate-900 relative">
                  {isProcessing ? (
                    <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-400">
                      Processing...
                    </div>
                  ) : pcPreviewUrl ? (
                    <img src={pcPreviewUrl} alt="PC 3:4 Preview" className="w-full h-full object-cover" />
                  ) : null}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                  Mobile Slider
                </div>
                <div className="aspect-[3/4] rounded-2xl overflow-hidden border border-white/15 bg-slate-950 flex items-center justify-center p-1.5">
                  {originalPreviewUrl && (
                    <img
                      src={originalPreviewUrl}
                      alt="Mobile Original Preview"
                      className="max-w-full max-h-full object-contain rounded-lg"
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Metadata Inputs */}
            <div className="lg:col-span-7 space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. BDS Invitationals 2026"
                  className="wp-input w-full"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Subtitle</label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="e.g. Champion • Team Name"
                  className="wp-input w-full"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Alt Text (SEO & Accessibility)</label>
                <input
                  type="text"
                  value={alt}
                  onChange={(e) => setAlt(e.target.value)}
                  placeholder="Describe the photo"
                  className="wp-input w-full"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addToTop}
                    onChange={(e) => setAddToTop(e.target.checked)}
                    className="rounded border-white/20"
                  />
                  <span>Add as #1 (Front of Stack / Slider)</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={clearUploadForm}
                    className="wp-btn text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isUploading || isProcessing}
                    className="wp-btn wp-btn-shader text-xs"
                  >
                    {isUploading ? "Uploading..." : "Upload & Add to Hero"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </form>

      {/* Existing Photos Grid */}
      <div className="wp-card p-3.5 sm:p-5 rounded-2xl space-y-3 sm:space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Active Hero Photos ({memories.length})
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Drag cards or use the arrow buttons to rearrange display order.
            </p>
          </div>
          <div className="shrink-0 self-start sm:self-auto">
            <SegmentedToggle
              ariaLabel="Hero Photos Preview Mode"
              value={listPreviewMode}
              onChange={setListPreviewMode}
              options={[
                { value: "pc", label: "PC 3:4" },
                { value: "mobile", label: "Mobile" },
              ]}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {memories.map((item, idx) => {
            const isEditing = editingId === item.id;
            const thumbSrc =
              listPreviewMode === "mobile" ? item.originalSrc || item.src : item.src;

            return (
              <div
                key={item.id}
                draggable={!isEditing}
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverIdx !== idx) setDragOverIdx(idx);
                }}
                onDrop={() => handleDrop(idx)}
                onDragEnd={() => {
                  setDragIdx(null);
                  setDragOverIdx(null);
                }}
                className={`rounded-2xl border p-3 bg-white/[0.03] flex flex-col justify-between gap-3 transition ${
                  dragOverIdx === idx
                    ? "border-[#4374DA] ring-2 ring-[#4374DA]/40"
                    : "border-white/10"
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1 font-bold text-[#96CCDE]">
                      <GripVertical className="w-3.5 h-3.5 cursor-grab" />#{idx + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveItem(idx, -1)}
                        aria-label="Move earlier"
                        className="wp-btn !px-2 !py-1.5 !min-h-[32px] disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === memories.length - 1}
                        onClick={() => moveItem(idx, 1)}
                        aria-label="Move later"
                        className="wp-btn !px-2 !py-1.5 !min-h-[32px] disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="aspect-[3/4] rounded-xl overflow-hidden bg-slate-950 border border-white/10 flex items-center justify-center">
                    <img
                      src={thumbSrc}
                      alt={item.alt}
                      className={
                        listPreviewMode === "mobile"
                          ? "max-w-full max-h-full object-contain"
                          : "w-full h-full object-cover"
                      }
                      loading="lazy"
                    />
                  </div>

                  {isEditing ? (
                    <div className="space-y-2 text-xs">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="wp-input w-full text-xs"
                        placeholder="Title"
                      />
                      <input
                        type="text"
                        value={editSubtitle}
                        onChange={(e) => setEditSubtitle(e.target.value)}
                        className="wp-input w-full text-xs"
                        placeholder="Subtitle"
                      />
                      <input
                        type="text"
                        value={editAlt}
                        onChange={(e) => setEditAlt(e.target.value)}
                        className="wp-input w-full text-xs"
                        placeholder="Alt text"
                      />
                    </div>
                  ) : (
                    <div>
                      <div className="text-xs font-bold text-white line-clamp-1">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-400 line-clamp-1">
                        {item.subtitle}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
                  {isEditing ? (
                    <>
                      <button
                        type="button"
                        onClick={() => saveEdit(item.id)}
                        className="flex-1 wp-btn wp-btn-primary justify-center !py-1.5 !min-h-[34px] text-xs inline-flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" /> Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        aria-label="Cancel edit"
                        className="wp-btn !px-2.5 !py-1.5 !min-h-[34px] text-xs inline-flex items-center justify-center"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="flex-1 wp-btn justify-center !py-1.5 !min-h-[34px] text-xs inline-flex items-center gap-1"
                      >
                        <Pencil className="w-3 h-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete "${item.title}" from hero photos?`)) {
                            cms.deleteHeroMemory(item.id);
                            void flushAndReport("Hero photo deleted and synced.");
                          }
                        }}
                        aria-label="Delete photo"
                        className="wp-btn !px-2.5 !py-1.5 !min-h-[34px] !text-rose-500 dark:!text-rose-400 hover:!border-rose-500/40 inline-flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
