"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, ZoomIn, ZoomOut, RotateCcw } from "lucide-react";
import { haptics } from "@/lib/haptics";

interface EventPhotoLightboxProps {
  isOpen: boolean;
  src: string;
  title: string;
  onClose: () => void;
}

export default function EventPhotoLightbox({
  isOpen,
  src,
  title,
  onClose,
}: EventPhotoLightboxProps) {
  const [mounted, setMounted] = useState(false);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const pinchDistRef = useRef<number | null>(null);
  const pinchScaleRef = useRef(1);
  const panStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const lastTapRef = useRef(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setScale(1);
      setOffset({ x: 0, y: 0 });
      return;
    }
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

  if (!mounted || !isOpen) return null;

  const updateScale = (next: number) => {
    const clamped = Math.max(1, Math.min(3, Number(next.toFixed(2))));
    setScale(clamped);
    if (clamped === 1) setOffset({ x: 0, y: 0 });
  };

  const handleImageTap = (e: React.MouseEvent) => {
    e.stopPropagation();
    const now = performance.now();
    if (now - lastTapRef.current < 280) {
      haptics.light();
      updateScale(scale > 1 ? 1 : 2);
      lastTapRef.current = 0;
    } else {
      lastTapRef.current = now;
    }
  };

  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchDistRef.current = Math.hypot(dx, dy);
      pinchScaleRef.current = scale;
      panStartRef.current = null;
    } else if (e.touches.length === 1 && scale > 1) {
      panStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        ox: offset.x,
        oy: offset.y,
      };
    }
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchDistRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      updateScale(pinchScaleRef.current * (dist / pinchDistRef.current));
    } else if (e.touches.length === 1 && panStartRef.current && scale > 1) {
      const dx = e.touches[0].clientX - panStartRef.current.x;
      const dy = e.touches[0].clientY - panStartRef.current.y;
      setOffset({
        x: panStartRef.current.ox + dx,
        y: panStartRef.current.oy + dy,
      });
    }
  };

  const onTouchEnd = () => {
    pinchDistRef.current = null;
    panStartRef.current = null;
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-xl flex flex-col items-center justify-between p-4 sm:p-6 animate-fade-in"
    >
      {/* Top Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl flex items-center justify-between gap-3 shrink-0"
      >
        <p className="text-xs sm:text-sm font-bold text-white/90 truncate">
          {title}
        </p>
        <button
          type="button"
          onClick={() => {
            haptics.light();
            onClose();
          }}
          aria-label="Close photo preview"
          className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition active:scale-95 cursor-pointer shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Zoomable Image Stage */}
      <div
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onClick={handleImageTap}
        className="flex-1 w-full flex items-center justify-center overflow-hidden touch-none select-none my-3"
      >
        <img
          src={src}
          alt={title}
          draggable={false}
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
            transition: pinchDistRef.current || panStartRef.current ? "none" : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
          className="max-w-full max-h-[75dvh] rounded-2xl object-contain shadow-2xl"
        />
      </div>

      {/* Bottom Zoom Controls */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-white shrink-0"
      >
        <button
          type="button"
          onClick={() => {
            haptics.selection();
            updateScale(scale - 0.5);
          }}
          disabled={scale <= 1}
          aria-label="Zoom out"
          className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/15 disabled:opacity-40 transition cursor-pointer"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            haptics.selection();
            updateScale(1);
          }}
          className="px-2.5 text-xs font-bold tabular-nums hover:text-white/80 cursor-pointer"
        >
          {Math.round(scale * 100)}%
        </button>
        <button
          type="button"
          onClick={() => {
            haptics.selection();
            updateScale(scale + 0.5);
          }}
          disabled={scale >= 3}
          aria-label="Zoom in"
          className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/15 disabled:opacity-40 transition cursor-pointer"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        {scale > 1 && (
          <button
            type="button"
            onClick={() => {
              haptics.light();
              updateScale(1);
            }}
            aria-label="Reset zoom"
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/15 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>,
    document.body
  );
}
