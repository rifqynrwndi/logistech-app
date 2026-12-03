import {
  FilterBarSkeleton,
  PageTitleSkeleton,
  SkeletonPage,
  TableSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <SkeletonPage label="Memuat stok per PO">
      <PageTitleSkeleton />
      <div className="rounded-xl border border-line bg-surface">
        <FilterBarSkeleton selects={1} />
        <TableSkeleton columns={7} rows={10} minWidth={940} withHeader={false} />
      </div>
    </SkeletonPage>
  );
}
