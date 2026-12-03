import {
  FilterBarSkeleton,
  PageTitleSkeleton,
  SkeletonPage,
  TableSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <SkeletonPage label="Memuat transaksi masuk">
      <PageTitleSkeleton action />
      <div className="rounded-xl border border-line bg-surface">
        <FilterBarSkeleton selects={4} />
        <TableSkeleton columns={9} rows={10} minWidth={1060} withHeader={false} />
      </div>
    </SkeletonPage>
  );
}
