import type { UnitOption } from "./types";

const PCS: UnitOption = { unit: "pcs", factor: 1 };
const ROLL = (factor: number): UnitOption => ({ unit: "roll", factor });
const DOS: UnitOption = { unit: "dos", factor: 500 };
const PASANG: UnitOption = { unit: "pasang", factor: 1 };

export interface QuantityEquivalent {
  baseUnit: string;
  alternatives: Array<{ unit: string; value: number }>;
}

export function quantityEquivalents(
  code: string,
  name: string,
  qty: number,
): QuantityEquivalent {
  const rule = unitRules(code, name);
  const alternatives = rule.units
    .filter((option) => option.factor > 1 && option.unit !== rule.unit)
    .map((option) => ({ unit: option.unit, value: qty / option.factor }))
    .filter((option) => option.value >= 0.1);

  return { baseUnit: rule.unit, alternatives };
}

export function unitRules(
  code: string,
  name: string,
): { unit: string; units: UnitOption[] } {
  const upper = name.toUpperCase();

  if (["B040120001", "B040120003", "B040120005"].includes(code)) {
    return { unit: "pcs", units: [PCS, ROLL(600)] };
  }
  if (code === "B040090002") {
    return { unit: "pcs", units: [PCS, ROLL(5000)] };
  }
  if (code === "B040090008") {
    return { unit: "pcs", units: [PCS, ROLL(500)] };
  }
  if (code === "B040090004") {
    return { unit: "pcs", units: [PCS, ROLL(1000)] };
  }
  if (code === "B040030051") {
    return { unit: "pcs", units: [PCS, ROLL(1332)] };
  }
  if (code === "B040110001") {
    return { unit: "roll", units: [ROLL(1)] };
  }
  if (code === "B010070017" || upper.includes("SARUNG TANGAN NITRIL")) {
    return { unit: "pcs", units: [PCS, PASANG, DOS] };
  }
  if (code === "B090230020") {
    return {
      unit: "liter",
      units: [
        { unit: "liter", factor: 1 },
        { unit: "drum", factor: 208 },
      ],
    };
  }
  if (
    [
      "B090030001",
      "B090030002",
      "B090030004",
      "B090320015",
      "B090320016",
    ].includes(code) ||
    upper.includes("ALCOHOL") ||
    upper.includes("SABUN")
  ) {
    return { unit: "liter", units: [{ unit: "liter", factor: 1 }] };
  }
  if (
    [
      "B090340004",
      "B090340005",
      "B090340006",
      "B090460004",
      "B090460005",
      "B090100001",
    ].includes(code) ||
    upper.includes("STPP") ||
    upper.includes("GARAM")
  ) {
    return { unit: "kg", units: [{ unit: "kg", factor: 1 }] };
  }
  if (code === "B090170001" || upper.includes("KAPORIT")) {
    return { unit: "pail", units: [{ unit: "pail", factor: 1 }] };
  }
  if (code === "B030570034" || upper.includes("TINTA")) {
    return { unit: "botol", units: [{ unit: "botol", factor: 1 }] };
  }
  if (code === "B090120001" || upper.includes("FREON")) {
    return { unit: "tabung", units: [{ unit: "tabung", factor: 1 }] };
  }
  if (upper.includes("STRAPPING")) {
    return { unit: "pcs", units: [PCS, ROLL(600)] };
  }
  if (upper.includes("BARCODE")) {
    return { unit: "pcs", units: [PCS, ROLL(5000)] };
  }
  if (upper.includes("SHRINK")) {
    return { unit: "pcs", units: [PCS, ROLL(1332)] };
  }
  return { unit: "pcs", units: [PCS] };
}
