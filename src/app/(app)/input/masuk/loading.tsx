import {
  FieldSkeleton,
  PageTitleSkeleton,
  SkeletonPage,
  TableSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <SkeletonPage label="Memuat input MASUK">
      <PageTitleSkeleton />
      <section className="rounded-xl border border-line bg-surface p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-2">
            <div className="h-4 w-40 rounded bg-surface-2" />
            <div className="h-3 w-64 max-w-full rounded bg-surface-2" />
          </div>
          <div className="h-9 w-32 rounded-lg bg-surface-2" />
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <FieldSkeleton />
          <FieldSkeleton />
          <FieldSkeleton />
        </div>
        <div className="mt-3">
          <FieldSkeleton />
        </div>
      </section>

      <div className="rounded-xl border border-line bg-surface">
        <div className="border-b border-line px-4 py-3">
          <div className="h-4 w-40 rounded bg-surface-2" />
          <div className="mt-2 h-3 w-56 rounded bg-surface-2" />
        </div>
        <TableSkeleton columns={6} rows={4} minWidth={980} withHeader={false} />
      </div>
    </SkeletonPage>
  );
}
