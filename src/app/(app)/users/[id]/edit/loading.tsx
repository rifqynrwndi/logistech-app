import {
  FieldSkeleton,
  PageTitleSkeleton,
  SkeletonPage,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <SkeletonPage label="Memuat edit pengguna">
      <div className="h-4 w-32 rounded bg-surface-2" />
      <PageTitleSkeleton />
      <div className="max-w-xl space-y-4 rounded-xl border border-line bg-surface p-5">
        <FieldSkeleton />
        <FieldSkeleton />
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldSkeleton />
          <FieldSkeleton />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <div className="h-9 w-20 rounded-lg bg-surface-2" />
          <div className="h-9 w-28 rounded-lg bg-surface-2" />
        </div>
      </div>
    </SkeletonPage>
  );
}
