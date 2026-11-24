"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { ShieldAlert, Globe, ArrowRight, Home, Lock } from "lucide-react";
import { usePortal } from "@/context/PortalContext";

export default function AdminCloakedPage() {
  const { setIsAdminPortal } = usePortal();

  useEffect(() => {
    setIsAdminPortal(true);
    return () => setIsAdminPortal(false);
  }, [setIsAdminPortal]);

  return (
    <div
      id="bds-admin-portal"
      className="min-h-screen min-h-[100dvh] bg-[#F8F8F9] text-[#15171A] flex items-center justify-center p-4"
      style={{
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", Arial, var(--font-kalpurush), var(--font-noto-bengali), sans-serif',
      }}
    >
      <div className="w-full max-w-md bg-white rounded-[10px] border border-[#E6E6EA] p-6 sm:p-8 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-5 text-center">
        <div className="w-11 h-11 rounded-[8px] bg-[#F8F8F9] border border-[#E6E6EA] text-[#15171A] mx-auto flex items-center justify-center">
          <ShieldAlert className="w-5 h-5" strokeWidth={1.75} />
        </div>

        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[6px] bg-[#F8F8F9] border border-[#E6E6EA] text-[#6E717A] text-[11px] font-medium">
            <Lock className="w-3 h-3" strokeWidth={1.75} />
            <span>Subdomain Isolation Protocol</span>
          </div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#15171A]">
            Administrative Gateway Cloaked
          </h1>
          <p className="text-[13px] text-[#6E717A] leading-relaxed">
            To eliminate exposure to brute-force crawlers and public directory scanners, the BDS Executive CMS is isolated from the public domain.
          </p>
        </div>

        <div className="p-3.5 rounded-[8px] bg-[#F8F8F9] border border-[#E6E6EA] text-left space-y-2 text-[12.5px] text-[#3C3F47]">
          <div className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#B42318] mt-1.5 shrink-0" />
            <div>
              <strong className="font-semibold text-[#15171A]">Public Domain (bds.org.bd):</strong> Returns HTTP 404 for{" "}
              <code className="font-mono text-[11.5px] bg-white border border-[#E6E6EA] px-1 py-0.5 rounded-[4px] text-[#15171A]">
                /admin
              </code>{" "}
              in production.
            </div>
          </div>
          <div className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#067647] mt-1.5 shrink-0" />
            <div>
              <strong className="font-semibold text-[#15171A]">Private Subdomain (desk.bds.org.bd):</strong> Portal resolves exclusively on the dedicated administrative subdomain.
            </div>
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <a
            href="http://desk.localhost:3000"
            className="w-full h-10 px-4 rounded-[6px] bg-[#15171A] hover:bg-[#2C2F36] text-white font-medium text-[13px] flex items-center justify-center gap-2 transition"
          >
            <Globe className="w-4 h-4" strokeWidth={1.75} />
            <span>Open via Subdomain (desk.localhost:3000)</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
          </a>

          <a
            href="/admin?subdomain=desk"
            className="w-full h-9 px-4 rounded-[6px] bg-white hover:bg-[#F8F8F9] text-[#15171A] font-medium text-[13px] flex items-center justify-center gap-2 border border-[#D4D4DC] transition"
          >
            <span>Simulate Subdomain Session (?subdomain=desk)</span>
          </a>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[12.5px] text-[#6E717A] hover:text-[#15171A] pt-2 transition"
          >
            <Home className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Return to Public Homepage</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
