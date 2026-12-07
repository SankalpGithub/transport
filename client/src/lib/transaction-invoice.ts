import type { Shop, Transaction, Vehicle } from "@/lib/api";
import type { jsPDF as JsPdfDocument } from "jspdf";

const contractorName = "M/s Creative Grains and Transportation Services Pvt. Ltd.";
const contractorAddress =
  "Shop No. 3, Building No. 4, Vahatuk Nagar, Amboli, Andheri (West), Mumbai - 400058.";

function displayDate(value: string): string {
  const parsed = new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(parsed);
}

function quantityToHundredths(value: string | number): number {
  const raw = String(value).trim();
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(raw)) return 0;
  const [whole, kilograms = ""] = raw.split(".");
  return Number(whole) * 100 + Number(kilograms.padEnd(2, "0"));
}

function splitQuantity(value: string | number): [string, string] {
  const hundredths = quantityToHundredths(value);
  return [
    String(Math.floor(hundredths / 100)),
    String(hundredths % 100).padStart(2, "0"),
  ];
}

function formatHundredths(value: number): string {
  return `${Math.floor(value / 100)}.${String(value % 100).padStart(2, "0")}`;
}

export async function downloadTransactionInvoice(
  transaction: Transaction,
  shop: Shop,
  vehicle: Vehicle,
): Promise<void> {
  const safeDate = transaction.date.replace(/[^0-9-]/g, "");
  await downloadTransactionInvoices(
    [{ transaction, shop, vehicle }],
    `transport-pass-${transaction.gate_pass_no}-${safeDate}.pdf`,
  );
}

export interface TransactionInvoiceRecord {
  transaction: Transaction;
  shop: Shop;
  vehicle: Vehicle;
}

export async function downloadTransactionInvoices(
  invoices: TransactionInvoiceRecord[],
  fileName: string,
): Promise<void> {
  if (!invoices.length) {
    throw new Error("At least one transaction is required to create an invoice PDF.");
  }

  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  invoices.forEach(({ transaction, shop, vehicle }, index) => {
    if (index > 0) pdf.addPage();
    renderTransactionInvoicePage(pdf, transaction, shop, vehicle);
  });
  pdf.save(fileName);
}

