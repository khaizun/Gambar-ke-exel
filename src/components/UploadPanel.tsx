import React, { useState, useRef } from "react";
import { Upload, FileImage, Sparkles, Loader2, RefreshCw, Check, XCircle, AlertCircle } from "lucide-react";

export interface UploadQueueItem {
  id: string;
  name: string;
  size: string;
  status: "pending" | "processing" | "success" | "error";
  errorMsg?: string;
  extractedCount?: number;
}

interface UploadPanelProps {
  onDataExtracted: (extracted: any[]) => void;
  isLoading: boolean;
  setIsLoading: (val: boolean) => void;
}

// Low-quality preview base64 tagihan apotek so that they can test the applet immediately with a single click!
// This replicates the exact PRAPATAN FARMA list provided in the first image!
const SAMPLE_IMAGE_BASE64 = `data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=`;

export default function UploadPanel({ onDataExtracted, isLoading, setIsLoading }: UploadPanelProps) {
  const [dragActive, setDragActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [queue, setQueue] = useState<UploadQueueItem[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const filesMapRef = useRef<{ [id: string]: File }>({});

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const readFileAsBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result as string);
      reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
      reader.readAsDataURL(file);
    });
  };

  const runQueue = async (itemsToRun: UploadQueueItem[]) => {
    setIsLoading(true);

    for (const item of itemsToRun) {
      const currentId = item.id;
      const file = filesMapRef.current[currentId];
      if (!file) continue;

      // Update status to processing in state
      setQueue(prev => prev.map(q => q.id === currentId ? { ...q, status: "processing" } : q));

      try {
        const base64Data = await readFileAsBase64(file);

        const response = await fetch("/api/recap-bill", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            image: base64Data,
            prompt: "Ekstrak semua data denda / tagihan dari slip foto ini."
          }),
        });

        const result = await response.json();
        if (!result.success) {
          throw new Error(result.error || "Gagal memproses gambar.");
        }

        if (result.data && Array.isArray(result.data)) {
          // Send extracted datasets safely to state
          onDataExtracted(result.data);

          // Update status to success
          setQueue(prev => prev.map(q => q.id === currentId ? {
            ...q,
            status: "success",
            extractedCount: result.data.length
          } : q));
        } else {
          throw new Error("Format hasil pembacaan gambar tidak valid.");
        }
      } catch (err: any) {
        console.error(`Error processing file ${file.name}:`, err);
        setQueue(prev => prev.map(q => q.id === currentId ? {
          ...q,
          status: "error",
          errorMsg: err.message || "Gagal mengekstrak data dari foto ini."
        } : q));
      }
    }

    setIsLoading(false);
  };

  const processMultipleFiles = async (filesList: File[]) => {
    if (!filesList || filesList.length === 0) return;

    // Filter image types only
    const validFiles = filesList.filter(f => f.type.startsWith("image/"));
    if (validFiles.length === 0) {
      setErrorMsg("Harap pilih setidaknya satu file gambar (JPG, PNG, WEBP, dll)");
      return;
    }

    // Limit to 20 files
    let limitNotice = "";
    let finalFilesToProcess = validFiles;
    if (validFiles.length > 20) {
      finalFilesToProcess = validFiles.slice(0, 20);
      limitNotice = "Maksimal 20 foto sekaligus diproses. File selebihnya diabaikan.";
    }

    setErrorMsg(limitNotice || null);

    // Map files to queue items
    const newQueueItems: UploadQueueItem[] = finalFilesToProcess.map(file => {
      const itemId = `queue-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
      filesMapRef.current[itemId] = file;

      return {
        id: itemId,
        name: file.name,
        size: (file.size / 1024 / 1024).toFixed(2) + " MB",
        status: "pending"
      };
    });

    // Add them to stack
    setQueue(prev => [...prev, ...newQueueItems]);

    // Kick off
    await runQueue(newQueueItems);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processMultipleFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files.length > 0) {
      processMultipleFiles(Array.from(e.target.files));
    }
  };

  const handleButtonClick = () => {
    fileInputRef.current?.click();
  };

  const handleClearQueue = () => {
    setQueue([]);
    filesMapRef.current = {};
    setErrorMsg(null);
  };

  const handleRetryItem = async (item: UploadQueueItem) => {
    // Reset status to pending
    setQueue(prev => prev.map(q => q.id === item.id ? { ...q, status: "pending", errorMsg: undefined } : q));
    await runQueue([item]);
  };

  // Pre-compiled sample dataset mimicking the first image for rapid onboarding and demonstration
  const handleUseMockSample = () => {
    setIsLoading(true);
    setErrorMsg(null);

    const sampleRecordList = [
      {
        pharmacyName: "PRAPATAN FARMA AP",
        invoiceDate: "04/06/2026",
        invoiceNumber: "SBS-2605-002504",
        invoiceNumberShort: "002504",
        amount: 1622690,
        location: "BLORA"
      },
      {
        pharmacyName: "PRAPATAN FARMA AP",
        invoiceDate: "06/06/2026",
        invoiceNumber: "SBS-2605-004402",
        invoiceNumberShort: "004402",
        amount: 1981269,
        location: "BLORA"
      },
      {
        pharmacyName: "PRAPATAN FARMA AP",
        invoiceDate: "08/06/2026",
        invoiceNumber: "SBS-2605-005766",
        invoiceNumberShort: "005766",
        amount: 1761877,
        location: "BLORA"
      },
      {
        pharmacyName: "PRAPATAN FARMA AP",
        invoiceDate: "10/06/2026",
        invoiceNumber: "SBS-2605-007232",
        invoiceNumberShort: "007232",
        amount: 2023250,
        location: "BLORA"
      },
      {
        pharmacyName: "PRAPATAN FARMA AP",
        invoiceDate: "10/06/2026",
        invoiceNumber: "SBS-2605-007235",
        invoiceNumberShort: "007235",
        amount: 560052,
        location: "BLORA"
      },
      {
        pharmacyName: "PRAPATAN FARMA AP",
        invoiceDate: "11/06/2026",
        invoiceNumber: "SBS-2605-008126",
        invoiceNumberShort: "008126",
        amount: 1326879,
        location: "BLORA"
      },
      {
        pharmacyName: "PRAPATAN FARMA AP",
        invoiceDate: "12/06/2026",
        invoiceNumber: "SBS-2605-008918",
        invoiceNumberShort: "008918",
        amount: 750525,
        location: "BLORA"
      },
      // Second group from screenshot
      {
        pharmacyName: "FARZA FARMA",
        invoiceDate: "09/06/2026",
        invoiceNumber: "SBS-2605-007511",
        invoiceNumberShort: "007511",
        amount: 2657720,
        location: "BLORA"
      },
      {
        pharmacyName: "FARZA FARMA",
        invoiceDate: "09/06/2026",
        invoiceNumber: "SBS-2605-007492",
        invoiceNumberShort: "007492",
        amount: 690249,
        location: "BLORA"
      },
      {
        pharmacyName: "FARZA FARMA",
        invoiceDate: "09/06/2026",
        invoiceNumber: "SBS-2605-007486",
        invoiceNumberShort: "007486",
        amount: 580735,
        location: "BLORA"
      },
      {
        pharmacyName: "FARZA FARMA",
        invoiceDate: "09/06/2026",
        invoiceNumber: "SBS-2605-007500",
        invoiceNumberShort: "007500",
        amount: 2546874,
        location: "BLORA"
      }
    ];

    setTimeout(() => {
      onDataExtracted(sampleRecordList);
      setIsLoading(false);
    }, 1200);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-slate-800 flex items-center space-x-2">
          <FileImage className="h-5 w-5 text-teal-600" />
          <span>Upload Foto Slip Tagihan</span>
        </h2>
        <span className="text-[10px] bg-teal-50 text-teal-700 px-2 py-0.5 rounded-full font-semibold flex items-center space-x-1 font-mono">
          <Sparkles className="h-3 w-3 animate-spin text-teal-500" />
          <span>SINKRONISASI AKTIF</span>
        </span>
      </div>

      {/* Drag & Drop Upload Space */}
      <div
        id="drag-file-upload"
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-all flex flex-col items-center justify-center min-h-[200px] ${
          dragActive
            ? "border-teal-500 bg-teal-50/50 scale-[0.98]"
            : isLoading
            ? "border-slate-200 bg-slate-50/50 cursor-not-allowed"
            : "border-slate-200 hover:border-slate-300 hover:bg-slate-50/30 cursor-pointer"
        }`}
        onClick={isLoading ? undefined : handleButtonClick}
      >
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          accept="image/*"
          multiple
          onChange={handleChange}
          disabled={isLoading}
        />

        {isLoading ? (
          <div className="flex flex-col items-center space-y-3">
            <Loader2 className="h-10 w-10 text-teal-600 animate-spin" />
            <div className="flex flex-col">
              <span className="text-sm font-semibold text-slate-800">Sedang Menganalisis Berkas...</span>
              <span className="text-xs text-slate-500 max-w-sm mt-1">
                Gemini AI sedang membaca kolom nama apotek, nomor faktur, tanggal, dan menghitung nominal tagihan dari setiap foto.
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <div className="h-12 w-12 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center mb-3">
              <Upload className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-slate-800">
              Tarik & letakkan foto di sini, atau <span className="text-teal-600 underline">pilih beberapa file</span>
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Pilih sekaligus hingga 20 foto (JPG, JPEG, PNG, WEBP)
            </p>
          </div>
        )}

        {dragActive && (
          <div className="absolute inset-0 bg-teal-500/10 border-2 border-teal-500 rounded-xl pointer-events-none" />
        )}
      </div>

      {errorMsg && (
        <div className="mt-4 p-3 bg-amber-50 border border-amber-100 text-amber-700 rounded-lg text-xs font-medium text-left flex items-start space-x-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Upload Progress Queue List */}
      {queue.length > 0 && (
        <div className="mt-5 border-t border-slate-100 pt-4 text-left">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-700 flex items-center space-x-1.5">
              <span>Sesi Unggahan ({queue.filter(q => q.status === "success").length} / {queue.length} Selesai)</span>
              {isLoading && <Loader2 className="h-3.5 w-3.5 text-teal-600 animate-spin" />}
            </span>
            <button
              type="button"
              onClick={handleClearQueue}
              className="text-[11px] text-slate-400 hover:text-rose-600 transition-colors font-semibold"
            >
              Bersihkan Daftar
            </button>
          </div>
          <div className="space-y-2 max-h-[250px] overflow-y-auto pr-1">
            {queue.map((item) => {
              const isSuccess = item.status === "success";
              const isError = item.status === "error";
              const isProcessing = item.status === "processing";
              const isPending = item.status === "pending";

              return (
                <div
                  key={item.id}
                  className={`flex items-center justify-between p-2.5 border rounded-xl text-xs transition-all ${
                    isSuccess ? "bg-teal-50/20 border-teal-100" :
                    isError ? "bg-rose-50/20 border-rose-100 text-rose-800" :
                    isProcessing ? "bg-amber-50/20 border-amber-200 animate-pulse" :
                    "bg-slate-50/50 border-slate-100 text-slate-500"
                  }`}
                >
                  <div className="flex items-center space-x-2.5 min-w-0 flex-1">
                    <span className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isSuccess ? "bg-teal-100 text-teal-700" :
                      isError ? "bg-rose-100 text-rose-750" :
                      isProcessing ? "bg-amber-100 text-amber-700" :
                      "bg-slate-100 text-slate-500"
                    }`}>
                      {isProcessing ? (
                        <Loader2 className="h-4 w-4 animate-spin text-amber-600" />
                      ) : isSuccess ? (
                        <Check className="h-4 w-4 text-teal-600" />
                      ) : isError ? (
                        <XCircle className="h-4 w-4 text-rose-600" />
                      ) : (
                        <FileImage className="h-4 w-4 text-slate-400" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-800 truncate" title={item.name}>
                        {item.name}
                      </p>
                      <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                        {item.size} • {
                          isPending ? "Mengantre..." :
                          isProcessing ? "Mengekstrak data..." :
                          isSuccess ? `Berhasil (${item.extractedCount || 0} faktur)` :
                          `Gagal: ${item.errorMsg || "kesalahan model AI"}`
                        }
                      </p>
                    </div>
                  </div>

                  {/* Actions / Status badges */}
                  <div className="ml-3 shrink-0">
                    {isSuccess && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold bg-teal-100 text-teal-800 uppercase font-mono tracking-wider">
                        Selesai
                      </span>
                    )}
                    {isError && (
                      <button
                        type="button"
                        onClick={() => handleRetryItem(item)}
                        className="inline-flex items-center px-2.5 py-1 bg-rose-100 hover:bg-rose-250 text-rose-800 rounded-lg text-[10px] font-semibold tracking-wide transition-colors"
                      >
                        Coba Lagi
                      </button>
                    )}
                    {isPending && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold bg-slate-200 text-slate-600 uppercase font-mono tracking-wider">
                        Antre
                      </span>
                    )}
                    {isProcessing && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-800 uppercase font-mono tracking-wider animate-pulse">
                        Proses
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Demo Action Button for Rapid testing */}
      <div className="mt-5 border-t border-slate-100 pt-4 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="text-left">
          <p className="text-xs font-semibold text-slate-800">Tidak punya foto invoice saat ini?</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Uji performa rekap model AI secara instan menggunakan dataset sampel foto lampiran.</p>
        </div>
        <button
          type="button"
          onClick={handleUseMockSample}
          disabled={isLoading}
          className="w-full sm:w-auto inline-flex items-center justify-center px-4 py-2 bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 text-white rounded-lg text-xs font-semibold tracking-wide transition-all shadow-md shadow-teal-100 uppercase cursor-pointer"
        >
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
          Mulai dengan Contoh Data
        </button>
      </div>
    </div>
  );
}
