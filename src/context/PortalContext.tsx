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

export function PortalProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isAdminPortal, setIsAdminPortal] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const host = window.location.hostname.toLowerCase();
      const isSub =
        host.startsWith("desk.") ||
        host.startsWith("admin.") ||
        host.startsWith("executive.");
      const hasParam = window.location.search.includes("subdomain=desk");
      const isPath =
        pathname.startsWith("/admin") ||
        pathname.startsWith("/desk") ||
        pathname.startsWith("/admin-cloaked");

      if (isSub || hasParam || isPath) {
        setIsAdminPortal(true);
      } else {
        setIsAdminPortal(false);
      }
    }
  }, [pathname]);

  return (
    <PortalContext.Provider value={{ isAdminPortal, setIsAdminPortal }}>
      {children}
    </PortalContext.Provider>
  );
}

export const usePortal = () => useContext(PortalContext);