function renderTransactionInvoicePage(
  pdf: JsPdfDocument,
  transaction: Transaction,
  shop: Shop,
  vehicle: Vehicle,
): void {
  const pageWidth = pdf.internal.pageSize.getWidth();
  const left = 10;
  const right = pageWidth - left;
  const contentWidth = right - left;

  const write = (
    value: string | number,
    x: number,
    y: number,
    size = 6.4,
    bold = false,
  ) => {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    pdf.setTextColor(35, 44, 39);
    pdf.text(String(value), x, y);
  };

  const centered = (value: string, y: number, size: number, bold = false) => {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    pdf.setTextColor(35, 44, 39);
    pdf.text(value, pageWidth / 2, y, { align: "center" });
  };

  const rule = (y: number) => {
    pdf.setDrawColor(157, 168, 160);
    pdf.setLineWidth(0.18);
    pdf.line(left, y, right, y);
  };

  const field = (
    label: string,
    value: string | number | null | undefined,
    x: number,
    y: number,
    valueWidth: number,
  ) => {
    write(label, x, y, 6.2, true);
    pdf.setFont("helvetica", "normal");
    let fontSize = 6.2;
    const valueX = x + pdf.getTextWidth(label) + 1.5;
    const shown = value === null || value === undefined || value === ""
      ? "________________"
      : String(value);
    pdf.setFontSize(fontSize);
    while (pdf.getTextWidth(shown) > valueWidth && fontSize > 4.2) {
      fontSize -= 0.2;
      pdf.setFontSize(fontSize);
    }
    write(shown, valueX, y, fontSize);
  };

  pdf.setFillColor(33, 79, 64);
  pdf.rect(0, 0, pageWidth, 2.5, "F");
  centered("GOVERNMENT OF MAHARASHTRA", 9, 8.3, true);
  centered("Public Distribution System - Reformed Grain Distribution Scheme", 13, 6.5);
  centered("SECOND-STAGE TRANSPORT PASS", 19, 9.2, true);
  centered("Office of the District Collector (Supply Department), Raigad", 24, 6.2);
  rule(28);

  field("Date", displayDate(transaction.date), left, 34, 45);
  field("Gate Pass No.", transaction.gate_pass_no, 108, 34, 40);
  field("Transport Pass No.", null, left, 40, 45);
  field("Date", displayDate(transaction.date), 108, 40, 40);

  pdf.setFillColor(247, 249, 247);
  pdf.roundedRect(left, 44, contentWidth, 19, 1.5, 1.5, "F");
  write("TRANSPORT CONTRACTOR DETAILS", 13, 49, 6, true);
  write(`Name: ${contractorName}`, 13, 54, 6.2);
  const addressLines = pdf.splitTextToSize(
    `Address: ${contractorAddress}`,
    contentWidth - 8,
  );
  write(addressLines[0] ?? "", 13, 59, 5.9);

  field("Government Grain Warehouse Name", null, left, 69, 64);
  field("Shop No.", shop.shop_number, left, 76, 35);
  field("Fair Price Shop Name", shop.name, 83, 76, 90);
  field("Address of Fair Price Shop", shop.address, left, 83, contentWidth - 62);

  write("(I) DETAILS OF GRAIN ISSUED", left, 91, 7, true);

  const rows: Array<[string, string, string]> = transaction.commodities.length
    ? transaction.commodities.map((commodity) => [
        commodity.name,
        String(commodity.permit_no),
        String(commodity.quantity),
      ])
    : [
        ["AAY - Wheat", String(transaction.aay_wheat_permit_no), String(transaction.aay_wheat)],
        ["AAY - Rice", String(transaction.aay_rice_permit_no), String(transaction.aay_rice)],
        ["PHH / NFSA - Wheat", String(transaction.phh_wheat_permit_no), String(transaction.phh_wheat)],
        ["PHH / NFSA - Rice", String(transaction.phh_rice_permit_no), String(transaction.phh_rice)],
        ["Sugar", String(transaction.sugar_permit_no), String(transaction.sugar)],
      ];
  while (rows.length < 14) rows.push(["", "", ""]);
  const tableTop = 94;
  const headerHeight = 9;
  const rowHeight = 4.55;
  const columns = [
    left,
    left + 9,
    left + 83,
    left + 116,
    left + 145,
    left + 173,
    right,
  ];

  pdf.setFillColor(233, 239, 234);
  pdf.rect(left, tableTop, contentWidth, headerHeight, "F");
  pdf.setDrawColor(173, 183, 176);
  pdf.setLineWidth(0.16);
  pdf.rect(left, tableTop, contentWidth, headerHeight + rows.length * rowHeight);
  for (const x of columns.slice(1, -1)) {
    pdf.line(
      x,
      tableTop,
      x,
      tableTop + headerHeight + rows.length * rowHeight,
    );
  }
  write("Sr.", left + 2, tableTop + 5.5, 5.5, true);
  write("Scheme and Type of Grain", columns[1] + 2, tableTop + 5.5, 5.4, true);
  write("Permit No.", columns[2] + 2, tableTop + 5.5, 5.3, true);
  write("Quantity", columns[3] + 2, tableTop + 4, 5, true);
  write("(50 kg bags)", columns[3] + 2, tableTop + 7, 4.4, true);
  write("Weight", columns[4] + 2, tableTop + 4, 5, true);
  write("(Quintals)", columns[4] + 2, tableTop + 7, 4.4, true);
  write("Weight", columns[5] + 2, tableTop + 4, 5, true);
  write("(kg)", columns[5] + 2, tableTop + 7, 4.4, true);

  rows.forEach(([scheme, permit, quantity], index) => {
    const rowTop = tableTop + headerHeight + index * rowHeight;
    const baseline = rowTop + 3.1;
    pdf.line(left, rowTop + rowHeight, right, rowTop + rowHeight);
    write(index + 1, left + 4, baseline, 5.6);
    write(scheme, columns[1] + 2, baseline, 5.6);
    write(permit, columns[2] + 2, baseline, 5.6);
    if (quantity !== "") {
      const [quintals, kilograms] = splitQuantity(quantity);
      write(quintals, columns[4] + 2, baseline, 5.6);
      write(kilograms, columns[5] + 2, baseline, 5.6);
    }
  });

  const tableBottom = tableTop + headerHeight + rows.length * rowHeight;
  const sectionTwo = tableBottom + 6;
  write("(II) WAREHOUSE DISPATCH / TRANSPORT ACKNOWLEDGEMENT", left, sectionTwo, 6.6, true);
  const totalHundredths = transaction.commodities.length
    ? transaction.commodities.reduce(
        (sum, commodity) => sum + quantityToHundredths(commodity.quantity),
        0,
      )
    : [
        transaction.aay_wheat,
        transaction.aay_rice,
        transaction.phh_wheat,
        transaction.phh_rice,
        transaction.sugar,
      ].reduce<number>(
        (sum, quantity) => sum + quantityToHundredths(quantity),
        0,
      );
  field(
    "Total weight as per above details",
    `${formatHundredths(totalHundredths)} quintals`,
    left,
    sectionTwo + 6,
    70,
  );
  field("Total quantity", null, 126, sectionTwo + 6, 43);
  const vehicleRegistration = String(vehicle.vehicle_number);
  const vehicleText =
    `The transport contractor's vehicle (${vehicle.vehicle_make}) bearing Registration No. ` +
    `${vehicleRegistration} has been provided for transporting the above grain to the Fair Price Shop.`;
  const vehicleLines = pdf.splitTextToSize(vehicleText, contentWidth);
  write(vehicleLines[0] ?? "", left, sectionTwo + 12, 5.8);
  write(vehicleLines[1] ?? "", left, sectionTwo + 16, 5.8);
  field("Date", displayDate(transaction.date), left, sectionTwo + 22, 38);
  field("Time", null, 108, sectionTwo + 22, 35);
  field("Driver's Signature", vehicle.driver_sign, left, sectionTwo + 29, 65);
  field("Vehicle Driver's Name", vehicle.driver_name, left, sectionTwo + 36, 65);
  write("Signature and Stamp of Government Grain Warehouse Keeper", 119, sectionTwo + 36, 5.2);
  pdf.line(119, sectionTwo + 38, right, sectionTwo + 38);

  const sectionThree = sectionTwo + 44;
  write("(III) FAIR PRICE SHOP RECEIPT ACKNOWLEDGEMENT", left, sectionThree, 6.6, true);
  field("Total weight received", null, left, sectionThree + 6, 50);
  field("Total quantity received", null, 112, sectionThree + 6, 52);
  const receiptLines = pdf.splitTextToSize(
    `I, the Fair Price Shopkeeper, acknowledge receipt of the ration grain specified above from the transport contractor's vehicle bearing Registration No. ${vehicleRegistration}.`,
    contentWidth,
  );
  write(receiptLines[0] ?? "", left, sectionThree + 12, 5.8);
  write(receiptLines[1] ?? "", left, sectionThree + 16, 5.8);
  field("Date", displayDate(transaction.date), left, sectionThree + 23, 38);
  field("Time", null, 108, sectionThree + 23, 35);
  write("Signature and Stamp of the Fair Price Shopkeeper", 112, sectionThree + 34, 5.3);
  pdf.line(112, sectionThree + 36, right, sectionThree + 36);

  const footerY = 286;
  rule(footerY - 5);
  centered(
    "English translation of the supplied Marathi form. Verify contractor details before official use.",
    footerY,
    5.1,
  );
  centered(
    `Transport Pass | Gate Pass No. ${transaction.gate_pass_no} | Transaction #${transaction.id}`,
    footerY + 4,
    5.1,
  );

}
