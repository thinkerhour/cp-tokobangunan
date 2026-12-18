import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import BrandLogo from './BrandLogo';
import {
  LayoutDashboard,
  ShoppingCart,
  ReceiptText,
  PackagePlus,
  Boxes,
  Layers,
  Tags,
  Truck,
  UserCheck,
  BarChart3,
  TrendingUp,
  Users,
  ShieldCheck,
} from 'lucide-react';

export default function Sidebar() {
  const { isOwner } = useAuth();

  const navGroups = [
    {
      title: 'OPERASIONAL',
      items: [
        { to: '/dashboard', label: 'Dashboard & Stok', icon: LayoutDashboard },
        { to: '/pos', label: 'Kasir & Penjualan', icon: ShoppingCart },
        { to: '/sales', label: 'Riwayat Penjualan', icon: ReceiptText },
        { to: '/purchases', label: 'Barang Masuk & Harga Beli', icon: PackagePlus },
        { to: '/stocks', label: 'Stok, Opname & Retur', icon: Layers },
        { to: '/recap', label: 'Rekap & Jurnal Harian', icon: BarChart3 },
      ],
    },
    {
      title: 'MASTER DATA',
      items: [
        { to: '/products', label: 'Data Barang & Multi-Satuan', icon: Boxes },
        { to: '/categories-units', label: 'Kategori & Satuan', icon: Tags },
        { to: '/suppliers', label: 'Data Pemasok', icon: Truck },
        { to: '/customers', label: 'Pelanggan Setia & Reward', icon: UserCheck },
      ],
    },
  ];

  if (isOwner()) {
    navGroups.push({
      title: 'AKSES KHUSUS',
      items: [
        { to: '/owner-reports', label: 'Laporan Owner & Margin', icon: TrendingUp, badge: 'OWNER' },
        { to: '/users', label: 'Kelola Pengguna', icon: Users, badge: 'OWNER' },
      ],
    });
  }

  return (
    <aside className="w-64 shrink-0 bg-[#4A2B11] text-[#F6EFE2] flex flex-col min-h-screen border-r border-[#3B210C] print:hidden">
      {/* Brand Header */}
      <div className="px-5 py-4 border-b border-[#5E3919] flex items-center gap-3">
        <BrandLogo size="sm" light />
        <div>
          <p className="text-sm font-extrabold tracking-wide text-white leading-tight">SUMBER REZEKI</p>
          <p className="text-[11px] text-[#E6D4B8] uppercase tracking-wider">Toko Bangunan</p>
        </div>
      </div>

      {/* Location Indicator */}
      <div className="px-5 py-2.5 border-b border-[#5E3919] flex items-center gap-2 text-xs text-[#E6D4B8]">
        <span className="w-2 h-2 rounded-full bg-emerald-400" />
        <span>Gudang &amp; Toko Utama</span>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
        {navGroups.map((group) => (
          <div key={group.title}>
            <p className="px-3 mb-2 text-[10px] font-bold tracking-widest text-[#C9B393] uppercase">
              {group.title}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[#F6F2E7] text-[#4A2B11] font-semibold shadow-sm'
                          : 'text-[#EFE4D1] hover:bg-[#5D3818] hover:text-white'
                      }`
                    }
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-teal-600 text-white">
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Release Footer Note */}
      <div className="px-4 py-3 border-t border-[#5E3919] text-[11px] text-[#D8C5A7] flex items-center gap-2">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
        <span>Sprint 1–3 Lengkap • Siap Pra-UAT</span>
      </div>
    </aside>
  );
}
