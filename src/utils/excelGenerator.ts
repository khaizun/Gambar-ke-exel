import * as XLSX from "xlsx";
import { Invoice } from "../types";

export const generateExcelFile = (invoices: Invoice[], fileName: string = "Rekap_Tagihan_Apotek.xlsx") => {
  // Group invoices by pharmacyName only
  const grouped: { [key: string]: Invoice[] } = {};
  
  invoices.forEach(inv => {
    const key = inv.pharmacyName.trim();
    if (!grouped[key]) {
      grouped[key] = [];
    }
    grouped[key].push(inv);
  });

  // Construct sheet data following the visual style of the screenshot
  // Row structure:
  // [Index, Pharmacy Name, Date, Invoice No, Currency, Amount]
  const rows: any[][] = [];
  
  // Header row
  rows.push(["No", "Nama Apotek", "Tanggal", "No Faktur", "Mata Uang", "Nominal"]);

  let currentIndex = 1;

  Object.keys(grouped).forEach(key => {
    const groupInvoices = grouped[key];
    if (groupInvoices.length === 0) return;

    // Optional: Sort group elements chronologically
    groupInvoices.sort((a, b) => {
      const parseDate = (dStr: string) => {
        const parts = dStr.split("/");
        if (parts.length === 3) {
          // DD/MM/YYYY
          return new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0])).getTime();
        }
        return new Date(dStr).getTime();
      };
      return parseDate(a.invoiceDate) - parseDate(b.invoiceDate);
    });

    const firstInvoice = groupInvoices[0];
    const totalAmount = groupInvoices.reduce((sum, item) => sum + item.amount, 0);

    // Row 1 of the group: Contains Pharmacy Name & Date on the first line
    rows.push([
      currentIndex++,
      firstInvoice.pharmacyName,
      firstInvoice.invoiceDate,
      firstInvoice.invoiceNumberShort || firstInvoice.invoiceNumber,
      "Rp",
      firstInvoice.amount
    ]);

    // Subsequent invoices in the same group: Pharmacy name is empty
    for (let i = 1; i < groupInvoices.length; i++) {
      const inv = groupInvoices[i];
      rows.push([
        currentIndex++,
        "", // empty apotek name
        inv.invoiceDate, // keep the date visible so invoice information is clear
        inv.invoiceNumberShort || inv.invoiceNumber,
        "Rp",
        inv.amount
      ]);
    }

    // Insert an empty spacer row (Row 14 style in screenshot)
    rows.push(["", "", "", "", "", ""]);

    // Insert Total row (Row 15 style in screenshot)
    rows.push([
      "", // Keep index column blank for sum summary row
      "",
      "",
      "TOTAL " + firstInvoice.pharmacyName,
      "Rp",
      totalAmount
    ]);

    // Insert another double spacer row to separate different groups
    rows.push(["", "", "", "", "", ""]);
  });

  // Create worksheet and workbook
  const worksheet = XLSX.utils.aoa_to_sheet(rows);

  // Set column widths for comfortable viewing
  const colWidths = [
    { wch: 6 },  // Index / "No"
    { wch: 25 }, // "Nama Apotek"
    { wch: 15 }, // "Tanggal"
    { wch: 18 }, // "No Faktur"
    { wch: 10 }, // "Mata Uang" ("Rp")
    { wch: 18 }  // "Nominal"
  ];
  worksheet["!cols"] = colWidths;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Rekap_Tagihan");

  // Trigger browser download
  XLSX.writeFile(workbook, fileName);
};

// Formatter helper for UI display (IDR format, eg Rp 2.657.720)
export const formatIDR = (value: number): string => {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(value);
};
