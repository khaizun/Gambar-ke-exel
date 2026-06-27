import { Invoice } from "../types";
import { Table, Eye, FileSpreadsheet } from "lucide-react";
import { formatIDR } from "../utils/excelGenerator";

interface GroupPreviewProps {
  invoices: Invoice[];
}

export default function GroupPreview({ invoices }: GroupPreviewProps) {
  // Group invoices by pharmacyName only
  const grouped: { [key: string]: Invoice[] } = {};
  invoices.forEach(inv => {
    const key = inv.pharmacyName.trim();
    if (!grouped[key]) {
      grouped[key] = [];
    }
    grouped[key].push(inv);
  });

  // Sort elements in each group chronologically
  Object.keys(grouped).forEach(key => {
    grouped[key].sort((a, b) => {
      const parseDate = (dStr: string) => {
        const parts = dStr.split("/");
        if (parts.length === 3) {
          return new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0])).getTime();
        }
        return new Date(dStr).getTime();
      };
      return parseDate(a.invoiceDate) - parseDate(b.invoiceDate);
    });
  });

  const groupKeys = Object.keys(grouped);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-slate-800 flex items-center space-x-2">
          <Eye className="h-5 w-5 text-teal-600" />
          <span>Pratinjau Format Excel (.xlsx)</span>
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Berikut adalah simulasi visual kelompok baris Excel yang akan di-export.
        </p>
      </div>

      {invoices.length === 0 ? (
        <div className="flex flex-col items-center justify-center border border-dashed border-slate-200 rounded-xl p-8 bg-slate-50 text-slate-400 h-[220px]">
          <Table className="h-8 w-8 text-slate-300 mb-2 animate-bounce" />
          <p className="text-xs">Unggah data untuk melihat model simulasi grouping.</p>
        </div>
      ) : (
        <div className="border border-slate-200 rounded-xl overflow-hidden shadow-xs font-mono text-[11px] bg-slate-100 max-h-[500px] overflow-y-auto">
          
          {/* Mock Excel Sheet headers */}
          <div className="flex bg-slate-200 border-b border-slate-300 font-sans font-bold text-[10px] text-slate-500 text-center select-none divide-x divide-slate-300">
            <div className="w-12 py-1">Row</div>
            <div className="flex-1 py-1 text-left px-3">B (Nama Apotek)</div>
            <div className="w-24 py-1">C (Tanggal)</div>
            <div className="w-20 py-1">D (No Faktur)</div>
            <div className="w-12 py-1">E</div>
            <div className="w-28 py-1 text-right px-3">F (Nominal)</div>
          </div>

          {/* Row records */}
          <div className="divide-y divide-slate-200 bg-white">
            {groupKeys.map((key, gIdx) => {
              const groupItems = grouped[key];
              const first = groupItems[0];
              const groupTotal = groupItems.reduce((sum, item) => sum + item.amount, 0);

              return (
                <div key={key} className="contents">
                  
                  {/* Row 1 of Group */}
                  <div className="flex items-center hover:bg-slate-50/50 divide-x divide-slate-100 text-slate-700">
                    <div className="w-12 py-1.5 text-center bg-slate-50 font-sans text-[9px] text-slate-400 font-bold border-r border-slate-200">
                      G{gIdx}-1
                    </div>
                    <div className="flex-1 py-1.5 px-3 font-semibold text-teal-800">
                      {first.pharmacyName}
                    </div>
                    <div className="w-24 py-1.5 text-center text-slate-600">
                      {first.invoiceDate}
                    </div>
                    <div className="w-20 py-1.5 text-center text-slate-500 font-mono">
                      {first.invoiceNumberShort || first.invoiceNumber}
                    </div>
                    <div className="w-12 py-1.5 text-center text-slate-400 font-sans">
                      Rp
                    </div>
                    <div className="w-28 py-1.5 text-right px-3 font-bold text-slate-700">
                      {first.amount.toLocaleString("id-ID")}
                    </div>
                  </div>

                  {/* Rest of Invoices */}
                  {groupItems.slice(1).map((item, iIdx) => (
                    <div key={item.id} className="flex items-center hover:bg-slate-50/50 divide-x divide-slate-100 text-slate-600">
                      <div className="w-12 py-1.5 text-center bg-slate-50 font-sans text-[9px] text-slate-400 font-bold border-r border-slate-200">
                        G{gIdx}-{iIdx + 2}
                      </div>
                      <div className="flex-1 py-1.5 px-3 text-slate-300 select-none">
                        &quot;&quot;
                      </div>
                      <div className="w-24 py-1.5 text-center text-slate-600 font-sans">
                        {item.invoiceDate}
                      </div>
                      <div className="w-20 py-1.5 text-center text-slate-500">
                        {item.invoiceNumberShort || item.invoiceNumber}
                      </div>
                      <div className="w-12 py-1.5 text-center text-slate-400 font-sans">
                        Rp
                      </div>
                      <div className="w-28 py-1.5 text-right px-3 text-slate-700">
                        {item.amount.toLocaleString("id-ID")}
                      </div>
                    </div>
                  ))}

                  {/* Spacer Blank Row in screenshot */}
                  <div className="flex bg-slate-50/30 divide-x divide-slate-100 text-slate-300 select-none italic text-[10px]">
                    <div className="w-12 py-1 text-center bg-slate-50 font-sans text-[9px] text-slate-400 font-bold border-r border-slate-200">
                      Sp
                    </div>
                    <div className="flex-1 py-1 px-3"></div>
                    <div className="w-24 py-1 text-center font-sans"></div>
                    <div className="w-20 py-1 text-center"></div>
                    <div className="w-12 py-1 text-center"></div>
                    <div className="w-28 py-1 text-right px-3"></div>
                  </div>

                  {/* Group SubTotal Row */}
                  <div className="flex items-center bg-teal-50/50 divide-x divide-teal-100 text-teal-800 font-medium">
                    <div className="w-12 py-1.5 text-center bg-teal-50/70 font-sans text-[9px] text-teal-500 font-bold border-r border-teal-200">
                      Sum
                    </div>
                    <div className="flex-1 py-1.5 px-3 text-teal-600/70 select-none text-[10px]">
                      (Total)
                    </div>
                    <div className="w-24 py-1.5 text-center text-teal-600/70 select-none text-[10px] font-sans">
                      (Total)
                    </div>
                    <div className="w-20 py-1.5 text-center font-bold text-[10px] text-teal-700 font-sans">
                      SUB-TOTAL
                    </div>
                    <div className="w-12 py-1.5 text-center text-teal-600 font-sans">
                      Rp
                    </div>
                    <div className="w-28 py-1.5 text-right px-3 font-bold text-teal-600 text-xs">
                      {groupTotal.toLocaleString("id-ID")}
                    </div>
                  </div>

                </div>
              );
            })}
          </div>

        </div>
      )}
    </div>
  );
}
