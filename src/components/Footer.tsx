"use client";

import React from "react";
import Link from "next/link";
import { useCMS } from "@/context/CMSContext";
import { MapPin, Phone, Mail, Lock } from "lucide-react";

export default function Footer() {
  const { brand, contact, socials } = useCMS();

  return (
    <footer className="mt-20 border-t border-slate-200/80 dark:border-white/10 bg-slate-900 text-white pt-12 pb-24 md:pb-12 px-4 sm:px-8">
      <div className="max-w-7xl mx-auto space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12">
          {/* Col 1: Identity */}
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#0B2545] via-[#134074] to-[#1E3A8A] flex items-center justify-center text-white shadow-md border border-amber-400/50 shrink-0">
                <svg className="w-6 h-6 text-amber-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                </svg>
              </div>
              <div>
                <div className="text-lg font-black tracking-wider text-white font-editorial-en">
                  {brand.shortName}
                </div>
                <div className="text-xs font-bold text-amber-400 font-editorial-bn leading-tight">
                  {brand.sloganBn}
                </div>
              </div>
            </div>

            <p className="text-slate-300 text-xs leading-relaxed max-w-sm font-sans">
              {brand.overview}
            </p>

            {/* Official Social Link */}
            <div className="flex items-center gap-2 pt-1">
              <a
                href={socials.facebook}
                target="_blank"
                rel="noopener noreferrer"
                title="Official Facebook"
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
              </a>
            </div>
          </div>

          {/* Col 2: Navigation */}
          <div className="md:col-span-2 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-white font-editorial-en">Explore</h4>
            <ul className="space-y-2 text-xs text-slate-400">
              <li><Link href="/" prefetch={true} className="hover:text-amber-300 transition">Home</Link></li>
              <li><Link href="/#about" prefetch={true} className="hover:text-amber-300 transition">About BDS</Link></li>
              <li><Link href="/events" prefetch={true} className="hover:text-amber-300 transition">BDS Tournaments</Link></li>
              <li><Link href="/tournaments" prefetch={true} className="hover:text-amber-300 transition">External Tournaments</Link></li>
              <li><Link href="/notices" prefetch={true} className="hover:text-amber-300 transition">Notices & Circulars</Link></li>
              <li><Link href="/leadership" prefetch={true} className="hover:text-amber-300 transition">Leadership</Link></li>
            </ul>
          </div>

          {/* Col 3: Secretariat & Contact */}
          <div className="md:col-span-5 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-white font-editorial-en">Secretariat Desk</h4>
            <div className="space-y-2.5 text-xs text-slate-300">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{contact.office}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{contact.phone}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-blue-400 shrink-0" />
                <a href={`mailto:${contact.email}`} className="hover:underline">{contact.email}</a>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-400">
          <div>
            © {new Date().getFullYear()} {brand.name}. All rights reserved. <span className="font-editorial-bn font-bold text-amber-400">{brand.sloganBn}</span>
          </div>

          <div className="flex items-center gap-4">
            <Link
              href="/admin"
              className="hover:text-white transition flex items-center gap-1.5 text-slate-400 hover:text-amber-400 font-semibold"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>BDS Secretariat CMS</span>
            </Link>
            <span>•</span>
            <span>BST UTC+6</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
