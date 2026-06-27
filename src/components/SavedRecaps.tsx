import React, { useState, useEffect } from "react";
import { getRecapGroups, getInvoicesForGroup, deleteRecapGroup, isRealFirebase } from "../lib/db";
import { RecapGroup, Invoice } from "../types";
import { Database, Search, FolderOpen, Trash2, Cloud, ArrowRight, RefreshCw } from "lucide-react";
import { formatIDR } from "../utils/excelGenerator";

interface SavedRecapsProps {
  onLoadGroup: (invoices: Invoice[]) => void;
  shouldRefreshTrigger: boolean;
}

export default function SavedRecaps({ onLoadGroup, shouldRefreshTrigger }: SavedRecapsProps) {
  const [groups, setGroups] = useState<RecapGroup[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fetchGroupsFromCloud = async () => {
    setLoading(true);
    try {
      const list = await getRecapGroups();
      setGroups(list);
    } catch (e) {
      console.error("Gagal memuat rekap:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGroupsFromCloud();
  }, [shouldRefreshTrigger]);

  const handleOpenGroup = async (group: RecapGroup) => {
    setLoading(true);
    try {
      const invoices = await getInvoicesForGroup(group.id);
      onLoadGroup(invoices);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteGroup = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      // Auto cancel after 4 seconds
      setTimeout(() => {
        setConfirmDeleteId(prev => prev === id ? null : prev);
      }, 4000);
      return;
    }

    setConfirmDeleteId(null);
    setLoading(true);
    try {
      await deleteRecapGroup(id);
      await fetchGroupsFromCloud();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const filteredGroups = groups.filter(g =>
    g.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-800 flex items-center space-x-2">
            <Cloud className="h-5 w-5 text-teal-600" />
            <span>Penyimpanan Cloud Riwayat Rekap</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Daftar rekapitulasi yang tersimpan otomatis di database cloud.
          </p>
        </div>
        
        <button
          onClick={fetchGroupsFromCloud}
          disabled={loading}
          className="p-1.5 text-slate-400 hover:text-teal-600 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
          title="Segarkan data"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-teal-600" : ""}`} />
        </button>
      </div>

      {/* Database Search Input */}
      <div className="relative mb-4">
        <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
          <Search className="h-4 w-4" />
        </span>
        <input
          type="text"
          placeholder="Cari rekap (misal: Juni 2026)..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-9 pr-4 py-1.5 border border-slate-200 hover:border-slate-300 focus:outline-none focus:ring-1 focus:ring-teal-500 focus:border-teal-500 rounded-lg text-xs transition-colors"
        />
      </div>

      {/* Recaps List */}
      <div className="flex-1 overflow-y-auto max-h-[300px] min-h-[150px] space-y-2">
        {loading && groups.length === 0 ? (
          <div className="flex justify-center items-center py-10">
            <RefreshCw className="h-6 w-6 animate-spin text-teal-600" />
          </div>
        ) : filteredGroups.length === 0 ? (
          <div className="text-center py-10 border border-dashed border-slate-100 rounded-xl bg-slate-50 text-slate-400">
            <FolderOpen className="h-8 w-8 text-slate-300 mx-auto mb-1" />
            <p className="text-xs">Tidak ada rekap yang tersimpan</p>
          </div>
        ) : (
          filteredGroups.map(group => (
            <div
              key={group.id}
              onClick={() => handleOpenGroup(group)}
              className="flex items-center justify-between p-3 border border-slate-100 hover:border-teal-200 hover:bg-teal-50/20 rounded-xl cursor-pointer transition-all group"
            >
              <div className="flex flex-col text-left">
                <span className="text-xs font-semibold text-slate-800 group-hover:text-teal-800 transition-colors">
                  {group.name}
                </span>
                <span className="text-[10px] text-slate-400 font-mono mt-0.5">
                  {new Date(group.createdAt).toLocaleDateString("id-ID", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "numeric",
                    minute: "numeric"
                  })}
                </span>
              </div>
              
              <div className="flex items-center space-x-3">
                <div className="flex flex-col text-right">
                  <span className="text-xs font-bold text-teal-600 font-mono">
                    {formatIDR(group.totalAmount)}
                  </span>
                </div>
                
                <div className="flex items-center space-x-1">
                  <button
                    onClick={(e) => handleDeleteGroup(e, group.id)}
                    className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                      confirmDeleteId === group.id
                        ? "text-rose-600 bg-rose-100 animate-pulse scale-110"
                        : "text-slate-300 hover:text-rose-600 hover:bg-rose-50"
                    }`}
                    title={confirmDeleteId === group.id ? "Klik lagi untuk yakin menghapus" : "Hapus Rekap"}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-teal-500 transition-transform group-hover:translate-x-0.5" />
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
