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

export function isAdminHostname(_host: string): boolean {
  return false;
}

export function PortalProvider({
  children,
  initialIsAdminPortal = false,
}: {
  children: React.ReactNode;
  initialIsAdminPortal?: boolean;
}) {
  const pathname = usePathname();
  const isAdminPath = Boolean(
    pathname && (pathname === "/admin" || pathname.startsWith("/admin/"))
  );
  const [manualAdminPortal, setManualAdminPortal] = useState<boolean>(false);

  const isAdminPortal = initialIsAdminPortal || isAdminPath || manualAdminPortal;

  return (
    <PortalContext.Provider
      value={{ isAdminPortal, setIsAdminPortal: setManualAdminPortal }}
    >
      {children}
    </PortalContext.Provider>
  );
}

export const usePortal = () => useContext(PortalContext);
