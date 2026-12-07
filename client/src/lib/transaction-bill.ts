import type { Cell as ExcelCell, CellValue, Worksheet } from "exceljs";
import type { Shop, Transaction, Vehicle } from "@/lib/api";

export const billRValueFields = [
  { key: "aay_wheat", label: "AAY W" },
  { key: "aay_rice", label: "AAY R" },
  { key: "nfsa_wheat", label: "NFSA W" },
  { key: "nfsa_rice", label: "NFSA R" },
  { key: "phh_cmr", label: "PHH CMR" },
  { key: "aay_cmr", label: "AAY CMR" },
  { key: "sugar", label: "SUGAR" },
] as const;

export type BillRValueKey = (typeof billRValueFields)[number]["key"];
export type BillRValues = Partial<Record<BillRValueKey, string>>;

export interface TransactionBillRecord {
  transaction: Transaction;
  shop: Shop;
  vehicle: Vehicle;
}

export interface TransactionBillOptions {
  month: string;
  location: string;
  scheme: string;
  phase: string;
  rValues: BillRValues;
}

interface BillPhase {
  vehicle: Vehicle;
  phase: string;
  records: TransactionBillRecord[];
}

const entriesPerPhase = 20;
const companyName =
  "CREATIVE GRAINS & TRANSPORTATION SERVICES PVT. LTD.";
const companyAddress =
  "SHOP NO. 03, BUILDING NO. 4, VAHATUK NAGAR, AMBOLI, MUMBAI-400 058";

function toHundredths(value: string | number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;
}

function asQuintals(value: number): number {
  return value / 100;
}

function romanToNumber(value: string): number | null {
  const numerals: Record<string, number> = {
    I: 1,
    V: 5,
    X: 10,
    L: 50,
    C: 100,
    D: 500,
    M: 1000,
  };
  const normalized = value.toUpperCase();
  if (!/^[IVXLCDM]+$/.test(normalized)) return null;

  let total = 0;
  for (let index = 0; index < normalized.length; index += 1) {
    const current = numerals[normalized[index]!]!;
    const next = numerals[normalized[index + 1]!] ?? 0;
    total += current < next ? -current : current;
  }
  return total;
}

function toRoman(value: number): string {
  const numerals: Array<[number, string]> = [
    [1000, "M"],
    [900, "CM"],
    [500, "D"],
    [400, "CD"],
    [100, "C"],
    [90, "XC"],
    [50, "L"],
    [40, "XL"],
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ];
  let remaining = value;
  let result = "";
  for (const [amount, numeral] of numerals) {
    while (remaining >= amount) {
      result += numeral;
      remaining -= amount;
    }
  }
  return result;
}

function phaseName(basePhase: string, offset: number): string {
  const roman = romanToNumber(basePhase);
  if (roman !== null) return toRoman(roman + offset);
  return offset === 0 ? basePhase : `${basePhase} ${offset + 1}`;
}

function sortRecords(
  left: TransactionBillRecord,
  right: TransactionBillRecord,
): number {
  return (
    left.transaction.date.localeCompare(right.transaction.date) ||
    left.transaction.gate_pass_no - right.transaction.gate_pass_no ||
    left.transaction.id - right.transaction.id
  );
}

function splitIntoPhases(
  records: TransactionBillRecord[],
  basePhase: string,
): BillPhase[] {
  const grouped = new Map<number, TransactionBillRecord[]>();
  for (const record of records) {
    const group = grouped.get(record.vehicle.id) ?? [];
    group.push(record);
    grouped.set(record.vehicle.id, group);
  }

  const phases: BillPhase[] = [];
  for (const group of grouped.values()) {
    group.sort(sortRecords);
    for (let start = 0; start < group.length; start += entriesPerPhase) {
      const offset = Math.floor(start / entriesPerPhase);
      phases.push({
        vehicle: group[0]!.vehicle,
        phase: phaseName(basePhase, offset),
        records: group.slice(start, start + entriesPerPhase),
      });
    }
  }
  return phases;
}

