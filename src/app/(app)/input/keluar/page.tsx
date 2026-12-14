import { KeluarForm } from "@/components/keluar-form";
import {
  getCurrentUser,
  getItemList,
  getLastIssuedPoMap,
  getPoBalancesMap,
  getPoSupplierNotes,
  getRawPoBalancesForItem,
  getSerialPoMap,
  getTujuanOptions,
} from "@/lib/data";
import { todayISO } from "@/lib/format";
import { SERIAL_ITEM_CODE } from "@/lib/serial";


export const maxDuration = 60;

export const metadata = { title: "Input KELUAR" };

export default async function InputKeluarPage() {
  const items = await getItemList();
  const [
    poByCode,
    lastIssuedPoByCode,
    tujuan,
    serialPoByNumber,
    serialPoBalances,
    poSupplierNotes,
  ] = await Promise.all([
    getPoBalancesMap(),
    getLastIssuedPoMap(),
    getTujuanOptions(),
    getSerialPoMap(SERIAL_ITEM_CODE),
    getRawPoBalancesForItem(SERIAL_ITEM_CODE),
    getPoSupplierNotes(),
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
        serialPoByNumber={serialPoByNumber}
        serialPoBalances={serialPoBalances}
        poSupplierNotes={poSupplierNotes}
        tujuanOptions={tujuan}
        petugas={user.name}
        today={todayISO()}
      />
    </div>
  );
}
