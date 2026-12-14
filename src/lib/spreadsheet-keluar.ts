import ExcelJS from "exceljs";
import type { NotaSummary } from "./nota";

const FONT = "Times New Roman";
const THIN = { style: "thin" as const };
const HEADER_FILL = "FFAEAAAA";
const SIGNATURE_LINE_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAGQAAAABCAYAAAAo2wu9AAAAEklEQVR4nGNkYGD4zzAKBg0AAI6kAQHm7oHhAAAAAElFTkSuQmCC";

const border = {
  top: THIN,
  left: THIN,
  bottom: THIN,
  right: THIN,
};

function dateSheetName(iso: string) {
  const [year, month, day] = iso.split("-");
  return `${day}-${month}-${year}`;
}

function dateFileLabel(iso: string) {
  const [year, month, day] = iso.split("-");
  return `${day}-${month}-${year}`;
}

function excelDate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  // Excel stores a date without a timezone; write UTC midnight so the
  // serialized value stays on the intended calendar day.
  return new Date(Date.UTC(year, month - 1, day));
}

export function keluarFileName(iso: string) {
  return `NOTA-KELUAR-${dateFileLabel(iso)}.xlsx`;
}

/**
 * Sort by destination A-Z, but keep the original input order inside each
 * destination. Array#sort is stable, so equal destinations stay in place.
 */
export function sortKeluarRows(rows: NotaSummary[]) {
  return [...rows].sort((a, b) =>
    a.tujuan.localeCompare(b.tujuan, "id", { sensitivity: "base" }),
  );
}

