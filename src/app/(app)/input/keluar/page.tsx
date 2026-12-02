import { KeluarForm } from "@/components/keluar-form";
import {
  getCurrentUser,
  getItemList,
  getLastIssuedPoMap,
  getPoBalancesMap,
  getTujuanOptions,
} from "@/lib/data";
import { todayISO } from "@/lib/format";


export const metadata = { title: "Input KELUAR" };

export default async function InputKeluarPage() {
  const items = await getItemList();
  const [poByCode, lastIssuedPoByCode, tujuan] = await Promise.all([
    getPoBalancesMap(items),
    getLastIssuedPoMap(),
    getTujuanOptions(),
  ]);
  const user = await getCurrentUser();

  return (
    <div>
      <div className="mb-5">
        <p className="text-xs text-muted">Input</p>
        <h2 className="mt-1 text-3xl font-semibold tracking-[-0.03em] text-ink">
          Input KELUAR
        </h2>
      </div>

      <KeluarForm
        items={items}
        poByCode={poByCode}
        lastIssuedPoByCode={lastIssuedPoByCode}
        tujuanOptions={tujuan}
        petugas={user.name}
        today={todayISO()}
      />
    </div>
  );
}
