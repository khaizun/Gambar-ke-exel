import { useState, useEffect } from "react";
import { isRealFirebase, loginWithGoogle, logoutUser, auth } from "../lib/db";
import { Cloud, CloudOff, LogIn, LogOut, CheckCircle2, ShieldAlert, FileSpreadsheet } from "lucide-react";

interface HeaderProps {
  onLoadLocalData: () => void;
}

export default function Header({ onLoadLocalData }: HeaderProps) {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Set initial local or firebase auth user
    if (isRealFirebase && auth) {
      const unsubscribe = auth.onAuthStateChanged((firebaseUser: any) => {
        setUser(firebaseUser);
      });
      return unsubscribe;
    } else {
      const localUser = localStorage.getItem("local-user");
      if (localUser) {
        setUser(JSON.parse(localUser));
      }
    }
  }, []);

  const handleLogin = async () => {
    setLoading(true);
    try {
      const loggedUser = await loginWithGoogle();
      setUser(loggedUser);
      onLoadLocalData();
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    setLoading(true);
    try {
      await logoutUser();
      setUser(null);
      onLoadLocalData();
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <header className="border-b border-slate-200 bg-white shadow-xs">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        
        {/* Logo and App Title */}
        <div className="flex items-center space-x-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white shadow-md shadow-teal-100">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
              ApotekRecap <span className="text-teal-600 font-medium">Pro</span>
            </h1>
            <p className="text-[11px] text-slate-500 font-mono tracking-wider uppercase">
              Tagihan & Faktur Auto-Recap
            </p>
          </div>
        </div>

        {/* Database Sync Status Indicators & Session Controls */}
        <div className="flex items-center space-x-4">
          
          {/* Cloud Saving Mode Indicator */}
          <div className={`hidden md:flex items-center px-3 py-1.5 rounded-full text-xs font-medium space-x-1.5 border transition-all ${
            isRealFirebase 
              ? "bg-teal-50 border-teal-100 text-teal-700" 
              : "bg-slate-50 border-slate-200 text-slate-600"
          }`}>
            {isRealFirebase ? (
              <>
                <Cloud className="h-4.5 w-4.5 text-teal-600 animate-pulse" />
                <span className="flex items-center space-x-1">
                  <span>Cloud Storage Aktif</span>
                  <CheckCircle2 className="h-3.5 w-3.5 text-teal-500 font-bold" />
                </span>
              </>
            ) : (
              <>
                <CloudOff className="h-4.5 w-4.5 text-slate-500" />
                <span>Penyimpanan Lokal Aktif (Sandbox)</span>
              </>
            )}
          </div>

          {/* User account session info */}
          {user ? (
            <div className="flex items-center space-x-3">
              <div className="flex flex-col text-right">
                <span className="text-xs font-semibold text-slate-800">
                  {user.displayName || "Apoteker"}
                </span>
                <span className="text-[10px] text-slate-500 font-mono">
                  {user.email || "local@apotek.com"}
                </span>
              </div>
              
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  referrerPolicy="no-referrer"
                  alt="Avatar"
                  className="h-8 w-8 rounded-full border border-slate-200 ring-2 ring-teal-50 shadow-xs"
                />
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white uppercase ring-2 ring-teal-50 shadow-xs">
                  {(user.displayName || user.email || "A").substring(0, 2)}
                </div>
              )}
              
              <button
                id="btn-logout"
                disabled={loading}
                onClick={handleLogout}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-rose-600 transition-colors cursor-pointer"
                title="Log Out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              id="btn-login"
              disabled={loading}
              onClick={handleLogin}
              className="inline-flex items-center px-4 py-1.5 rounded-lg border border-teal-600 text-xs font-medium text-teal-700 bg-white hover:bg-teal-50 active:bg-teal-100 transition-all cursor-pointer shadow-xs"
            >
              <LogIn className="mr-1.5 h-4 w-4" />
              {loading ? "Menghubungkan..." : isRealFirebase ? "Google Sign-In" : "Masuk Mode Sandbox"}
            </button>
          )}

        </div>
      </div>

      {/* Warning Alert if Firebase Config is Placeholder */}
      {!isRealFirebase && (
        <div className="bg-amber-50 border-y border-amber-100 px-4 py-2 text-center text-xs text-amber-800 flex items-center justify-center space-x-2">
          <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0" />
          <span>
            <strong>Catatan Pengembang:</strong> Cloud Storage belum di-provision di Firebase. Data saat ini disimpan aman secara otomatis di browser offline (LocalStorage).
          </span>
        </div>
      )}
    </header>
  );
}
