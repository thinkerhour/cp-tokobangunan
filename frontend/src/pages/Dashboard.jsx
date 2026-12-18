import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import StockBadge from '../components/StockBadge';
import toast from 'react-hot-toast';
import {
  Package,
  AlertTriangle,
  PackageX,
  PackagePlus,
  ShoppingCart,
  Search,
  Pencil,
  Truck,
  X,
} from 'lucide-react';

function formatRp(val) {
  return 'Rp ' + Number(val || 0).toLocaleString('id-ID');
}

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all'); // all | menipis | habis | tersedia
  const [categoryFilter, setCategoryFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Manual Stock Adjustment Modal
  const [adjustModal, setAdjustModal] = useState({ open: false, product: null });
  const [adjType, setAdjType] = useState('in');
  const [adjQty, setAdjQty] = useState('');
  const [adjReason, setAdjReason] = useState('');
  const [submittingAdj, setSubmittingAdj] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [sumRes, prodRes, catRes] = await Promise.all([
        api.get('/dashboard/summary'),
        api.get('/products'),
        api.get('/categories'),
      ]);
      setSummary(sumRes.data?.data || {});
      setProducts(prodRes.data?.data || []);
      setCategories(catRes.data?.data || []);
    } catch {
      toast.error('Gagal memuat data dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredProducts = products.filter((p) => {
    if (statusFilter !== 'all' && p.stock_status !== statusFilter) return false;
    if (categoryFilter && String(p.category_id) !== String(categoryFilter)) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!p.name.toLowerCase().includes(q) && !p.code.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const openAdjust = (product) => {
    setAdjustModal({ open: true, product });
    setAdjType('in');
    setAdjQty('');
    setAdjReason('');
  };

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    if (!adjQty || Number(adjQty) < 0) {
      toast.error('Jumlah stok harus valid');
      return;
    }
    setSubmittingAdj(true);
    try {
      await api.post('/stocks/adjust', {
        product_id: adjustModal.product.id,
        adjustment_type: adjType,
        quantity: Number(adjQty),
        reason: adjReason || 'Penyesuaian stok dari dashboard',
      });
      toast.success('Stok berhasil diperbarui');
      setAdjustModal({ open: false, product: null });
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menyesuaikan stok');
    } finally {
      setSubmittingAdj(false);
    }
  };

  if (loading) {
    return <div className="text-sm text-[#6B5744] animate-pulse">Memuat Dashboard &amp; Stok Gudang...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#2C1A0B]">Dashboard &amp; Stok Gudang</h1>
          <p className="text-sm text-[#6B5744]">
            Pantau ketersediaan material bangunan dan peringatan batas minimum secara langsung.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/pos"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors shadow-sm"
          >
            <ShoppingCart className="h-4 w-4" />
            Buka Kasir (POS)
          </Link>
          <Link
            to="/products"
            className="px-4 py-2 rounded-xl border border-[#D8CEB8] bg-white hover:bg-[#FAF6EC] text-sm font-semibold text-[#4A2B11] transition-colors"
          >
            Kelola Data Barang
          </Link>
          <Link
            to="/purchases/new"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#4A2B11] hover:bg-[#3B210C] text-white text-sm font-semibold transition-colors shadow-sm"
          >
            <PackagePlus className="h-4 w-4" />
            Input Barang Masuk
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#8C7A66]">Total Material Aktif</span>
            <div className="p-2 rounded-xl bg-[#FAF3E4] text-[#4A2B11]">
              <Package className="h-4 w-4" />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-[#2C1A0B]">{summary?.totalProducts ?? 0}</p>
          <p className="text-xs text-[#6B5744] mt-1">
            {summary?.availableCount ?? 0} jenis dalam kondisi aman
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-700">Peringatan Menipis</span>
            <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-amber-700">
            {summary?.lowStockCount ?? 0} <span className="text-sm font-semibold">Item</span>
          </p>
          <p className="text-xs text-[#6B5744] mt-1">Stok di bawah ambang batas minimum</p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-red-700">Kekosongan Gudang</span>
            <div className="p-2 rounded-xl bg-red-50 text-red-600">
              <PackageX className="h-4 w-4" />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-red-700">
            {summary?.outOfStockCount ?? 0} <span className="text-sm font-semibold">Item</span>
          </p>
          <p className="text-xs text-[#6B5744] mt-1">Segera lakukan restock ke pemasok</p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-700">Penjualan Hari Ini</span>
            <div className="p-2 rounded-xl bg-teal-50 text-teal-700">
              <ShoppingCart className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-[#2C1A0B]">
            {formatRp(summary?.todaySalesTotal)}
          </p>
          <p className="text-xs text-[#6B5744] mt-1">
            {summary?.todaySalesCount ?? 0} transaksi hari ini &bull; Pembelian bln ini: {formatRp(summary?.monthlyPurchasesTotal)}
          </p>
        </div>
      </div>

      {/* Filter & Table Card */}
      <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xs overflow-hidden">
        <div className="p-4 border-b border-[#EFE7D6] space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            {/* Status Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: 'all', label: `Semua Stok (${products.length})` },
                { key: 'menipis', label: `Stok Menipis (${summary?.lowStockCount ?? 0})` },
                { key: 'habis', label: `Stok Habis (${summary?.outOfStockCount ?? 0})` },
                { key: 'tersedia', label: `Stok Aman (${summary?.availableCount ?? 0})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    statusFilter === tab.key
                      ? 'bg-[#4A2B11] text-white'
                      : 'bg-[#FAF6EC] text-[#5D4935] hover:bg-[#EFE7D6]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Search */}
            <div className="relative w-full lg:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C7A66]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama material atau kode..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#D8CEB8] text-xs focus:outline-none focus:ring-2 focus:ring-[#4A2B11]"
              />
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-[#8C7A66] mr-1">Kategori:</span>
            <button
              onClick={() => setCategoryFilter('')}
              className={`px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer ${
                categoryFilter === ''
                  ? 'bg-[#4A2B11] text-white'
                  : 'bg-[#FAF6EC] text-[#5D4935] hover:bg-[#EFE7D6]'
              }`}
            >
              Semua Kategori
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                onClick={() => setCategoryFilter(String(c.id))}
                className={`px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer ${
                  String(categoryFilter) === String(c.id)
                    ? 'bg-[#4A2B11] text-white'
                    : 'bg-[#FAF6EC] text-[#5D4935] hover:bg-[#EFE7D6]'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAF6EC] text-[#6B5744] text-xs uppercase tracking-wider">
              <tr>
                <th className="text-left px-5 py-3 font-bold">Kode</th>
                <th className="text-left px-5 py-3 font-bold">Nama Material</th>
                <th className="text-left px-5 py-3 font-bold">Kategori</th>
                <th className="text-left px-5 py-3 font-bold">Satuan Utama</th>
                <th className="text-right px-5 py-3 font-bold">Stok Aktual</th>
                <th className="text-center px-5 py-3 font-bold">Status</th>
                <th className="text-center px-5 py-3 font-bold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EAD9]">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-[#8C7A66]">
                    Tidak ada material yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-[#FCF9F2]">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#6B5744]">
                      {p.code}
                    </td>
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/products/${p.id}`}
                        className="font-bold text-[#2C1A0B] hover:text-[#764A23] hover:underline"
                      >
                        {p.name}
                      </Link>
                      {p.product_units?.length > 1 && (
                        <p className="text-[11px] text-[#8C7A66] mt-0.5">
                          Multi-satuan: {p.product_units.map((u) => u.unit_name).join(', ')}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-block px-2 py-0.5 rounded bg-[#FAF3E4] text-[#5D3818] text-xs font-medium">
                        {p.category_name || '-'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-[#5D4935]">
                      {p.base_unit_name || '-'}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <p className="font-extrabold text-[#2C1A0B]">
                        {Number(p.stock).toLocaleString('id-ID')}
                      </p>
                      <p className="text-[11px] text-[#8C7A66]">Min: {Number(p.min_stock_alert)}</p>
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <StockBadge stock={p.stock} minStock={p.min_stock_alert} />
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <button
                        onClick={() => openAdjust(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D8CEB8] hover:bg-[#FAF3E4] text-xs font-semibold text-[#4A2B11] cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        Update Manual
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Incoming Purchases Card (matching Figma bottom widget) */}
      <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Truck className="h-4 w-4 text-[#4A2B11]" />
            <h2 className="text-sm font-bold text-[#2C1A0B]">Riwayat Pemasok &amp; Barang Masuk Terakhir</h2>
          </div>
          <Link to="/purchases" className="text-xs font-semibold text-[#764A23] hover:underline">
            Lihat Semua Riwayat &rarr;
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(summary?.recentPurchases || []).length === 0 ? (
            <p className="text-xs text-[#8C7A66]">Belum ada riwayat barang masuk.</p>
          ) : (
            summary.recentPurchases.map((pur) => (
              <div
                key={pur.id}
                className="flex items-center justify-between p-3.5 rounded-xl bg-[#FAF6EC] border border-[#EDE5D2]"
              >
                <div>
                  <p className="text-sm font-bold text-[#2C1A0B]">{pur.supplier_name}</p>
                  <p className="text-xs text-[#6B5744]">
                    Faktur <span className="font-mono font-semibold">{pur.invoice_number}</span> &bull;{' '}
                    {new Date(pur.purchase_date).toLocaleDateString('id-ID')}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-extrabold text-[#4A2B11]">{formatRp(pur.grand_total)}</p>
                  <p className="text-[11px] text-[#8C7A66]">Oleh: {pur.created_by}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Manual Stock Adjustment Modal */}
      {adjustModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 bg-[#4A2B11] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Update Stok Manual — {adjustModal.product?.name}</h3>
              <button onClick={() => setAdjustModal({ open: false, product: null })} className="text-white/80 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAdjustSubmit} className="p-6 space-y-4">
              <div className="p-3 rounded-xl bg-[#FAF6EC] border border-[#EDE5D2] text-xs flex justify-between">
                <span className="text-[#6B5744]">Stok Saat Ini:</span>
                <span className="font-bold text-[#2C1A0B]">
                  {adjustModal.product?.stock} {adjustModal.product?.base_unit_name}
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Jenis Penyesuaian</label>
                <select
                  value={adjType}
                  onChange={(e) => setAdjType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#D8CEB8] text-sm focus:outline-none focus:ring-2 focus:ring-[#4A2B11]"
                >
                  <option value="in">Penambahan (+)</option>
                  <option value="out">Pengurangan (- / Rusak / Hilang)</option>
                  <option value="set">Atur Ulang Langsung (Stock Opname)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2C1A0B] mb-1">
                  Jumlah ({adjustModal.product?.base_unit_name})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={adjQty}
                  onChange={(e) => setAdjQty(e.target.value)}
                  placeholder="Masukkan jumlah"
                  className="w-full px-3 py-2 rounded-xl border border-[#D8CEB8] text-sm focus:outline-none focus:ring-2 focus:ring-[#4A2B11]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Alasan / Catatan</label>
                <input
                  type="text"
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder="Cth: Barang pecah di gudang / Opname bulanan"
                  className="w-full px-3 py-2 rounded-xl border border-[#D8CEB8] text-sm focus:outline-none focus:ring-2 focus:ring-[#4A2B11]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustModal({ open: false, product: null })}
                  className="px-4 py-2 rounded-xl border border-[#D8CEB8] text-sm font-semibold text-[#5D4935] hover:bg-[#FAF6EC]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingAdj}
                  className="px-4 py-2 rounded-xl bg-[#4A2B11] hover:bg-[#3B210C] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {submittingAdj ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
