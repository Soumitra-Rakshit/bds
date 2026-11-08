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
    <div id="bds-admin-portal" className="min-h-screen bg-[#070D18] text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#0B1528] rounded-3xl border border-amber-500/30 p-6 sm:p-8 shadow-2xl space-y-6 text-center">
        {/* Shield Icon */}
        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 mx-auto flex items-center justify-center">
          <ShieldAlert className="w-8 h-8 text-amber-400" />
        </div>

        {/* Heading */}
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10px] font-bold uppercase tracking-wider">
            <Lock className="w-3 h-3 text-amber-400" />
            <span>Subdomain Isolation Security Protocol</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold font-editorial-en text-white">
            Administrative Gateway Cloaked
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-md mx-auto">
            To eliminate vulnerability to brute-force crawlers and public directory scanners, the BDS Executive CMS is strictly separated from the public domain.
          </p>
        </div>

        {/* Security Rule Breakdown */}
        <div className="p-4 rounded-2xl bg-slate-900/90 border border-white/5 text-left space-y-2.5 text-xs text-slate-300">
          <div className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-400 mt-1.5 shrink-0" />
            <div>
              <strong className="text-white">Public Domain (bds.org.bd):</strong> Returns HTTP 404 for any <code className="text-amber-400 bg-slate-800 px-1 rounded font-mono">/admin</code> request in production (Zero Public Footprint).
            </div>
          </div>
          <div className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
            <div>
              <strong className="text-white">Private Subdomain (desk.bds.org.bd):</strong> The portal exclusively resolves on the dedicated administrative subdomain.
            </div>
          </div>
        </div>

        {/* Action Gateways */}
        <div className="space-y-2.5 pt-2">
          <a
            href="http://desk.localhost:3000"
            className="w-full py-3 px-5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-md transition active:scale-95"
          >
            <Globe className="w-4 h-4" />
            <span>Open via Subdomain (desk.localhost:3000)</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </a>

          <a
            href="/admin?subdomain=desk"
            className="w-full py-2.5 px-5 rounded-full bg-white/10 hover:bg-white/15 text-slate-200 font-semibold text-xs flex items-center justify-center gap-2 border border-white/10 transition"
          >
            <span>Simulate Subdomain Session (?subdomain=desk)</span>
          </a>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white pt-2 transition"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Return to Public Homepage</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
