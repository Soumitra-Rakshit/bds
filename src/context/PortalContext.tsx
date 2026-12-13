"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { usePathname } from "next/navigation";

interface PortalContextType {
  isAdminPortal: boolean;
  setIsAdminPortal: (val: boolean) => void;
}

const PortalContext = createContext<PortalContextType>({
  isAdminPortal: false,
  setIsAdminPortal: () => {},
});

export function isAdminHostname(host: string): boolean {
  const normalized = host.toLowerCase();
  const configuredDomain = process.env.NEXT_PUBLIC_ADMIN_DOMAIN?.trim().toLowerCase();
  return (
    normalized.startsWith("desk.") ||
    normalized.startsWith("admin.") ||
    normalized.startsWith("executive.") ||
    normalized.includes("-desk.") ||
    normalized.includes("-admin.") ||
    (Boolean(configuredDomain) && normalized === configuredDomain)
  );
}

export function PortalProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isAdminPortal, setIsAdminPortal] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsAdminPortal(
        isAdminHostname(window.location.hostname) ||
          window.location.pathname.startsWith("/admin")
      );
    }
  }, [pathname]);

  return (
    <PortalContext.Provider value={{ isAdminPortal, setIsAdminPortal }}>
      {children}
    </PortalContext.Provider>
  );
}

export const usePortal = () => useContext(PortalContext);
