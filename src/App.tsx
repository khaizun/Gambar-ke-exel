import { useState, useEffect } from "react";
import Header from "./components/Header";
import UploadPanel from "./components/UploadPanel";
import InvoiceTable from "./components/InvoiceTable";
import GroupPreview from "./components/GroupPreview";
import SavedRecaps from "./components/SavedRecaps";
import { Invoice, RecapGroup } from "./types";
import { generateExcelFile, formatIDR } from "./utils/excelGenerator";
import { saveRecapGroup, isRealFirebase } from "./lib/db";
import { Cloud, FileSpreadsheet, RefreshCw, Sparkles, CheckCircle2, Info } from "lucide-react";

export default function App() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [recapName, setRecapName] = useState("Rekap Tagihan Apotek - Juni 2026");
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(false);
  const [notification, setNotification] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Load state fallback from localStorage on boot
  useEffect(() => {
    const cachedInvoices = localStorage.getItem("current_working_invoices");
    if (cachedInvoices) {
      try {
        setInvoices(JSON.parse(cachedInvoices));
      } catch (err) {
        console.error(err);
      }
    }
    const cachedName = localStorage.getItem("current_recap_name");
    if (cachedName) {
      setRecapName(cachedName);
    }
  }, []);

  // Save current progress to client cache to prevent loss during brief refreshes
  const saveToLocalCache = (updatedInvoices: Invoice[]) => {
    localStorage.setItem("current_working_invoices", JSON.stringify(updatedInvoices));
    if (updatedInvoices.length > 0) {
      localStorage.setItem("last_processed_backup", JSON.stringify(updatedInvoices));
    }
    setInvoices(updatedInvoices);
  };

  const showNotification = (type: "success" | "error", text: string) => {
    setNotification({ type, text });
    setTimeout(() => {
      setNotification(null);
    }, 4500);
  };

  // Extract result callback from Gemini
  const handleDataExtracted = (extractedItems: any[]) => {
    const formatted: Invoice[] = extractedItems.map((item, idx) => ({
      id: `extracted-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
      groupId: "", // set when saving
      pharmacyName: item.pharmacyName || "Apotek Baru",
      invoiceDate: item.invoiceDate || new Date().toLocaleDateString("id-ID"),
      invoiceNumber: item.invoiceNumber || "F-MOCK-NO",
      invoiceNumberShort: item.invoiceNumberShort || "",
      amount: item.amount || 0,
      location: item.location || "JAWA TENGAH",
      createdAt: new Date().toISOString(),
      userId: "" // saved during persist
    }));

    // Merge safely with functional updater to avoid race conditions in multi-upload mode
    setInvoices(prev => {
      const merged = [...prev, ...formatted];
      localStorage.setItem("current_working_invoices", JSON.stringify(merged));
      localStorage.setItem("last_processed_backup", JSON.stringify(merged));
      return merged;
    });
    showNotification("success", `Berhasil membaca ${extractedItems.length} tagihan apotek via Gemini AI! Cadangan data terakhir disimpan.`);
  };

  // Edit inline callback
  const handleUpdateInvoice = (id: string, field: keyof Invoice, value: any) => {
    const updated = invoices.map(inv => {
      if (inv.id === id) {
        return { ...inv, [field]: value };
      }
      return inv;
    });
    saveToLocalCache(updated);
  };

  // Add new manually row
  const handleAddInvoice = () => {
    const newInvoice: Invoice = {
      id: `manual-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      groupId: "",
      pharmacyName: invoices[invoices.length - 1]?.pharmacyName || "FARZA FARMA",
      invoiceDate: invoices[invoices.length - 1]?.invoiceDate || new Date().toLocaleDateString("id-ID"),
      invoiceNumber: "",
      invoiceNumberShort: "",
      amount: 0,
      location: "BLORA",
      createdAt: new Date().toISOString(),
      userId: ""
    };
    const updated = [...invoices, newInvoice];
    saveToLocalCache(updated);
  };

  // Delete single row
  const handleDeleteInvoice = (id: string) => {
    const updated = invoices.filter(inv => inv.id !== id);
    saveToLocalCache(updated);
  };

  // Clear all in current layout
  const handleClearAll = () => {
    // Keep a standalone backup before clearing
    if (invoices.length > 0) {
      localStorage.setItem("last_processed_backup", JSON.stringify(invoices));
    }
    saveToLocalCache([]);
    localStorage.removeItem("current_working_invoices");
    showNotification("success", "Pratinjau lembar kerja aktif telah dikosongkan. Anda dapat memulihkan cadangan data terakhir.");
  };

  // Backup restore callback
  const handleRestoreBackup = () => {
    const cached = localStorage.getItem("last_processed_backup");
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (parsed && Array.isArray(parsed) && parsed.length > 0) {
          saveToLocalCache(parsed);
          showNotification("success", `Berhasil memulihkan ${parsed.length} baris faktur dari riwayat proses terakhir!`);
        } else {
          showNotification("error", "Tidak ada cadangan data pemrosesan terakhir.");
        }
      } catch (err) {
        showNotification("error", "Format data cadangan pemrosesan terakhir tidak valid.");
      }
    } else {
      showNotification("error", "Tidak ada data cadangan pemrosesan terakhir.");
    }
  };

  // Trigger Save to Cloud Storage adaptor
  const handleSaveToCloud = async () => {
    if (invoices.length === 0) {
      showNotification("error", "Tambahkan atau upload beberapa invoice terlebih dahulu sebelum menyimpannya ke cloud.");
      return;
    }

    setIsSaving(true);
    try {
      const generatedGroup: RecapGroup = {
        id: `recap-grp-${Date.now()}`,
        name: recapName,
        totalAmount: invoices.reduce((sum, item) => sum + item.amount, 0),
        userId: "", // injected by db service
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      await saveRecapGroup(generatedGroup, invoices);
      setRefreshTrigger(prev => !prev);
      showNotification("success", "Rekapitulasi berhasil disimpan otomatis ke penyimpanan cloud database!");
    } catch (err: any) {
      console.error(err);
      showNotification("error", "Gagal menyimpan rekap ke cloud storage.");
    } finally {
      setIsSaving(false);
    }
  };

  // Load a historic save back into primary worksheet
  const handleLoadGroup = (loadedInvoices: Invoice[]) => {
    saveToLocalCache(loadedInvoices);
    showNotification("success", `Berhasil memuat ${loadedInvoices.length} baris faktur dari riwayat penyimpanan cloud.`);
  };

  // Trigger Excel Exporter
  const handleExportExcel = () => {
    if (invoices.length === 0) {
      showNotification("error", "Keranjang rekap kosong. Unggah foto atau muat rekap terlebih dahulu.");
      return;
    }
    
    try {
      const sanitizedFilename = recapName.replace(/[^a-z0-9]/gi, "_").toLowerCase();
      generateExcelFile(invoices, `${sanitizedFilename || "rekap_tagihan"}.xlsx`);
      showNotification("success", "File Excel (.xlsx) berhasil digenerate dan diunduh secara otomatis!");
    } catch (err) {
      console.error(err);
      showNotification("error", "Gagal mengexport file Excel.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      
      {/* App Header with sync state */}
      <Header onLoadLocalData={() => setRefreshTrigger(prev => !prev)} />

      {/* Main Workspace Frame */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        
        {/* Floating Notifications */}
        {notification && (
          <div className="fixed top-18 right-8 z-50 animate-bounce">
            <div className={`p-4 rounded-xl shadow-lg border text-xs font-semibold flex items-center space-x-2 ${
              notification.type === "success" 
                ? "bg-teal-50 border-teal-200 text-teal-800" 
                : "bg-rose-50 border-rose-200 text-rose-800"
            }`}>
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-teal-600" />
              <span>{notification.text}</span>
            </div>
          </div>
        )}

        {/* Top Control Panel: Subject Title selection & Actions */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
          
          {/* Recap Group Metadata naming */}
          <div className="w-full md:w-auto">
            <label htmlFor="recap-subject" className="block text-[10px] uppercase font-mono tracking-wider font-semibold text-slate-400 mb-1">
              Subjek / Nama Berkas Rekap
            </label>
            <input
              id="recap-subject"
              type="text"
              value={recapName}
              onChange={(e) => {
                setRecapName(e.target.value);
                localStorage.setItem("current_recap_name", e.target.value);
              }}
              className="w-full md:w-96 text-sm font-semibold text-slate-800 border-b border-dashed border-slate-300 focus:border-teal-500 focus:outline-none focus:ring-0 py-0.5 rounded cursor-pointer transition-colors"
              placeholder="Masukkan nama rekap (misal: Rekap Tagihan Apotek - Juni 2026)"
            />
          </div>

          {/* Quick core actions: Export & Save Cloud */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 w-full md:w-auto mt-2 md:mt-0 justify-end">
            <button
              type="button"
              id="btn-cloud-save"
              disabled={isSaving || invoices.length === 0}
              onClick={handleSaveToCloud}
              className={`w-full sm:w-auto inline-flex items-center justify-center px-4 py-2 text-xs font-semibold tracking-wide border rounded-lg transition-all cursor-pointer select-none border-teal-600 bg-teal-600 text-white ${
                invoices.length === 0 ? "opacity-50 cursor-not-allowed" : "hover:bg-teal-700 active:bg-teal-850"
              }`}
            >
              {isSaving ? (
                <>
                  <RefreshCw className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  <span>Menyimpan ke Cloud...</span>
                </>
              ) : (
                <>
                  <Cloud className="mr-1.5 h-3.5 w-3.5" />
                  <span>Simpan Otomatis Cloud</span>
                </>
              )}
            </button>

            <button
              type="button"
              id="btn-export-excel"
              disabled={invoices.length === 0}
              onClick={handleExportExcel}
              className={`w-full sm:w-auto inline-flex items-center justify-center px-4 py-2 text-xs font-semibold tracking-wide border rounded-lg transition-all cursor-pointer border-slate-200 bg-white text-slate-700 select-none ${
                invoices.length === 0 
                  ? "opacity-50 cursor-not-allowed" 
                  : "hover:bg-slate-50 hover:text-teal-600 hover:border-teal-100"
              }`}
            >
              <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
              <span>Unduh File Excel (.xlsx)</span>
            </button>
          </div>
        </div>

        {/* Dashboard Grid split layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* First column spans: Upload controller, manual insertion, and itemized workspace */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Upload Area */}
            <UploadPanel 
              onDataExtracted={handleDataExtracted} 
              isLoading={isLoading}
              setIsLoading={setIsLoading}
            />

            {/* Editable worksheet table */}
            <InvoiceTable 
              invoices={invoices}
              onUpdateInvoice={handleUpdateInvoice}
              onAddInvoice={handleAddInvoice}
              onDeleteInvoice={handleDeleteInvoice}
              onClearAll={handleClearAll}
              onRestoreBackup={handleRestoreBackup}
            />
          </div>

          {/* Right column: Dynamic printout excel visualizer mock, and historic saves list */}
          <div className="space-y-6">
            
            {/* Live Visual Excel simulation mock */}
            <GroupPreview invoices={invoices} />

            {/* Cloud historic saves browser */}
            <SavedRecaps 
              onLoadGroup={handleLoadGroup}
              shouldRefreshTrigger={refreshTrigger}
            />
          </div>

        </div>

      </main>

      {/* Humble footer */}
      <footer className="border-t border-slate-200 bg-white py-4 mt-12 text-center text-[10px] text-slate-400 font-mono">
        <div>ApotekRecap Pro • Built with React, Vite & Gemini 3.5 AI Extraction</div>
        <div className="mt-1">© 2026 Apothecary Automation Systems • Mitra Pintar Apoteker Indonesia</div>
      </footer>
    </div>
  );
}