export function buildKeluarWorkbook(rows: NotaSummary[], dateISO: string) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Logistech";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(dateSheetName(dateISO), {
    properties: { defaultRowHeight: 22.5, dyDescent: 0.2 },
    views: [{}],
    pageSetup: {
      paperSize: 9,
      orientation: "portrait",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: {
        left: 0.25,
        right: 0.25,
        top: 0.75,
        bottom: 0.75,
        header: 0.3,
        footer: 0.3,
      },
    },
  });

  const longestItem = rows.reduce(
    (longest, row) => Math.max(longest, row.namaItem.length),
    0,
  );
  // Excel column width is not the same as character count: Times New Roman
  // 16 needs roughly 1.65 width units per character. Give each daily sheet
  // enough room for its longest item so names do not wrap.
  const itemWidth = Math.min(
    160,
    Math.max(60.14, Math.round((longestItem * 1.65 + 2) * 100) / 100),
  );
  const longestTujuan = rows.reduce(
    (longest, row) => Math.max(longest, row.tujuan.length),
    0,
  );
  const noteWidth = Math.min(
    60,
    Math.max(31.71, Math.round((longestTujuan * 1.2 + 12) * 100) / 100),
  );

  sheet.getColumn("A").width = 5.43;
  sheet.getColumn("B").width = 16.71;
  sheet.getColumn("C").width = itemWidth;
  sheet.getColumn("D").width = 18.43;
  sheet.getColumn("E").width = 15;
  sheet.getColumn("F").width = noteWidth;

  sheet.mergeCells("A1:C1");
  sheet.mergeCells("A2:C2");
  sheet.mergeCells("A5:F5");

  const titleFont = { name: FONT, size: 18, bold: true };
  const bodyFont = { name: FONT, size: 16 };
  const headerFont = { name: FONT, size: 16, bold: true };
  const footerFont = { name: FONT, size: 12 };

  sheet.getCell("A1").value = "PT.SUMBER KALIMANTAN ABADI   ";
  sheet.getCell("A1").font = titleFont;
  sheet.getCell("A1").alignment = { horizontal: "left", vertical: "middle" };

  sheet.getCell("A2").value = "TARAKAN";
  sheet.getCell("A2").font = titleFont;
  sheet.getCell("A2").alignment = { horizontal: "left", vertical: "middle" };

  sheet.getCell("A5").value = "PENERIMAAN MATERIAL";
  sheet.getCell("A5").font = titleFont;
  sheet.getCell("A5").numFmt = "0%";
  sheet.getCell("A5").alignment = { horizontal: "center", vertical: "middle" };

  for (const rowNumber of [1, 2, 3, 4]) {
    sheet.getRow(rowNumber).height = 23.25;
  }
  for (const rowNumber of [6, 7]) {
    sheet.getRow(rowNumber).height = 12.75;
  }

  const headers = [
    "NO",
    "TANGGAL",
    "JENIS MATERIAL",
    "KODE",
    "JUMLAH",
    "KETERANGAN ",
  ];
  const headerAlignments: Array<"center" | "left"> = [
    "center",
    "center",
    "left",
    "center",
    "center",
    "left",
  ];

  headers.forEach((value, index) => {
    const cell = sheet.getCell(8, index + 1);
    cell.value = value;
    cell.font = headerFont;
    cell.numFmt = "0%";
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: HEADER_FILL },
    };
    cell.border = border;
    cell.alignment = {
      horizontal: headerAlignments[index],
      vertical: "middle",
    };
  });
  sheet.getRow(8).height = 30;

  const firstDataRow = 9;
  rows.forEach((row, index) => {
    const rowNumber = firstDataRow + index;
    const sheetRow = sheet.getRow(rowNumber);
    sheetRow.height = 30;

    const values: Array<string | number | Date> = [
      index + 1,
      excelDate(row.tanggal),
      row.namaItem,
      row.code,
      row.jumlah,
      row.tujuan,
    ];

    values.forEach((value, columnIndex) => {
      const cell = sheet.getCell(rowNumber, columnIndex + 1);
      cell.value = value;
      cell.font = bodyFont;
      cell.border = border;
      cell.alignment = {
        horizontal:
          columnIndex === 0 ||
          columnIndex === 1 ||
          columnIndex === 3 ||
          columnIndex === 4
            ? "center"
            : "left",
        vertical: "middle",
        wrapText: columnIndex > 0,
      };
    });

    sheet.getCell(rowNumber, 2).numFmt = "d-mmm-yy";
  });

  const lastDataRow = firstDataRow + rows.length - 1;
  const signatureRow = lastDataRow + 3;
  const tickRow = lastDataRow + 7;
  const divisionRow = lastDataRow + 8;

  for (let rowNumber = lastDataRow + 1; rowNumber <= divisionRow; rowNumber += 1) {
    sheet.getRow(rowNumber).height = 15.75;
  }

  const signatureLeft = sheet.getCell(signatureRow, 3);
  signatureLeft.value = "Diterima oleh,";
  signatureLeft.font = footerFont;
  signatureLeft.alignment = { horizontal: "left", vertical: "middle" };

  const signatureRight = sheet.getCell(signatureRow, 6);
  signatureRight.value = "Diserahkan oleh,";
  signatureRight.font = footerFont;
  signatureRight.alignment = { horizontal: "left", vertical: "middle" };

  const tick = sheet.getCell(tickRow, 5);
  tick.value = "`";
  tick.font = footerFont;
  tick.alignment = { horizontal: "center", vertical: "middle" };

  const divisionLeft = sheet.getCell(divisionRow, 3);
  divisionLeft.value = "Divisi :";
  divisionLeft.font = footerFont;
  divisionLeft.alignment = { horizontal: "left", vertical: "middle" };

  const divisionRight = sheet.getCell(divisionRow, 6);
  divisionRight.value = " Divisi : LOGISTIK";
  divisionRight.font = footerFont;
  divisionRight.alignment = { horizontal: "left", vertical: "middle" };

  // The reference sheet draws short signature lines above the division row.
  const lineImageId = workbook.addImage({
    base64: SIGNATURE_LINE_BASE64,
    extension: "png",
  });
  const lineAnchor = (column: number) =>
    ({
      nativeCol: column,
      nativeColOff: 28575,
      nativeRow: tickRow - 1,
      nativeRowOff: 180975,
    }) as unknown as { col: number; row: number };

  for (const column of [2, 5]) {
    sheet.addImage(lineImageId, {
      tl: lineAnchor(column),
      ext: { width: 86, height: 1 },
    });
  }

  return workbook;
}

export async function renderKeluarWorkbook(rows: NotaSummary[], dateISO: string) {
  const workbook = buildKeluarWorkbook(rows, dateISO);
  const buffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(buffer);
}
