import { useState, useId } from "react";
import { Invoice } from "../types";
import { Trash2, Plus, RefreshCw, Layers, Edit3, Settings } from "lucide-react";
import { formatIDR } from "../utils/excelGenerator";

interface InvoiceTableProps {
  invoices: Invoice[];
  onUpdateInvoice: (id: string, field: keyof Invoice, value: any) => void;
  onAddInvoice: () => void;
  onDeleteInvoice: (id: string) => void;
  onClearAll: () => void;
  onRestoreBackup: () => void;
}

export default function InvoiceTable({
  invoices,
  onUpdateInvoice,
  onAddInvoice,
  onDeleteInvoice,
  onClearAll,
  onRestoreBackup
}: InvoiceTableProps) {
  const [activeEditRowId, setActiveEditRowId] = useState<string | null>(null);
  const [isConfirmingClear, setIsConfirmingClear] = useState(false);

  // Read backup size for display
  const lastProcessedJson = localStorage.getItem("last_processed_backup");
  let backupCount = 0;
  if (lastProcessedJson) {
    try {
      const parsed = JSON.parse(lastProcessedJson);
      if (Array.isArray(parsed)) {
        backupCount = parsed.length;
      }
    } catch (e) {}
  }

  const handleClearClick = () => {
    if (!isConfirmingClear) {
      setIsConfirmingClear(true);
      // Auto-revert after 4 seconds
      setTimeout(() => {
        setIsConfirmingClear(false);
      }, 4000);
    } else {
      setIsConfirmingClear(false);
      onClearAll();
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col h-full">
      
      {/* Table Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <h2 className="text-sm font-semibold text-slate-800 flex items-center space-x-2">
            <Layers className="h-5 w-5 text-teal-600" />
            <span>Hasil Ekstraksi & Sunting Faktur</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Berikut adalah data hasil pembacaan AI. Anda dapat mengubah nilai secara langsung di bawah ini.
          </p>
        </div>

         <div className="flex items-center space-x-2 shrink-0 self-end sm:self-auto">
          {backupCount > 0 && (
            <button
              type="button"
              onClick={onRestoreBackup}
              className="inline-flex items-center px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-lg text-xs font-semibold tracking-wide transition-colors cursor-pointer border border-amber-200"
              title="Memuat data dari sesi pemrosesan terakhir"
            >
              <RefreshCw className="mr-1 h-3.5 w-3.5" />
              Muat Terakhir ({backupCount})
            </button>
          )}

          <button
            type="button"
            onClick={onAddInvoice}
            className="inline-flex items-center px-3 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-700 rounded-lg text-xs font-semibold tracking-wide transition-colors cursor-pointer border border-teal-100"
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            Tambah Baris
          </button>
          
          {invoices.length > 0 && (
            <button
              type="button"
              onClick={handleClearClick}
              className={`inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold tracking-wide transition-all cursor-pointer border ${
                isConfirmingClear
                  ? "bg-amber-500 hover:bg-amber-600 text-white border-amber-600 animate-pulse"
                  : "bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200"
              }`}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" />
              {isConfirmingClear ? "Yakin Hapus Semua? Klik Lagi!" : "Reset Semua"}
            </button>
          )}
        </div>
      </div>

      {/* Invoice Rows Container */}
      <div className="flex-1 overflow-x-auto min-h-[300px]">
        {invoices.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center h-[350px] border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
            <Settings className="h-10 w-10 text-slate-400 animate-spin mb-3" />
            <p className="text-sm font-medium text-slate-600">Belum Ada Data</p>
            <p className="text-xs text-slate-400 mt-1 max-w-xs mb-4">
              Silakan upload foto slip tagihan apotek Anda atau aktifkan data contoh di atas untuk mulai melakukan rekap data.
            </p>
            
            {backupCount > 0 && (
              <div className="mt-2 p-4 border border-teal-100 bg-teal-50/40 rounded-xl max-w-sm">
                <p className="text-xs font-semibold text-teal-850">
                  Ditemukan Cadangan Data Terakhir!
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 mb-3">
                  Ada {backupCount} faktur dari sesi pemrosesan terakhir yang tersimpan di sistem lokal.
                </p>
                <button
                  type="button"
                  onClick={onRestoreBackup}
                  className="w-full inline-flex items-center justify-center px-4 py-2 bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 text-white rounded-lg text-xs font-semibold select-none transition-all cursor-pointer shadow-sm"
                >
                  <RefreshCw className="mr-2 h-3.5 w-3.5 animate-spin-slow" />
                  Pulihkan {backupCount} Data Terakhir
                </button>
              </div>
            )}
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 uppercase font-mono tracking-wider font-semibold text-[10px]">
                <th className="px-3 py-2 text-center">No</th>
                <th className="px-3 py-2">Nama Apotek</th>
                <th className="px-3 py-2">Tanggal</th>
                <th className="px-3 py-2">Nomor Invoice</th>
                <th className="px-3 py-2">Nomor Pendek</th>
                <th className="px-3 py-2">Lokasi</th>
                <th className="px-3 py-2 text-right">Nominal (Rp)</th>
                <th className="px-3 py-2 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.map((inv, idx) => {
                const uniqueRowId = `row-${inv.id}`;
                return (
                  <tr
                    key={inv.id}
                    className="hover:bg-slate-50/50 group transition-all"
                  >
                    {/* Index */}
                    <td className="px-3 py-2 text-center text-slate-400 font-mono font-medium">
                      {idx + 1}
                    </td>

                    {/* Pharmacy Name */}
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        aria-label={`Nama Apotek baris ${idx + 1}`}
                        value={inv.pharmacyName}
                        onChange={(e) => onUpdateInvoice(inv.id, "pharmacyName", e.target.value)}
                        className="w-full bg-transparent hover:bg-slate-100 focus:bg-white border-0 hover:border focus:border-teal-500 rounded px-1.5 py-1 text-slate-800 font-medium transition-all"
                      />
                    </td>

                    {/* Date */}
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        aria-label={`Tanggal baris ${idx + 1}`}
                        value={inv.invoiceDate}
                        onChange={(e) => onUpdateInvoice(inv.id, "invoiceDate", e.target.value)}
                        className="w-full bg-transparent hover:bg-slate-100 focus:bg-white border-0 hover:border focus:border-teal-500 rounded px-1.5 py-1 text-slate-600 transition-all font-mono"
                      />
                    </td>

                    {/* Full Invoice Number */}
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        aria-label={`Nomor Faktur baris ${idx + 1}`}
                        value={inv.invoiceNumber}
                        onChange={(e) => {
                          onUpdateInvoice(inv.id, "invoiceNumber", e.target.value);
                          // Auto generate short version dynamically if it was simple
                          if (e.target.value.includes("-")) {
                            const split = e.target.value.split("-");
                            const short = split[split.length - 1];
                            onUpdateInvoice(inv.id, "invoiceNumberShort", short);
                          } else {
                            onUpdateInvoice(inv.id, "invoiceNumberShort", e.target.value);
                          }
                        }}
                        className="w-full bg-transparent hover:bg-slate-100 focus:bg-white border-0 hover:border focus:border-teal-500 rounded px-1.5 py-1 text-slate-600 transition-all font-mono"
                      />
                    </td>

                    {/* Short Invoice Number */}
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        aria-label={`No Faktur Pendek baris ${idx + 1}`}
                        value={inv.invoiceNumberShort}
                        onChange={(e) => onUpdateInvoice(inv.id, "invoiceNumberShort", e.target.value)}
                        className="w-full bg-transparent hover:bg-slate-100 focus:bg-white border-0 hover:border focus:border-teal-500 rounded px-1.5 py-1 text-slate-600 transition-all font-mono font-medium"
                      />
                    </td>

                    {/* Location */}
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        aria-label={`Lokasi baris ${idx + 1}`}
                        value={inv.location || ""}
                        onChange={(e) => onUpdateInvoice(inv.id, "location", e.target.value)}
                        className="w-full bg-transparent hover:bg-slate-100 focus:bg-white border-0 hover:border focus:border-teal-500 rounded px-1.5 py-1 text-slate-600 transition-all"
                      />
                    </td>

                    {/* Amount */}
                    <td className="px-3 py-2 text-right">
                      <input
                        type="number"
                        aria-label={`Nominal baris ${idx + 1}`}
                        value={inv.amount}
                        onChange={(e) => onUpdateInvoice(inv.id, "amount", parseFloat(e.target.value) || 0)}
                        className="w-24 text-right bg-transparent hover:bg-slate-100 focus:bg-white border-0 hover:border focus:border-teal-500 rounded px-1.5 py-1 text-teal-700 font-semibold font-mono transition-all"
                      />
                    </td>

                    {/* Delete Trigger */}
                    <td className="px-3 py-2 text-center">
                      <button
                        type="button"
                        onClick={() => onDeleteInvoice(inv.id)}
                        className="opacity-20 group-hover:opacity-100 text-rose-500 hover:text-rose-700 hover:bg-rose-50 p-1.5 rounded-lg transition-all cursor-pointer"
                        title="Hapus baris"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Numeric Sum Footer */}
      {invoices.length > 0 && (
        <div className="border-t border-slate-100 pt-4 mt-4 flex items-center justify-between text-sm bg-slate-50 -mx-6 -mb-6 p-6 rounded-b-2xl">
          <span className="font-semibold text-slate-700 flex items-center space-x-1.5">
            <span>Total Rekapitulasi Sementara:</span>
            <span className="text-xs bg-teal-100 border border-teal-200 text-teal-800 font-semibold font-mono px-2 py-0.5 rounded-md">
              {invoices.length} Invoice
            </span>
          </span>
          <span className="text-base font-bold text-teal-600 font-mono">
            {formatIDR(invoices.reduce((sum, i) => sum + i.amount, 0))}
          </span>
        </div>
      )}

    </div>
  );
}
