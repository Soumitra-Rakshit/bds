"use client";

import Link from "next/link";
import { Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
      <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center mb-6">
        <span className="text-2xl font-bold font-editorial-en">404</span>
      </div>
      <h1 className="text-2xl sm:text-3xl font-bold font-editorial-en text-slate-900 dark:text-white mb-2">
        Page Not Found
      </h1>
      <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mb-8 font-editorial-bn">
        অনুরোধকৃত পৃষ্ঠাটি খুঁজে পাওয়া যায়নি অথবা এটি স্থানান্তর করা হয়েছে।
      </p>
      <Link
        href="/"
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0B2545] text-white hover:bg-[#133E68] text-xs font-semibold shadow-md active:scale-95 transition"
      >
        <Home className="w-4 h-4" />
        <span>Return to Homepage</span>
      </Link>
    </div>
  );
}
