"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { canOptimizeWithNextImage } from "@/lib/imageOptimization";

// In-memory cache of already resolved image URLs to prevent blur flicker on cached assets
const loadedImagesCache = new Set<string>();

export const DEFAULT_TOURNAMENT_COVER = "/images/bds-default-cover.jpg";

interface BlurUpImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  containerClassName?: string;
  sizes?: string;
  fallbackText?: string;
  fallbackIcon?: React.ReactNode;
  priority?: boolean;
  eager?: boolean;
  onLoad?: () => void;
}

export default function BlurUpImage({
  src,
  alt,
  className = "w-full h-full object-cover",
  containerClassName = "relative w-full h-full overflow-hidden bg-slate-100 dark:bg-slate-900",
  sizes = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw",
  priority = false,
  eager = false,
  onLoad,
}: BlurUpImageProps) {
  const effectiveSrc = src && src.trim() !== "" ? src : DEFAULT_TOURNAMENT_COVER;
  const imgRef = useRef<HTMLImageElement>(null);
  const mountTimeRef = useRef<number>(typeof performance !== "undefined" ? performance.now() : Date.now());

  // Check synchronously if already cached
  const isPreloaded = Boolean(effectiveSrc && loadedImagesCache.has(effectiveSrc));
  const [isLoaded, setIsLoaded] = useState<boolean>(isPreloaded);
  const [shouldAnimate, setShouldAnimate] = useState<boolean>(false);
  const [hasError, setHasError] = useState<boolean>(false);

  const finalSrc = hasError ? DEFAULT_TOURNAMENT_COVER : effectiveSrc;
  const useNextImage = canOptimizeWithNextImage(finalSrc);
  const hasPosition = /\b(relative|absolute|fixed|sticky)\b/.test(containerClassName);
  const resolvedContainerClass =
    useNextImage && !hasPosition ? `relative ${containerClassName}` : containerClassName;

  // Synchronous cache detection: if image was already cached or instantly completed in DOM
  useEffect(() => {
    if (!finalSrc) return;
    if (loadedImagesCache.has(finalSrc)) {
      setIsLoaded(true);
      setShouldAnimate(false);
      return;
    }
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      loadedImagesCache.add(finalSrc);
      setIsLoaded(true);
      setShouldAnimate(false);
    }
  }, [finalSrc]);

  const handleImageLoad = () => {
    if (finalSrc) loadedImagesCache.add(finalSrc);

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

  const showImmediately = priority || isLoaded;

  return (
    <div className={resolvedContainerClass}>
      {useNextImage ? (
        <Image
          ref={imgRef}
          src={finalSrc}
          alt={alt}
          fill
          sizes={sizes}
          quality={75}
          loading={priority || eager ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "low"}
          onLoad={handleImageLoad}
          onError={() => {
            if (!hasError) setHasError(true);
          }}
          className={`transition-opacity duration-200 ${
            showImmediately ? "opacity-100" : "opacity-0"
          } ${className}`}
        />
      ) : (
        <img
          ref={imgRef}
          src={finalSrc}
          alt={alt}
          loading={priority || eager ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "low"}
          onLoad={handleImageLoad}
          onError={() => {
            if (!hasError) setHasError(true);
          }}
          className={`transition-opacity duration-200 ${
            showImmediately ? "opacity-100" : "opacity-0"
          } ${className}`}
        />
      )}
    </div>
  );
}
