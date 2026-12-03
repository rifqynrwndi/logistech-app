import {
  PageTitleSkeleton,
  SkeletonPage,
  TableSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <SkeletonPage label="Memuat pengguna">
      <PageTitleSkeleton />
      <TableSkeleton columns={5} rows={8} minWidth={720} />
    </SkeletonPage>
  );
}
