import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import {
  Plus,
  Search,
  Eye,
  FileText,
  TrendingDown,
  PackageCheck,
  DollarSign,
  X,
  ExternalLink,
} from 'lucide-react';

function formatRp(val) {
  return 'Rp ' + Number(val || 0).toLocaleString('id-ID');
}

export default function PurchaseList() {
  const [tab, setTab] = useState('invoices'); // invoices | comparison
  const [purchases, setPurchases] = useState([]);
  const [comparisons, setComparisons] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [detailModal, setDetailModal] = useState({ open: false, data: null });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [purRes, compRes] = await Promise.all([
        api.get('/purchases', { params: { search } }),
        api.get('/purchases/price-comparison', { params: { search } }),
      ]);
      setPurchases(purRes.data?.data || []);
      setComparisons(compRes.data?.data || []);
    } catch {
      toast.error('Gagal memuat data barang masuk');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  const openDetail = async (id) => {
    try {
      const res = await api.get(`/purchases/${id}`);
      setDetailModal({ open: true, data: res.data?.data });
    } catch {
      toast.error('Gagal memuat detail faktur');
    }
  };

  const totalNominal = purchases.reduce((sum, p) => sum + Number(p.grand_total || 0), 0);
  const totalQty = purchases.reduce((sum, p) => sum + Number(p.total_qty || 0), 0);

  // Group comparison rows by product_id to highlight cheapest supplier
  const lowestByProduct = {};
  for (const c of comparisons) {
    const k = `${c.product_id}-${c.unit_id}`;
    if (lowestByProduct[k] === undefined || Number(c.last_price) < lowestByProduct[k]) {
      lowestByProduct[k] = Number(c.last_price);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#2C1A0B]">Barang Masuk &amp; Riwayat Harga Beli</h1>
          <p className="text-sm text-[#6B5744]">
            Pencatatan penerimaan material dari pemasok, pembaruan stok otomatis, dan komparasi harga beli.
          </p>
        </div>
        <Link
          to="/purchases/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#4A2B11] hover:bg-[#3B210C] text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="h-4 w-4" />
          Input Barang Masuk
        </Link>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#8C7A66]">Total Penerimaan Tercatat</p>
            <p className="text-2xl font-extrabold text-[#2C1A0B] mt-1">{formatRp(totalNominal)}</p>
            <p className="text-xs text-[#6B5744] mt-1">{purchases.length} Invoice Masuk</p>
          </div>
          <div className="p-3 rounded-2xl bg-[#FAF3E4] text-[#4A2B11]">
            <DollarSign className="h-6 w-6" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#8C7A66]">Material Masuk Terverifikasi</p>
            <p className="text-2xl font-extrabold text-[#2C1A0B] mt-1">
              {totalQty.toLocaleString('id-ID')} <span className="text-sm font-semibold text-[#6B5744]">Unit/Sak/Btg</span>
            </p>
            <p className="text-xs text-[#6B5744] mt-1">Otomatis menambah stok gudang utama</p>
          </div>
          <div className="p-3 rounded-2xl bg-teal-50 text-teal-700">
            <PackageCheck className="h-6 w-6" />
          </div>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="bg-white rounded-2xl border border-[#E5DCC8] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTab('invoices')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === 'invoices' ? 'bg-[#4A2B11] text-white' : 'bg-[#FAF6EC] text-[#5D4935] hover:bg-[#EFE7D6]'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            Riwayat Barang Masuk ({purchases.length})
          </button>
          <button
            onClick={() => setTab('comparison')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === 'comparison' ? 'bg-[#4A2B11] text-white' : 'bg-[#FAF6EC] text-[#5D4935] hover:bg-[#EFE7D6]'
            }`}
          >
            <TrendingDown className="h-3.5 w-3.5" />
            Perbandingan Harga Beli Pemasok
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C7A66]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tab === 'invoices' ? 'Cari faktur atau pemasok...' : 'Cari nama barang atau pemasok...'}
            className="w-full pl-9 pr-3 py-2 border border-[#D8CEB8] rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#4A2B11]"
          />
        </div>
      </div>

      {/* Content */}
      {tab === 'invoices' ? (
        <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FAF6EC] text-[#6B5744] text-xs uppercase tracking-wider">
                <tr>
                  <th className="text-left px-5 py-3 font-bold">No. Faktur</th>
                  <th className="text-left px-5 py-3 font-bold">Tanggal</th>
                  <th className="text-left px-5 py-3 font-bold">Pemasok</th>
                  <th className="text-center px-5 py-3 font-bold">Item</th>
                  <th className="text-left px-5 py-3 font-bold">Petugas</th>
                  <th className="text-right px-5 py-3 font-bold">Grand Total</th>
                  <th className="text-center px-5 py-3 font-bold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EAD9]">
                {loading ? (
                  <tr><td colSpan={7} className="px-5 py-8 text-center text-[#8C7A66]">Memuat...</td></tr>
                ) : purchases.length === 0 ? (
                  <tr><td colSpan={7} className="px-5 py-8 text-center text-[#8C7A66]">Belum ada transaksi barang masuk.</td></tr>
                ) : purchases.map((p) => (
                  <tr key={p.id} className="hover:bg-[#FCF9F2]">
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-[#4A2B11]">{p.invoice_number}</td>
                    <td className="px-5 py-3.5 text-xs text-[#5D4935]">
                      {new Date(p.purchase_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-[#2C1A0B]">{p.supplier_name}</td>
                    <td className="px-5 py-3.5 text-center text-xs">
                      <span className="px-2 py-0.5 rounded-full bg-[#FAF6EC] font-semibold text-[#4A2B11]">
                        {p.item_count} Jenis ({Number(p.total_qty)} qty)
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#6B5744]">{p.created_by}</td>
                    <td className="px-5 py-3.5 text-right font-extrabold text-[#2C1A0B]">{formatRp(p.grand_total)}</td>
                    <td className="px-5 py-3.5 text-center">
                      <button
                        onClick={() => openDetail(p.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D8CEB8] hover:bg-[#FAF3E4] text-xs font-semibold text-[#4A2B11] cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" /> Detail
                      </button>
                    </td>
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
              <thead className="bg-[#FAF6EC] text-[#6B5744] text-xs uppercase tracking-wider">
                <tr>
                  <th className="text-left px-5 py-3 font-bold">Barang</th>
                  <th className="text-left px-5 py-3 font-bold">Pemasok</th>
                  <th className="text-left px-5 py-3 font-bold">Satuan</th>
                  <th className="text-right px-5 py-3 font-bold">Harga Terakhir</th>
                  <th className="text-right px-5 py-3 font-bold">Harga Termurah</th>
                  <th className="text-right px-5 py-3 font-bold">Rata-rata</th>
                  <th className="text-center px-5 py-3 font-bold">Terakhir Beli</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EAD9]">
                {loading ? (
                  <tr><td colSpan={7} className="px-5 py-8 text-center text-[#8C7A66]">Memuat...</td></tr>
                ) : comparisons.length === 0 ? (
                  <tr><td colSpan={7} className="px-5 py-8 text-center text-[#8C7A66]">Belum ada data perbandingan harga beli.</td></tr>
                ) : comparisons.map((c, idx) => {
                  const isCheapest = Number(c.last_price) === lowestByProduct[`${c.product_id}-${c.unit_id}`];
                  return (
                    <tr key={idx} className="hover:bg-[#FCF9F2]">
                      <td className="px-5 py-3.5">
                        <p className="font-bold text-[#2C1A0B]">{c.product_name}</p>
                        <p className="text-[11px] font-mono text-[#8C7A66]">{c.product_code}</p>
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-[#4A2B11]">{c.supplier_name}</td>
                      <td className="px-5 py-3.5 text-xs text-[#5D4935]">{c.unit_name}</td>
                      <td className="px-5 py-3.5 text-right">
                        <span className="font-extrabold text-[#2C1A0B]">{formatRp(c.last_price)}</span>
                        {isCheapest && (
                          <span className="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                            Termurah
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right text-xs text-emerald-700 font-semibold">{formatRp(c.min_price)}</td>
                      <td className="px-5 py-3.5 text-right text-xs text-[#6B5744]">{formatRp(c.avg_price)}</td>
                      <td className="px-5 py-3.5 text-center text-xs text-[#6B5744]">
                        {new Date(c.last_purchase_date).toLocaleDateString('id-ID')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Invoice Detail Modal */}
      {detailModal.open && detailModal.data && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xl w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 bg-[#4A2B11] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Detail Faktur Barang Masuk — {detailModal.data.invoice_number}</h3>
                <p className="text-xs text-[#E6D4B8]">{detailModal.data.supplier_name}</p>
              </div>
              <button onClick={() => setDetailModal({ open: false, data: null })}><X className="h-4 w-4" /></button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-3 gap-3 text-xs bg-[#FAF6EC] p-3.5 rounded-xl border border-[#EDE5D2]">
                <div>
                  <span className="text-[#8C7A66]">Tanggal Faktur</span>
                  <p className="font-bold text-[#2C1A0B]">{new Date(detailModal.data.purchase_date).toLocaleDateString('id-ID')}</p>
                </div>
                <div>
                  <span className="text-[#8C7A66]">Petugas Input</span>
                  <p className="font-bold text-[#2C1A0B]">{detailModal.data.created_by}</p>
                </div>
                <div>
                  <span className="text-[#8C7A66]">Grand Total</span>
                  <p className="font-extrabold text-[#4A2B11]">{formatRp(detailModal.data.grand_total)}</p>
                </div>
              </div>

              <div className="border border-[#EFE7D6] rounded-xl overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-[#FAF6EC] text-[#6B5744]">
                    <tr>
                      <th className="text-left px-4 py-2.5 font-bold">Barang</th>
                      <th className="text-right px-4 py-2.5 font-bold">Qty</th>
                      <th className="text-right px-4 py-2.5 font-bold">Harga Beli</th>
                      <th className="text-right px-4 py-2.5 font-bold">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1EAD9]">
                    {(detailModal.data.items || []).map((it) => (
                      <tr key={it.id}>
                        <td className="px-4 py-2.5 font-semibold text-[#2C1A0B]">{it.product_name}</td>
                        <td className="px-4 py-2.5 text-right">{Number(it.quantity)} {it.unit_name}</td>
                        <td className="px-4 py-2.5 text-right">{formatRp(it.purchase_price)}</td>
                        <td className="px-4 py-2.5 text-right font-bold">{formatRp(it.subtotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs pt-2">
                <div>
                  {detailModal.data.attachment_path && (
                    <a
                      href={`http://localhost:5001${detailModal.data.attachment_path}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAF6EC] border border-[#D8CEB8] font-semibold text-[#4A2B11] hover:bg-[#EFE7D6]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Lihat Scan Surat Jalan / Faktur
                    </a>
                  )}
                  {detailModal.data.notes && (
                    <p className="text-[#6B5744] mt-1">Catatan: {detailModal.data.notes}</p>
                  )}
                </div>
                <div className="text-right space-y-1">
                  <p className="text-[#6B5744]">Biaya Bongkar Muat: {formatRp(detailModal.data.shipping_cost)}</p>
                  <p className="text-[#6B5744]">PPN: {formatRp(detailModal.data.tax_amount)}</p>
                  <p className="text-sm font-extrabold text-[#4A2B11]">Total: {formatRp(detailModal.data.grand_total)}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