function transactionQuantities(
  transaction: Transaction,
): [number, number, number, number, number, number, number, number] {
  const quantityFor = (
    name: RegExp,
    legacyQuantity: string | number,
  ): number => {
    const commodity = transaction.commodities?.find((item) =>
      name.test(item.name.trim().toLowerCase()),
    );
    return toHundredths(commodity?.quantity ?? legacyQuantity);
  };
  const aayWheat = quantityFor(/\baay\b.*\bwheat\b/, transaction.aay_wheat);
  const aayRice = quantityFor(/\baay\b.*\brice\b/, transaction.aay_rice);
  const nfsaWheat = quantityFor(
    /\b(phh|nfsa)\b.*\bwheat\b/,
    transaction.phh_wheat,
  );
  const nfsaRice = quantityFor(
    /\b(phh|nfsa)\b.*\brice\b/,
    transaction.phh_rice,
  );
  const phhCmr = quantityFor(/\bphh\b.*\bcmr\b/, 0);
  const aayCmr = quantityFor(/\baay\b.*\bcmr\b/, 0);
  const sugar = quantityFor(/\bsugar\b/, transaction.sugar);
  return [
    aayWheat,
    aayRice,
    nfsaWheat,
    nfsaRice,
    phhCmr,
    aayCmr,
    sugar,
    aayWheat + aayRice + nfsaWheat + nfsaRice + sugar,
  ];
}

function actualRValue(key: BillRValueKey, values: BillRValues): number | null {
  const value = values[key]?.trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : null;
}

function monthLabel(month: string): string {
  const date = new Date(`${month}-01T00:00:00`);
  return new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
  }).format(date);
}

function dateRangeLabel(month: string): string {
  const [yearText, monthText] = month.split("-");
  const year = Number(yearText);
  const monthNumber = Number(monthText);
  const monthName = new Intl.DateTimeFormat("en", { month: "short" }).format(
    new Date(year, monthNumber - 1, 1),
  );
  const lastDay = new Date(year, monthNumber, 0).getDate();
  const ordinal = (day: number) => {
    const suffix =
      day % 100 >= 11 && day % 100 <= 13
        ? "th"
        : day % 10 === 1
          ? "st"
          : day % 10 === 2
            ? "nd"
            : day % 10 === 3
              ? "rd"
              : "th";
    return `${day}${suffix}`;
  };
  return `${ordinal(1)}-${ordinal(lastDay)} ${monthName}`;
}

function excelDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function setBorder(cell: ExcelCell): void {
  cell.border = {
    top: { style: "thin", color: { argb: "FF000000" } },
    left: { style: "thin", color: { argb: "FF000000" } },
    bottom: { style: "thin", color: { argb: "FF000000" } },
    right: { style: "thin", color: { argb: "FF000000" } },
  };
}

function setTableBorders(
  worksheet: Worksheet,
  topRow: number,
  bottomRow: number,
  leftColumn: number,
  rightColumn: number,
  outsideStyle: "thin" | "medium" = "medium",
): void {
  const inside = { style: "thin" as const, color: { argb: "FF000000" } };
  const outside = {
    style: outsideStyle,
    color: { argb: "FF000000" },
  };

  for (let row = topRow; row <= bottomRow; row += 1) {
    for (let column = leftColumn; column <= rightColumn; column += 1) {
      worksheet.getCell(row, column).border = {
        top: row === topRow ? outside : inside,
        bottom: row === bottomRow ? outside : inside,
        left: column === leftColumn ? outside : inside,
        right: column === rightColumn ? outside : inside,
      };
    }
  }
}

