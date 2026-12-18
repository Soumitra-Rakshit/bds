import { getImageProps } from "next/image";
import type { HeroMemoryItem } from "@/content/heroMemories";
import { canOptimizeWithNextImage } from "@/lib/imageOptimization";

const DEFAULT_MOBILE_HERO_SRC =
  "/images/memories/original/memory-01-swadhin-bangla-champion.webp";
const DEFAULT_DESKTOP_HERO_SRC =
  "/images/memories/memory-01-swadhin-bangla-champion.webp";
const DEFAULT_HERO_ALT =
  "Swadhin Bangla Debate Competition 2.0 Champion - Bangladesh Debaters Society";

export function getHeroLcpImageProps(firstMemory?: HeroMemoryItem | null) {
  const mobileSrc =
    firstMemory?.originalSrc || firstMemory?.src || DEFAULT_MOBILE_HERO_SRC;
  const desktopSrc = firstMemory?.src || DEFAULT_DESKTOP_HERO_SRC;
  const alt = firstMemory?.alt || DEFAULT_HERO_ALT;

  const mobileImgProps = canOptimizeWithNextImage(mobileSrc)
    ? getImageProps({
        src: mobileSrc,
        alt,
        width: 900,
        height: 1200,
        quality: 75,
        sizes: "(max-width: 640px) 272px, 334px",
      }).props
    : {
        src: mobileSrc,
        alt,
        width: 900,
        height: 1200,
        srcSet: undefined as string | undefined,
        sizes: "(max-width: 640px) 272px, 334px",
      };

  const desktopImgProps = canOptimizeWithNextImage(desktopSrc)
    ? getImageProps({
        src: desktopSrc,
        alt,
        width: 900,
        height: 1200,
        quality: 75,
        sizes: "(min-width: 1280px) 420px, 390px",
      }).props
    : {
        src: desktopSrc,
        alt,
        width: 900,
        height: 1200,
        srcSet: undefined as string | undefined,
        sizes: "(min-width: 1280px) 420px, 390px",
      };

  const mobilePreloadHref = canOptimizeWithNextImage(mobileSrc)
    ? `/_next/image?url=${encodeURIComponent(mobileSrc)}&w=640&q=75`
    : mobileSrc;
  const desktopPreloadSrcSet = canOptimizeWithNextImage(desktopSrc)
    ? [480, 640, 768, 1024]
        .map((w) => `/_next/image?url=${encodeURIComponent(desktopSrc)}&w=${w}&q=75 ${w}w`)
        .join(", ")
    : undefined;

  return {
    mobileImgProps,
    desktopImgProps,
    mobileSrc,
    mobilePreloadHref,
    desktopSrc,
    desktopPreloadSrcSet,
    alt,
  };
}
