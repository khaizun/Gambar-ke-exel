export interface Invoice {
  id: string;
  groupId: string;
  pharmacyName: string;
  invoiceDate: string; // DD/MM/YYYY
  invoiceNumber: string; // Full e.g. SBS-2605-002504
  invoiceNumberShort: string; // e.g. 002504
  amount: number;
  location?: string;
  createdAt: string;
  userId: string;
}

export interface RecapGroup {
  id: string;
  name: string;
  totalAmount: number;
  userId: string;
  createdAt: string;
  updatedAt: string;
}

export interface UploadedFile {
  id: string;
  name: string;
  base64Data: string;
  status: "pending" | "processing" | "success" | "error";
  errorMsg?: string;
  extractedRecords?: Omit<Invoice, "id" | "groupId" | "createdAt" | "userId">[];
}