function addPhaseBlock(
  worksheet: Worksheet,
  phase: BillPhase,
  options: TransactionBillOptions,
  sheetNumber: number,
  firstSerial: number,
): { nextRow: number; quantities: number[]; nextSerial: number } {
  const start = worksheet.rowCount + 1;
  const merge = (range: string) => worksheet.mergeCells(range);
  const set = (row: number, column: number, value: CellValue) => {
    worksheet.getCell(row, column).value = value;
  };

  merge(`A${start}:P${start}`);
  merge(`A${start + 1}:P${start + 1}`);
  set(start, 1, companyName);
  set(start + 1, 1, companyAddress);
  worksheet.getRow(start).height = 25;
  worksheet.getRow(start + 1).height = 18;
  worksheet.getCell(start, 1).font = {
    name: "Times New Roman",
    size: 14,
    bold: true,
  };
  worksheet.getCell(start + 1, 1).font = {
    name: "Times New Roman",
    size: 11,
    bold: true,
  };
  worksheet.getCell(start, 1).alignment = { horizontal: "center" };
  worksheet.getCell(start + 1, 1).alignment = { horizontal: "center" };

  set(start + 3, 1, "TO,");
  set(start + 4, 1, "THE COLLECTOR, RAIGAD");
  const metadata: Array<[number, string, string]> = [
    [start + 3, "EXCEL SHEET NO:-", String(sheetNumber)],
    [start + 4, "LOCATION:-", options.location],
    [start + 5, "MONTH:-", monthLabel(options.month)],
    [start + 6, "VEHICLE NO:-", phase.vehicle.vehicle_number],
    [start + 7, "PHASE:-", phase.phase],
    [start + 8, "DATE:-", dateRangeLabel(options.month)],
    [start + 9, "SCHEME:-", options.scheme],
  ];
  for (const [row, label, value] of metadata) {
    merge(`I${row}:K${row}`);
    merge(`L${row}:M${row}`);
    set(row, 9, label);
    set(row, 12, value);
    worksheet.getRow(row).height = 15;
    worksheet.getCell(row, 9).font = {
      name: "Times New Roman",
      size: 11,
      bold: true,
    };
    worksheet.getCell(row, 9).alignment = {
      horizontal: "right",
      vertical: "middle",
    };
    worksheet.getCell(row, 12).font = {
      name: "Times New Roman",
      size: 11,
    };
    worksheet.getCell(row, 12).alignment = {
      horizontal: "center",
      vertical: "middle",
    };
  }
  for (const rowNumber of [start + 3, start + 4]) {
    worksheet.getCell(rowNumber, 1).font = {
      name: "Times New Roman",
      size: 11,
      bold: true,
    };
  }
  setTableBorders(worksheet, start + 3, start + 9, 9, 13, "thin");

  const groupHeader = start + 10;
  const headerRow = start + 11;
  const headers = [
    "SR.NO",
    "DATE",
    "TRUCK NO",
    "TP.NO",
    "SHOP NAME",
    "ADDRESS",
    "AAY W",
    "AAY R",
    "NFSA W",
    "NFSA R",
    "PHH CMR",
    "AAY CMR",
    "SUGAR",
    "TOTAL",
    "RATE",
    "AMOUNT",
  ];
  for (const [column, label] of [
    [1, "SR.NO"],
    [2, "DATE"],
    [3, "TRUCK NO"],
    [4, "TP.NO"],
    [5, "SHOP NAME"],
    [6, "ADDRESS"],
    [15, "RATE"],
    [16, "AMOUNT"],
  ] as const) {
    merge(
      `${worksheet.getColumn(column).letter}${groupHeader}:${worksheet.getColumn(column).letter}${headerRow}`,
    );
    set(groupHeader, column, label);
  }
  merge(`G${groupHeader}:N${groupHeader}`);
  set(groupHeader, 7, "QTY IN QUINTALS");
  for (let index = 6; index < headers.length; index += 1) {
    if (index >= 14) continue;
    set(headerRow, index + 1, headers[index]!);
  }

  for (const rowNumber of [groupHeader, headerRow]) {
    const row = worksheet.getRow(rowNumber);
    row.height = rowNumber === groupHeader ? 16 : 20;
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.font = { name: "Times New Roman", size: 10, bold: true };
      cell.alignment = {
        horizontal: "center",
        vertical: "middle",
        wrapText: true,
      };
      setBorder(cell);
    });
  }

  const totals = Array<number>(8).fill(0);
  let serial = firstSerial;
  for (const record of phase.records) {
    const rowNumber = worksheet.rowCount + 1;
    const quantities = transactionQuantities(record.transaction);
    quantities.forEach((value, index) => {
      totals[index] = totals[index]! + value;
    });
    const row = worksheet.getRow(rowNumber);
    row.values = [
      serial,
      excelDate(record.transaction.date),
      phase.vehicle.vehicle_number,
      record.transaction.gate_pass_no,
      record.shop.name,
      record.shop.address,
      ...quantities.map(asQuintals),
      null,
      null,
    ];
    row.height = 15;
    row.eachCell({ includeEmpty: true }, (cell, column) => {
      cell.font = { name: "Times New Roman", size: 10 };
      cell.alignment = {
        horizontal: "center",
        vertical: "middle",
        wrapText: column >= 5 && column <= 6,
      };
      setBorder(cell);
      if (column === 2) cell.numFmt = "dd-mm-yyyy";
      if (column >= 7 && column <= 14) cell.numFmt = "0.00";
    });
    serial += 1;
  }

  const totalRowNumber = worksheet.rowCount + 1;
  const totalRow = worksheet.getRow(totalRowNumber);
  totalRow.getCell(1).value = "TOTAL";
  totals.forEach((value, index) => {
    totalRow.getCell(index + 7).value = asQuintals(value);
    totalRow.getCell(index + 7).numFmt = "0.00";
  });
  totalRow.height = 16;
  totalRow.eachCell({ includeEmpty: true }, (cell) => {
    cell.font = { name: "Times New Roman", size: 10, bold: true };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    setBorder(cell);
  });
  setTableBorders(worksheet, groupHeader, totalRowNumber, 1, 16);

  const footerStart = totalRowNumber + 3;
  merge(`I${footerStart}:P${footerStart}`);
  set(footerStart, 9, companyName);
  worksheet.getCell(footerStart, 9).font = {
    name: "Times New Roman",
    size: 11,
    bold: true,
  };
  worksheet.getCell(footerStart, 9).alignment = { horizontal: "center" };
  merge(`A${footerStart + 2}:G${footerStart + 2}`);
  merge(`A${footerStart + 3}:G${footerStart + 3}`);
  set(footerStart + 2, 1, "CERTIFIED THE ITEMS OF THE WORK CLAIMED");
  set(footerStart + 3, 1, "IN THE BILL ARE NOT BEEN BILLED BEFORE");
  worksheet.getCell(footerStart + 2, 1).font = {
    name: "Times New Roman",
    size: 11,
    bold: true,
  };
  worksheet.getCell(footerStart + 3, 1).font = {
    name: "Times New Roman",
    size: 11,
    bold: true,
  };
  merge(`I${footerStart + 3}:P${footerStart + 3}`);
  set(footerStart + 3, 9, "AUTHORISED SIGNATORY");
  worksheet.getCell(footerStart + 3, 9).font = {
    name: "Times New Roman",
    size: 11,
    bold: true,
  };
  worksheet.getCell(footerStart + 3, 9).alignment = { horizontal: "center" };
  worksheet.getRow(footerStart + 5).addPageBreak();

  return {
    nextRow: footerStart + 6,
    quantities: totals,
    nextSerial: serial,
  };
}

