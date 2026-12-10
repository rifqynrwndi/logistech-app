import {
  CardSkeleton,
  PageTitleSkeleton,
  SkeletonPage,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <SkeletonPage label="Memuat daftar revisi">
      <PageTitleSkeleton />
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <CardSkeleton key={index} rows={3} />
        ))}
      </div>
    </SkeletonPage>
  );
}
