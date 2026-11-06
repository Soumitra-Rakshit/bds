"use client";

import React from "react";
import { BookOpen, FileText, Download, Scale } from "lucide-react";

export default function ResourcesPage() {
  const documents = [
    {
      title: "BDS National Constitution & Bylaws",
      category: "Governance",
      format: "PDF (Official Seal)",
      desc: "The supreme governing document of Bangladesh Debaters Society outlining executive council elections, affiliation rules, and council powers.",
    },
    {
      title: "Asian Parliamentary (AP 3v3) Official Rulebook",
      category: "Rulebook",
      format: "PDF (Standard Edition)",
      desc: "Complete guide on Asian Parliamentary debate structure, Prime Minister through Government Whip duties, POIs, and reply speech regulations.",
    },
    {
      title: "National Speaker Scale & Adjudication Rubrics",
      category: "Adjudication",
      format: "PDF (TAB Scale 68-82)",
      desc: "Standardized national judging criteria, matter/manner breakdown, consensus adjudication guidelines, and speaker score benchmarks.",
    },
    {
      title: "Curated Motion Archive (2020–2026)",
      category: "Motions Bank",
      format: "Online Motion Database",
      desc: "Collection of over 500 competitive debate motions across Economics, International Relations, Law, Social Justice, and Technology.",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-white/10 pb-4">
        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
          Official Repository
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0B2545] dark:text-white font-editorial-en">
          Debating Resources & Rulebooks
        </h1>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          National Constitution, Parliamentary Rulebooks, Speaker Scales & Motions Bank
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {documents.map((doc, idx) => (
          <div
            key={idx}
            className="editorial-card rounded-3xl p-6 space-y-3 text-[#0B2545] dark:text-white flex flex-col justify-between"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-900/50 dark:text-amber-300 uppercase">
                  {doc.category}
                </span>
                <span className="text-[11px] text-slate-500 font-mono">{doc.format}</span>
              </div>

              <h3 className="text-base font-bold font-editorial-en flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-amber-500 shrink-0" />
                <span>{doc.title}</span>
              </h3>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{doc.desc}</p>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => alert(`Accessing: ${doc.title}`)}
                className="px-4 py-1.5 rounded-full bg-[#0B2545] hover:bg-[#134074] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-[#0B2545] text-xs font-bold flex items-center gap-1.5 active:scale-95 transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>View Document</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
