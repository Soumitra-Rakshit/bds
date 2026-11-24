/**
 * Bangladesh Debaters Society (BDS)
 * Client-Side Telemetry Engine
 * Sends non-blocking beacons on route navigation and maintains active session heartbeats.
 */

const VID_STORAGE_KEY = "bds_telemetry_vid_v2";

export function getOrCreateVisitorId(): string {
  if (typeof window === "undefined") return "server_ssr";
  try {
    let vid = localStorage.getItem(VID_STORAGE_KEY);
    if (!vid) {
      vid = `v_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      localStorage.setItem(VID_STORAGE_KEY, vid);
    }
    return vid;
  } catch {
    return `session_${Math.random().toString(36).substring(2, 9)}`;
  }
}

export function detectClientDevice(): "Mobile" | "Desktop" | "Tablet" {
  if (typeof window === "undefined") return "Desktop";
  const width = window.innerWidth;
  const ua = navigator.userAgent;

  if (/(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(ua) || (width >= 768 && width <= 1024)) {
    return "Tablet";
  }
  if (/Mobile|Android|iP(hone|od)|IEMobile|BlackBerry/i.test(ua) || width < 768) {
    return "Mobile";
  }
  return "Desktop";
}

export function detectReferrer(): string {
  if (typeof document === "undefined" || !document.referrer) {
    return "Direct / Bookmarks (bds.org.bd)";
  }
  try {
    const refUrl = new URL(document.referrer);
    if (refUrl.hostname.includes("facebook") || refUrl.hostname.includes("fb.me")) {
      return "Facebook & Debate Groups";
    }
    if (refUrl.hostname.includes("google")) {
      return "Google Organic Search";
    }
    if (refUrl.hostname === window.location.hostname) {
      return "Direct / Bookmarks (bds.org.bd)";
    }
    return refUrl.hostname;
  } catch {
    return "Direct / Bookmarks (bds.org.bd)";
  }
}

/**
 * Send hit beacon to server
 */
export function sendTrafficPing(path: string, isHeartbeat = false) {
  if (typeof window === "undefined") return;

  // Skip tracking for admin / desk paths
  if (path.startsWith("/admin") || path.startsWith("/desk")) return;

  const payload = {
    path,
    visitorId: getOrCreateVisitorId(),
    device: detectClientDevice(),
    referrer: detectReferrer(),
    screenWidth: typeof window !== "undefined" ? window.innerWidth : 1280,
    isHeartbeat,
  };

  const payloadStr = JSON.stringify(payload);

  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([payloadStr], { type: "application/json" });
      navigator.sendBeacon("/api/traffic/hit", blob);
    } else {
      fetch("/api/traffic/hit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payloadStr,
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    // Fail silently in restricted sandbox
  }
}