export async function downloadMonthlyTransactionBill(
  records: TransactionBillRecord[],
  options: TransactionBillOptions,
): Promise<number> {
  if (!records.length) {
    throw new Error("There are no transactions in the selected month.");
  }

  const ExcelJS = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  workbook.creator = companyName;
  workbook.created = new Date();
  workbook.calcProperties.fullCalcOnLoad = true;

  const worksheet = workbook.addWorksheet(
    `${options.location.trim() || "Monthly"} NFSA`.slice(0, 31),
  );
  worksheet.columns = [
    { width: 6 },
    { width: 16 },
    { width: 18 },
    { width: 9 },
    { width: 28 },
    { width: 18 },
    { width: 13 },
    { width: 10 },
    { width: 11 },
    { width: 10 },
    { width: 14 },
    { width: 12 },
    { width: 10 },
    { width: 13 },
    { width: 8 },
    { width: 15 },
  ];
  worksheet.pageSetup = {
    paperSize: 9,
    orientation: "landscape",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: {
      left: 0.25,
      right: 0.25,
      top: 0.35,
      bottom: 0.35,
      header: 0.15,
      footer: 0.15,
    },
  };
  worksheet.properties.defaultRowHeight = 16;
  worksheet.views = [{ state: "normal", showGridLines: true }];

  const phases = splitIntoPhases(records, options.phase.trim() || "I");
  const overallTotals = Array<number>(8).fill(0);
  let serial = 1;
  for (const [index, phase] of phases.entries()) {
    const result = addPhaseBlock(worksheet, phase, options, index + 1, serial);
    result.quantities.forEach((quantity, column) => {
      overallTotals[column] = overallTotals[column]! + quantity;
    });
    serial = result.nextSerial;
    for (let row = worksheet.rowCount + 1; row < result.nextRow; row += 1) {
      worksheet.getRow(row);
    }
  }

  const summaryStart = worksheet.rowCount + 2;
  worksheet.getCell(summaryStart, 5).value = "TOTAL WEIGHT";
  worksheet.getCell(summaryStart + 1, 5).value = "R VALUE";
  worksheet.getCell(summaryStart + 2, 5).value = "DIFFERENCE";
  for (let index = 0; index < 8; index += 1) {
    const column = index + 7;
    const totalCell = worksheet.getCell(summaryStart, column);
    totalCell.value = asQuintals(overallTotals[index]!);
    totalCell.numFmt = "0.00";
    totalCell.font = { name: "Times New Roman", size: 10, bold: true };

    if (index < billRValueFields.length) {
      const field = billRValueFields[index]!;
      const actual = actualRValue(field.key, options.rValues);
      const rCell = worksheet.getCell(summaryStart + 1, column);
      rCell.value = actual === null ? null : asQuintals(actual);
      rCell.numFmt = "0.00";
      rCell.font = { name: "Times New Roman", size: 10, bold: true };

      const difference = worksheet.getCell(summaryStart + 2, column);
      difference.value = {
        formula: `IF(${rCell.address}="","",${totalCell.address}-${rCell.address})`,
        result: actual === null ? "" : asQuintals(overallTotals[index]! - actual),
      };
      difference.numFmt = "0.00";
      difference.font = { name: "Times New Roman", size: 10, bold: true };
    } else {
      const allActualValuesProvided = billRValueFields.every(
        (field) => actualRValue(field.key, options.rValues) !== null,
      );
      const rValueCell = worksheet.getCell(summaryStart + 1, column);
      rValueCell.value = {
        formula: `IF(COUNT(G${summaryStart + 1}:M${summaryStart + 1})=7,SUM(G${summaryStart + 1}:M${summaryStart + 1}),"")`,
        result: allActualValuesProvided
          ? asQuintals(
              billRValueFields.reduce(
                (sum, field) => sum + actualRValue(field.key, options.rValues)!,
                0,
              ),
            )
          : "",
      };
      rValueCell.numFmt = "0.00";
      rValueCell.font = { name: "Times New Roman", size: 10, bold: true };
      worksheet.getCell(summaryStart + 2, column).value = {
        formula: `IF(${rValueCell.address}="","",${totalCell.address}-${rValueCell.address})`,
        result: allActualValuesProvided
          ? asQuintals(
              overallTotals[index]! -
                billRValueFields.reduce(
                  (sum, field) => sum + actualRValue(field.key, options.rValues)!,
                  0,
                ),
            )
          : "",
      };
      worksheet.getCell(summaryStart + 2, column).numFmt = "0.00";
      worksheet.getCell(summaryStart + 2, column).font = {
        name: "Times New Roman",
        size: 10,
        bold: true,
      };
    }
  }
  for (let row = summaryStart; row <= summaryStart + 2; row += 1) {
    worksheet.getRow(row).eachCell({ includeEmpty: true }, (cell) => {
      cell.font = { name: "Times New Roman", size: 10, bold: true };
      setBorder(cell);
    });
  }
  setTableBorders(worksheet, summaryStart, summaryStart + 2, 5, 14);

  const safeLocation = options.location.trim().replace(/[^a-z0-9-]+/gi, "-");
  const safeMonth = options.month.replace(/[^0-9-]/g, "");
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${safeLocation || "monthly"}-transport-bill-${safeMonth}.xlsx`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return phases.length;
}
