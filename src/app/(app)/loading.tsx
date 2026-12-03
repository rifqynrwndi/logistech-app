export default function Loading() {
  return (
    <div
      aria-busy="true"
      aria-label="Memuat dashboard"
      className="animate-pulse space-y-6"
    >
      <div className="space-y-2">
        <div className="h-3 w-20 rounded bg-surface-2" />
        <div className="h-8 w-56 rounded bg-surface-2" />
        <div className="h-4 w-80 max-w-full rounded bg-surface-2" />
      </div>

      <div className="grid grid-cols-1 divide-y divide-line border-y border-line py-5 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {[0, 1, 2].map((item) => (
          <div key={item} className="space-y-2 py-4 sm:px-6 sm:py-0">
            <div className="h-3 w-24 rounded bg-surface-2" />
            <div className="h-10 w-20 rounded bg-surface-2" />
            <div className="h-3 w-32 rounded bg-surface-2" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="h-64 rounded-xl border border-line bg-surface p-5 xl:col-span-8">
          <div className="h-4 w-32 rounded bg-surface-2" />
          <div className="mt-6 h-40 rounded-lg bg-surface-2/70" />
        </div>
        <div className="h-64 rounded-xl border border-line bg-surface p-5 xl:col-span-4">
          <div className="h-4 w-24 rounded bg-surface-2" />
          <div className="mt-4 space-y-3">
            <div className="h-8 rounded bg-surface-2/70" />
            <div className="h-8 rounded bg-surface-2/70" />
            <div className="h-8 rounded bg-surface-2/70" />
          </div>
        </div>
      </div>

      <div className="h-72 rounded-xl border border-line bg-surface p-5">
        <div className="h-4 w-40 rounded bg-surface-2" />
        <div className="mt-5 space-y-3">
          <div className="h-9 rounded bg-surface-2/70" />
          <div className="h-9 rounded bg-surface-2/70" />
          <div className="h-9 rounded bg-surface-2/70" />
          <div className="h-9 rounded bg-surface-2/70" />
        </div>
      </div>
    </div>
  );
}
