"use client";

import React from "react";
import Link from "next/link";
import { useCMS } from "@/context/CMSContext";
import { MapPin, Phone, Mail, Lock, Globe } from "lucide-react";

export default function Footer() {
  const { brand, contact, socials } = useCMS();

  return (
    <footer className="mt-20 border-t border-slate-200/80 dark:border-white/10 glass-surface-standard pt-12 pb-28 md:pb-14 px-4 sm:px-8 text-slate-800 dark:text-white transition-colors duration-200">
      <div className="max-w-7xl mx-auto space-y-10 relative z-10">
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
                <div className="text-xl font-black tracking-wider text-[#0B2545] dark:text-white font-editorial-en">
                  {brand.shortName}
                </div>
                <div className="text-sm font-semibold text-rose-700 dark:text-amber-400 font-editorial-bn leading-tight mt-0.5">
                  {brand.sloganBn}
                </div>
              </div>
            </div>

            <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed max-w-md font-sans">
              {brand.overview}
            </p>

            {/* Official Social Links */}
            <div className="flex items-center gap-2.5 pt-1">
              <a
                href={socials.facebook}
                target="_blank"
                rel="noopener noreferrer"
                title="Official Facebook Page"
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/15 border border-slate-200/80 dark:border-white/10 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-[#0B2545] dark:hover:text-white transition"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
              </a>

              {socials.instagram && (
                <a
                  href={socials.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Official Instagram"
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-pink-500/15 hover:border-pink-500/30 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-pink-600 dark:hover:text-pink-400 transition"
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                  </svg>
                </a>
              )}
            </div>
          </div>

          {/* Col 2: Navigation */}
          <div className="md:col-span-2 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 font-editorial-en">Explore</h4>
            <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
              <li><Link href="/" prefetch={true} className="hover:text-[#0B2545] dark:hover:text-amber-300 transition">Home</Link></li>
              <li><Link href="/#about" prefetch={true} className="hover:text-[#0B2545] dark:hover:text-amber-300 transition">About BDS</Link></li>
              <li><Link href="/tournaments" prefetch={true} className="hover:text-[#0B2545] dark:hover:text-amber-300 transition">Debate Calendar</Link></li>
              <li><Link href="/notices" prefetch={true} className="hover:text-[#0B2545] dark:hover:text-amber-300 transition">Notices & Circulars</Link></li>
              <li><Link href="/leadership" prefetch={true} className="hover:text-[#0B2545] dark:hover:text-amber-300 transition">Leadership</Link></li>
              <li><Link href="/resources" prefetch={true} className="hover:text-[#0B2545] dark:hover:text-amber-300 transition">Resources & Motions</Link></li>
            </ul>
          </div>

          {/* Col 3: Executive Panel & Contact */}
          <div className="md:col-span-5 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 font-editorial-en">Executive Panel</h4>
            <div className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
              <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
                <Globe className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Digital Channels & Virtual Circuit (No Physical Office)</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="flex flex-wrap gap-x-2">
                  <a href="tel:+8801407402144" className="hover:text-[#0B2545] dark:hover:text-emerald-300 transition font-medium">01407402144</a>
                  <span>•</span>
                  <a href="tel:+8801534685138" className="hover:text-[#0B2545] dark:hover:text-emerald-300 transition font-medium">01534685138</a>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-blue-600 dark:text-cyan-400 shrink-0" />
                <a href={`mailto:${contact.email}`} className="hover:underline break-all font-medium">{contact.email}</a>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-slate-200/80 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-[13px] text-slate-500 dark:text-slate-400">
          <div>
            © {new Date().getFullYear()} {brand.name}. All rights reserved. <span className="font-editorial-bn font-bold text-rose-700 dark:text-amber-400 text-sm ml-1">{brand.sloganBn}</span>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 font-mono">
            <span className="flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-slate-400" />
              <span>Zero-Trust Architecture</span>
            </span>
            <span>•</span>
            <span>BST UTC+6</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
