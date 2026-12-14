export default function NoticesLoading() {
  return (
    <div className="space-y-5 sm:space-y-6 animate-pulse">
      <div className="border-b border-slate-200/80 dark:border-white/10 pb-4 sm:pb-5 space-y-3">
        <div className="h-9 sm:h-11 w-64 rounded-2xl bg-slate-200/70 dark:bg-white/10" />
        <div className="h-4 w-72 max-w-full rounded-lg bg-slate-200/50 dark:bg-white/5" />
      </div>
      <div className="space-y-3">
        <div className="h-28 w-full rounded-2xl bg-slate-200/45 dark:bg-white/5" />
        <div className="h-28 w-full rounded-2xl bg-slate-200/40 dark:bg-white/5" />
        <div className="h-28 w-full rounded-2xl bg-slate-200/35 dark:bg-white/5" />
      </div>
    </div>
  );
}
