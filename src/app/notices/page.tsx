import React from "react";
import { siteContent, NoticeItem } from "@/content/siteContent";
import { FileText, Calendar, Tag } from "lucide-react";

export default function NoticesPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-white/10 pb-4">
        <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
          Official Publications
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0B2545] dark:text-white font-editorial-en">
          Notices & Circulars
        </h1>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Official executive council orders, tournament allocations, and adjudication directives
        </p>
      </div>

      <div className="space-y-3">
        {siteContent.notices.map((notice: NoticeItem) => (
          <div
            key={notice.id}
            className="editorial-card rounded-2xl p-5 space-y-2 text-[#0B2545] dark:text-white"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-900/50 dark:text-amber-300 uppercase flex items-center gap-1">
                  <Tag className="w-2.5 h-2.5" />
                  <span>{notice.category}</span>
                </span>
                <span className="text-[11px] text-slate-500 flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-slate-400" />
                  <span>{notice.date}</span>
                </span>
              </div>
            </div>

            <h3 className="text-base font-bold font-editorial-en flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{notice.title}</span>
            </h3>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {notice.summary}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
