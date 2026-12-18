import { useEffect, useState, useCallback } from 'react';
import api from '../../api/axios';
import StockBadge from '../../components/StockBadge';
import toast from 'react-hot-toast';
import {
  Boxes,
  AlertTriangle,
  PackageX,
  SlidersHorizontal,
  RotateCcw,
  Plus,
  Search,
  X,
  History,
} from 'lucide-react';

function formatRp(val) {
  return 'Rp ' + Number(val || 0).toLocaleString('id-ID');
}

export default function StockOverview() {
  const [tab, setTab] = useState('stock'); // stock | adjustments | returns
  const [products, setProducts] = useState([]);
  const [byCategory, setByCategory] = useState([]);
  const [adjustments, setAdjustments] = useState([]);
  const [returns, setReturns] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);

  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  // Adjust Modal
  const [adjustModal, setAdjustModal] = useState({ open: false, product: null });
  const [adjForm, setAdjForm] = useState({ adjustment_type: 'in', quantity: '', reason: '' });

  // Purchase Return Modal
  const [retModal, setRetModal] = useState(false);
  const [retForm, setRetForm] = useState({
    supplier_id: '',
    product_id: '',
    unit_id: '',
    conversion_factor: 1,
    quantity: 1,
    refund_amount: 0,
    reason: '',
    return_date: new Date().toISOString().slice(0, 10),
  });

  const loadAll = useCallback(async () => {
    try {
      const [sRes, adjRes, retRes, supRes, unitRes] = await Promise.all([
        api.get('/stocks', {
          params: {
            category_id: categoryFilter || undefined,
            status: statusFilter || undefined,
            search: search || undefined,
          },
        }),
        api.get('/stocks/adjustments'),
        api.get('/purchase-returns'),
        api.get('/suppliers'),
        api.get('/units'),
      ]);
      setProducts(sRes.data?.data || []);
      setByCategory(sRes.data?.byCategory || []);
      setAdjustments(adjRes.data?.data || []);
      setReturns(retRes.data?.data || []);
      setSuppliers(supRes.data?.data || []);
      setUnits(unitRes.data?.data || []);
    } catch {
      toast.error('Gagal memuat data stok');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, statusFilter, search]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openAdjust = (product) => {
    setAdjustModal({ open: true, product });
    setAdjForm({ adjustment_type: 'in', quantity: '', reason: '' });
  };

  const submitAdjust = async (e) => {
    e.preventDefault();
    try {
      await api.post('/stocks/adjust', {
        product_id: adjustModal.product.id,
        adjustment_type: adjForm.adjustment_type,
        quantity: Number(adjForm.quantity),
        reason: adjForm.reason || 'Penyesuaian stok manual',
      });
      toast.success('Stok berhasil disesuaikan');
      setAdjustModal({ open: false, product: null });
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menyesuaikan stok');
    }
  };

  const handleReturnProductChange = (productId) => {
    const prod = products.find((p) => String(p.id) === String(productId));
    setRetForm({
      ...retForm,
      product_id: productId,
      unit_id: prod ? String(prod.base_unit_id) : '',
      conversion_factor: 1,
    });
  };

  const submitReturn = async (e) => {
    e.preventDefault();
    try {
      await api.post('/purchase-returns', {
        ...retForm,
        supplier_id: Number(retForm.supplier_id),
        product_id: Number(retForm.product_id),
        unit_id: Number(retForm.unit_id),
        quantity: Number(retForm.quantity),
        conversion_factor: Number(retForm.conversion_factor || 1),
        refund_amount: Number(retForm.refund_amount || 0),
      });
      toast.success('Retur pembelian berhasil dicatat & stok dikurangi');
      setRetModal(false);
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal mencatat retur pembelian');
    }
  };

  const cancelReturn = async (retId) => {
    try {
      await api.post(`/purchase-returns/${retId}/cancel`);
      toast.success('Retur dibatalkan & stok dikembalikan');
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal membatalkan retur');
    }
  };

  const lowCount = products.filter((p) => p.stock_status === 'menipis').length;
  const outCount = products.filter((p) => p.stock_status === 'habis').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#2C1A0B]">Pemantauan Stok, Penyesuaian &amp; Retur</h1>
          <p className="text-sm text-[#6B5744]">
            Pantau stok per barang/kategori, peringatan stok menipis, stock opname, dan retur ke pemasok.
          </p>
        </div>
        <button
          onClick={() => setRetModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#4A2B11] hover:bg-[#3B210C] text-white text-sm font-semibold shadow-sm cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" /> Catat Retur Pemasok
        </button>
      </div>

      {/* Category Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {byCategory.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              setTab('stock');
              setCategoryFilter(String(categoryFilter) === String(c.id) ? '' : String(c.id));
            }}
            className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
              String(categoryFilter) === String(c.id)
                ? 'bg-[#4A2B11] text-white border-[#4A2B11]'
                : 'bg-white text-[#2C1A0B] border-[#E5DCC8] hover:border-[#764A23]'
            }`}
          >
            <p className={`text-[11px] font-bold uppercase ${String(categoryFilter) === String(c.id) ? 'text-[#E6D4B8]' : 'text-[#8C7A66]'}`}>
              {c.code}
            </p>
            <p className="text-sm font-extrabold truncate mt-0.5">{c.name}</p>
            <p className="text-xs mt-2 opacity-85">
              {c.total_items} Jenis &bull; {Number(c.low_count) + Number(c.out_count)} Perlu Restock
            </p>
          </button>
        ))}
      </div>

      {/* Navigation Tabs */}
      <div className="bg-white rounded-2xl border border-[#E5DCC8] p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setTab('stock')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === 'stock' ? 'bg-[#4A2B11] text-white' : 'bg-[#FAF6EC] text-[#5D4935]'
            }`}
          >
            <Boxes className="h-3.5 w-3.5" /> Daftar Stok ({products.length})
          </button>
          <button
            onClick={() => {
              setTab('stock');
              setStatusFilter(statusFilter === 'menipis' ? '' : 'menipis');
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === 'stock' && statusFilter === 'menipis'
                ? 'bg-amber-600 text-white'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" /> Stok Menipis ({lowCount})
          </button>
          <button
            onClick={() => {
              setTab('stock');
              setStatusFilter(statusFilter === 'habis' ? '' : 'habis');
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === 'stock' && statusFilter === 'habis'
                ? 'bg-red-600 text-white'
                : 'bg-red-50 text-red-700 border border-red-200'
            }`}
          >
            <PackageX className="h-3.5 w-3.5" /> Stok Habis ({outCount})
          </button>
          <button
            onClick={() => setTab('adjustments')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === 'adjustments' ? 'bg-[#4A2B11] text-white' : 'bg-[#FAF6EC] text-[#5D4935]'
            }`}
          >
            <History className="h-3.5 w-3.5" /> Riwayat Penyesuaian ({adjustments.length})
          </button>
          <button
            onClick={() => setTab('returns')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === 'returns' ? 'bg-[#4A2B11] text-white' : 'bg-[#FAF6EC] text-[#5D4935]'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Retur Pemasok ({returns.length})
          </button>
        </div>

        {tab === 'stock' && (
          <div className="relative w-full lg:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C7A66]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari barang / kode..."
              className="w-full pl-9 pr-3 py-2 border border-[#D8CEB8] rounded-xl text-xs"
            />
          </div>
        )}
      </div>

      {/* Tab Content */}
      {loading ? (
        <div className="text-sm text-[#6B5744]">Memuat data stok...</div>
      ) : tab === 'stock' ? (
        <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FAF6EC] text-[#6B5744] text-xs uppercase">
                <tr>
                  <th className="text-left px-5 py-3 font-bold">Kode &amp; Barang</th>
                  <th className="text-left px-5 py-3 font-bold">Kategori</th>
                  <th className="text-right px-5 py-3 font-bold">Stok Tersedia</th>
                  <th className="text-right px-5 py-3 font-bold">Min. Alert</th>
                  <th className="text-center px-5 py-3 font-bold">Status</th>
                  <th className="text-center px-5 py-3 font-bold">Penyesuaian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EAD9]">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-[#FCF9F2]">
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-[#2C1A0B]">{p.name}</p>
                      <p className="text-[11px] font-mono text-[#8C7A66]">{p.code}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs">{p.category_name}</td>
                    <td className="px-5 py-3.5 text-right font-extrabold text-[#2C1A0B]">
                      {Number(p.stock).toLocaleString('id-ID')} {p.base_unit_name}
                    </td>
                    <td className="px-5 py-3.5 text-right text-xs text-[#6B5744]">
                      {Number(p.min_stock_alert)} {p.base_unit_name}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <StockBadge stock={p.stock} minStock={p.min_stock_alert} />
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <button
                        onClick={() => openAdjust(p)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#D8CEB8] hover:bg-[#FAF3E4] text-xs font-semibold text-[#4A2B11] cursor-pointer"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" /> Sesuaikan
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'adjustments' ? (
        <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FAF6EC] text-[#6B5744] text-xs uppercase">
                <tr>
                  <th className="text-left px-5 py-3 font-bold">Waktu</th>
                  <th className="text-left px-5 py-3 font-bold">Barang</th>
                  <th className="text-center px-5 py-3 font-bold">Tipe</th>
                  <th className="text-right px-5 py-3 font-bold">Sebelum &rarr; Sesudah</th>
                  <th className="text-left px-5 py-3 font-bold">Alasan</th>
                  <th className="text-left px-5 py-3 font-bold">Petugas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EAD9]">
                {adjustments.length === 0 ? (
                  <tr><td colSpan={6} className="px-5 py-8 text-center text-[#8C7A66]">Belum ada riwayat penyesuaian stok.</td></tr>
                ) : adjustments.map((a) => (
                  <tr key={a.id} className="hover:bg-[#FCF9F2]">
                    <td className="px-5 py-3 text-xs text-[#6B5744]">{new Date(a.adjustment_date).toLocaleString('id-ID')}</td>
                    <td className="px-5 py-3 font-bold text-[#2C1A0B]">{a.product_name}</td>
                    <td className="px-5 py-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                        a.adjustment_type === 'in'
                          ? 'bg-emerald-50 text-emerald-700'
                          : a.adjustment_type === 'out'
                          ? 'bg-red-50 text-red-700'
                          : 'bg-amber-50 text-amber-800'
                      }`}>
                        {a.adjustment_type === 'in' ? 'Tambah' : a.adjustment_type === 'out' ? 'Kurang' : 'Opname'}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right text-xs font-mono">
                      {Number(a.quantity_before)} &rarr; <span className="font-extrabold text-[#4A2B11]">{Number(a.quantity_after)}</span> {a.base_unit_name}
                    </td>
                    <td className="px-5 py-3 text-xs text-[#5D4935]">{a.reason || '-'}</td>
                    <td className="px-5 py-3 text-xs text-[#6B5744]">{a.adjusted_by}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FAF6EC] text-[#6B5744] text-xs uppercase">
                <tr>
                  <th className="text-left px-5 py-3 font-bold">No. Retur &amp; Tanggal</th>
                  <th className="text-left px-5 py-3 font-bold">Pemasok</th>
                  <th className="text-left px-5 py-3 font-bold">Barang</th>
                  <th className="text-right px-5 py-3 font-bold">Qty Retur</th>
                  <th className="text-right px-5 py-3 font-bold">Nilai Refund</th>
                  <th className="text-left px-5 py-3 font-bold">Alasan</th>
                  <th className="text-center px-5 py-3 font-bold">Status / Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EAD9]">
                {returns.length === 0 ? (
                  <tr><td colSpan={7} className="px-5 py-8 text-center text-[#8C7A66]">Belum ada catatan retur ke pemasok.</td></tr>
                ) : returns.map((r) => (
                  <tr key={r.id} className="hover:bg-[#FCF9F2]">
                    <td className="px-5 py-3 text-xs">
                      <p className="font-mono font-bold text-[#4A2B11]">{r.return_number}</p>
                      <p className="text-[#8C7A66]">{new Date(r.return_date).toLocaleDateString('id-ID')}</p>
                    </td>
                    <td className="px-5 py-3 font-semibold text-[#2C1A0B]">{r.supplier_name}</td>
                    <td className="px-5 py-3 font-bold text-[#2C1A0B]">{r.product_name}</td>
                    <td className="px-5 py-3 text-right font-semibold">{Number(r.quantity)} {r.unit_name}</td>
                    <td className="px-5 py-3 text-right font-bold text-[#4A2B11]">{formatRp(r.refund_amount)}</td>
                    <td className="px-5 py-3 text-xs text-[#5D4935]">{r.reason}</td>
                    <td className="px-5 py-3 text-center">
                      {r.status === 'canceled' ? (
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-gray-100 text-gray-500">Dibatalkan</span>
                      ) : (
                        <button
                          onClick={() => cancelReturn(r.id)}
                          className="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 text-xs font-bold cursor-pointer"
                        >
                          Batalkan
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Adjust Stock Modal */}
      {adjustModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 bg-[#4A2B11] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Penyesuaian Stok — {adjustModal.product?.name}</h3>
              <button onClick={() => setAdjustModal({ open: false, product: null })}><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={submitAdjust} className="p-6 space-y-4">
              <div className="p-3 rounded-xl bg-[#FAF6EC] text-xs flex justify-between">
                <span>Stok Saat Ini:</span>
                <span className="font-bold">{Number(adjustModal.product?.stock)} {adjustModal.product?.base_unit_name}</span>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Jenis Penyesuaian</label>
                <select
                  value={adjForm.adjustment_type}
                  onChange={(e) => setAdjForm({ ...adjForm, adjustment_type: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                >
                  <option value="in">Penambahan (+)</option>
                  <option value="out">Pengurangan (-)</option>
                  <option value="set">Atur Langsung (Opname)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Jumlah ({adjustModal.product?.base_unit_name})</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={adjForm.quantity}
                  onChange={(e) => setAdjForm({ ...adjForm, quantity: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Alasan</label>
                <input
                  required
                  value={adjForm.reason}
                  onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })}
                  placeholder="Rusak / hilang / selisih hitung fisik"
                  className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setAdjustModal({ open: false, product: null })} className="px-4 py-2 rounded-xl border border-[#D8CEB8] text-sm font-semibold">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#4A2B11] text-white text-sm font-semibold cursor-pointer">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Retur Pembelian Modal */}
      {retModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 bg-[#4A2B11] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Catat Retur Pembelian ke Pemasok</h3>
              <button onClick={() => setRetModal(false)}><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={submitReturn} className="p-6 space-y-3.5">
              <div>
                <label className="block text-xs font-bold mb-1">Pemasok *</label>
                <select
                  required
                  value={retForm.supplier_id}
                  onChange={(e) => setRetForm({ ...retForm, supplier_id: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                >
                  <option value="">Pilih Pemasok</option>
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Barang yang Diretur *</label>
                <select
                  required
                  value={retForm.product_id}
                  onChange={(e) => handleReturnProductChange(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                >
                  <option value="">Pilih Barang</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} (Stok: {Number(p.stock)} {p.base_unit_name})</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Satuan *</label>
                  <select
                    required
                    value={retForm.unit_id}
                    onChange={(e) => setRetForm({ ...retForm, unit_id: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                  >
                    <option value="">Satuan</option>
                    {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Jumlah *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={retForm.quantity}
                    onChange={(e) => setRetForm({ ...retForm, quantity: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Estimasi Nilai Refund (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    value={retForm.refund_amount}
                    onChange={(e) => setRetForm({ ...retForm, refund_amount: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Tanggal Retur</label>
                  <input
                    type="date"
                    required
                    value={retForm.return_date}
                    onChange={(e) => setRetForm({ ...retForm, return_date: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Alasan Retur *</label>
                <input
                  required
                  value={retForm.reason}
                  onChange={(e) => setRetForm({ ...retForm, reason: e.target.value })}
                  placeholder="Cth: Kemasan sobek / cacat pabrik / salah kirim"
                  className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setRetModal(false)} className="px-4 py-2 rounded-xl border border-[#D8CEB8] text-sm font-semibold">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#4A2B11] text-white text-sm font-semibold cursor-pointer flex items-center gap-1">
                  <Plus className="h-4 w-4" /> Simpan Retur
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
