import { MasukForm } from "@/components/masuk-form";
import {
  getCurrentUser,
  getItemList,
  getPoBalancesMap,
  getSupplierOptions,
  getTujuanOptions,
} from "@/lib/data";
import { todayISO } from "@/lib/format";


export const maxDuration = 60;

export const metadata = { title: "Input MASUK" };

export default async function InputMasukPage() {
  const items = await getItemList();
  const [poByCode, supplierOptions, tujuan] = await Promise.all([
    getPoBalancesMap(),
    getSupplierOptions(),
    getTujuanOptions(),
  ]);
  const user = await getCurrentUser();

  return (
    <div>
      <div className="mb-5">
        <p className="text-xs text-muted">Input</p>
        <h2 className="mt-1 text-3xl font-semibold tracking-[-0.03em] text-ink">
          Input MASUK
        </h2>
      </div>

      <MasukForm
        items={items}
        poByCode={poByCode}
        supplierOptions={supplierOptions}
        tujuanOptions={tujuan}
        petugas={user.name}
        today={todayISO()}
      />
    </div>
  );
}
