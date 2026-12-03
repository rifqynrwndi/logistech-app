import {
  CardSkeleton,
  FieldSkeleton,
  PageTitleSkeleton,
  SkeletonPage,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <SkeletonPage label="Memuat input KELUAR">
      <PageTitleSkeleton />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-5">
          <div className="rounded-xl border border-line bg-surface p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-2">
                <div className="h-4 w-40 rounded bg-surface-2" />
                <div className="h-3 w-64 max-w-full rounded bg-surface-2" />
              </div>
              <div className="h-9 w-32 rounded-lg bg-surface-2" />
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <FieldSkeleton />
              <FieldSkeleton />
            </div>
            <div className="mt-3 h-9 rounded-lg bg-surface-2/70" />
            <div className="mt-5 space-y-2">
              <div className="h-3 w-12 rounded bg-surface-2" />
              <div className="h-10 rounded-lg bg-surface-2" />
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_140px]">
              <FieldSkeleton />
              <FieldSkeleton />
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <FieldSkeleton />
              <FieldSkeleton />
            </div>
          </div>

          <div className="rounded-xl border border-line bg-surface">
            <div className="border-b border-line px-5 py-4">
              <div className="h-4 w-36 rounded bg-surface-2" />
              <div className="mt-2 h-3 w-48 rounded bg-surface-2" />
            </div>
            <div className="space-y-3 p-5">
              <div className="h-10 rounded-lg bg-surface-2/70" />
              <div className="h-10 rounded-lg bg-surface-2/70" />
            </div>
          </div>
        </div>

        <div className="xl:sticky xl:top-20">
          <CardSkeleton rows={5} />
        </div>
      </div>
    </SkeletonPage>
  );
}
