"use client";

import React, { useState, useEffect, useRef } from "react";
import { Trophy, Image as ImageIcon } from "lucide-react";

// In-memory cache of already resolved image URLs to prevent blur flicker on cached assets
const loadedImagesCache = new Set<string>();

interface BlurUpImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  containerClassName?: string;
  fallbackText?: string;
  fallbackIcon?: React.ReactNode;
  priority?: boolean;
  onLoad?: () => void;
}

export default function BlurUpImage({
  src,
  alt,
  className = "w-full h-full object-cover",
  containerClassName = "relative w-full h-full overflow-hidden bg-slate-100 dark:bg-slate-900",
  fallbackText,
  fallbackIcon,
  priority = false,
  onLoad,
}: BlurUpImageProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const mountTimeRef = useRef<number>(typeof performance !== "undefined" ? performance.now() : Date.now());

  // Check synchronously if already cached
  const isPreloaded = Boolean(src && loadedImagesCache.has(src));
  const [isLoaded, setIsLoaded] = useState<boolean>(isPreloaded);
  const [shouldAnimate, setShouldAnimate] = useState<boolean>(false);
  const [hasError, setHasError] = useState<boolean>(false);

  // Synchronous cache detection: if image was already cached or instantly completed in DOM
  useEffect(() => {
    if (!src) return;
    if (loadedImagesCache.has(src)) {
      setIsLoaded(true);
      setShouldAnimate(false);
      return;
    }
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      loadedImagesCache.add(src);
      setIsLoaded(true);
      setShouldAnimate(false);
    }
  }, [src]);

  const handleImageLoad = () => {
    if (src) loadedImagesCache.add(src);

    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    const duration = now - mountTimeRef.current;

    // Only apply progressive blur-up animation if the asset took real network loading time (> 120ms)
    // Fast loads and cached images stay razor-sharp with zero blur flicker
    if (duration > 120 && !isPreloaded) {
      setShouldAnimate(true);
    } else {
      setShouldAnimate(false);
    }

    setIsLoaded(true);
    if (onLoad) onLoad();
  };

  // If no source provided or failed to load
  if (!src || hasError) {
    return (
      <div
        className={`${containerClassName} flex flex-col items-center justify-center p-4 text-center select-none bg-gradient-to-br from-slate-100 via-slate-200 to-slate-100 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 border border-slate-200/80 dark:border-white/10`}
      >
        <div className="w-10 h-10 rounded-2xl bg-white/80 dark:bg-white/10 shadow-sm flex items-center justify-center text-[#4374DA] dark:text-[#96CCDE] mb-2">
          {fallbackIcon || <Trophy className="w-5 h-5" />}
        </div>
        <span className="text-xs font-bold text-slate-700 dark:text-slate-300 font-editorial-en line-clamp-1 max-w-[85%]">
          {fallbackText || alt}
        </span>
        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium mt-0.5">
          Official Tournament Poster
        </span>
      </div>
    );
  }

  return (
    <div className={`blur-up-container ${containerClassName}`}>
      {/* ⚡ Perceived Performance: Left-to-Right Shimmer (Only rendered during actual network loading) */}
      {!isLoaded && (
        <div
          aria-hidden="true"
          className="skeleton-shimmer absolute inset-0 z-0 pointer-events-none"
        />
      )}

      {/* 🌊 Progressive Blur-Up Image (Zero blur flicker if already cached/loaded) */}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        onLoad={handleImageLoad}
        onError={() => setHasError(true)}
        className={`transition-all duration-500 ${
          isLoaded
            ? shouldAnimate
              ? "blur-up-image is-loaded"
              : "opacity-100 filter-none scale-100"
            : "blur-up-image is-loading"
        } ${className}`}
      />
    </div>
  );
}
