import { useAuth } from '../context/AuthContext';
import { Calendar, LogOut, Store, ShieldCheck, UserCheck } from 'lucide-react';

export default function Topbar() {
  const { user, logout, isOwner } = useAuth();

  const today = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <header className="h-14 bg-white border-b border-[#E5DCC8] px-6 flex items-center justify-between shrink-0 print:hidden">
      <div className="flex items-center gap-3">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <Store className="h-3.5 w-3.5" />
          Toko Buka
        </span>
        <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#6B5744]">
          <Calendar className="h-3.5 w-3.5" />
          {today}
        </span>
      </div>

      {user && (
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5">
            <div className="text-right">
              <p className="text-sm font-semibold text-[#2C1A0B] leading-tight">{user.full_name}</p>
              <div className="flex items-center justify-end gap-1 mt-0.5">
                {isOwner() ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-teal-600 text-white uppercase">
                    <ShieldCheck className="h-3 w-3" /> Owner
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 uppercase">
                    <UserCheck className="h-3 w-3" /> Karyawan
                  </span>
                )}
              </div>
            </div>
            <div className="w-9 h-9 rounded-full bg-[#4A2B11] text-white flex items-center justify-center font-bold text-sm">
              {user.full_name?.charAt(0).toUpperCase() || 'U'}
            </div>
          </div>

          <button
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5DCC8] text-xs font-semibold text-[#4A2B11] hover:bg-[#F6F2E7] transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar
          </button>
        </div>
      )}
    </header>
  );
}
