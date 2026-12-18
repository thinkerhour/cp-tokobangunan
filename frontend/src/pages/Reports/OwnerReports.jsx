import { useEffect, useState, useCallback } from 'react';
import api from '../../api/axios';
import StockBadge from '../../components/StockBadge';
import toast from 'react-hot-toast';
import {
  FileDown,
  FileSpreadsheet,
  TrendingUp,
  DollarSign,
  Boxes,
  ShoppingBag,
  ShieldAlert,
} from 'lucide-react';

function formatRp(val) {
  return 'Rp ' + Number(val || 0).toLocaleString('id-ID');
}

export default function OwnerReports() {
  const [tab, setTab] = useState('profit'); // profit | purchases | stocks
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [categories, setCategories] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [repRes, catRes] = await Promise.all([
        api.get('/reports/owner-summary', {
          params: {
            start_date: startDate || undefined,
            end_date: endDate || undefined,
            category_id: categoryId || undefined,
          },
        }),
        api.get('/categories'),
      ]);
      setReport(repRes.data?.data);
      setCategories(catRes.data?.data || []);
    } catch {
      toast.error('Gagal memuat laporan Owner');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, categoryId]);

  useEffect(() => {
    load();
  }, [load]);

  const downloadFile = async (format) => {
    try {
      const res = await api.get(`/reports/export/${format}`, {
        params: {
          start_date: startDate || undefined,
          end_date: endDate || undefined,
          category_id: categoryId || undefined,
        },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = format === 'excel' ? 'Laporan-Owner-Sumber-Rezeki.xlsx' : 'Laporan-Owner-Sumber-Rezeki.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Laporan ${format.toUpperCase()} berhasil diunduh`);
    } catch {
      toast.error(`Gagal mengekspor laporan ${format.toUpperCase()}`);
    }
  };

  const s = report?.summary || {};

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-600 text-white text-[10px] font-bold uppercase mb-1">
            <ShieldAlert className="h-3 w-3" /> Akses Rahasia Owner
          </div>
          <h1 className="text-2xl font-extrabold text-[#2C1A0B]">Laporan Finansial Owner &amp; Analisis Margin</h1>
          <p className="text-sm text-[#6B5744]">
            Analisis laba kotor/margin per produk, ringkasan pembelian-penjualan, laporan stok, dan ekspor PDF/Excel.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => downloadFile('pdf')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#4A2B11] bg-white hover:bg-[#FAF6EC] text-[#4A2B11] text-xs font-bold cursor-pointer"
          >
            <FileDown className="h-4 w-4" /> Ekspor PDF
          </button>
          <button
            onClick={() => downloadFile('excel')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer shadow-sm"
          >
            <FileSpreadsheet className="h-4 w-4" /> Ekspor Excel (.xlsx)
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-[#E5DCC8] p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <div>
          <label className="block text-[10px] font-bold uppercase text-[#8C7A66] mb-1">Dari Tanggal</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-xs"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase text-[#8C7A66] mb-1">Sampai Tanggal</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-xs"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase text-[#8C7A66] mb-1">Kategori Barang</label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-xs"
          >
            <option value="">Semua Kategori</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <button
          type="button"
          onClick={() => { setStartDate(''); setEndDate(''); setCategoryId(''); }}
          className="py-2 px-3 rounded-xl border border-[#D8CEB8] bg-[#FAF6EC] hover:bg-[#EFE7D6] text-xs font-bold text-[#4A2B11] cursor-pointer"
        >
          Reset Periode
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5">
          <p className="text-xs font-bold uppercase text-[#8C7A66]">Total Omset Penjualan</p>
          <p className="text-2xl font-extrabold text-[#2C1A0B] mt-1">{formatRp(s.total_revenue)}</p>
          <p className="text-xs text-[#6B5744] mt-1">{s.total_sales_count || 0} transaksi selesai</p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5">
          <p className="text-xs font-bold uppercase text-[#8C7A66]">Total Modal / HPP</p>
          <p className="text-2xl font-extrabold text-[#5D4935] mt-1">{formatRp(s.total_cost)}</p>
          <p className="text-xs text-[#6B5744] mt-1">Pembelian pemasok: {formatRp(s.total_purchase_amount)}</p>
        </div>

        <div className="bg-white rounded-2xl border border-teal-200 p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase text-teal-700">Laba Kotor / Margin</p>
            <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 text-xs font-extrabold">
              {s.margin_percent || 0}%
            </span>
          </div>
          <p className="text-2xl font-extrabold text-teal-700 mt-1">{formatRp(s.total_profit)}</p>
          <p className="text-xs text-[#6B5744] mt-1">Selisih omset dikurangi HPP</p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5">
          <p className="text-xs font-bold uppercase text-[#8C7A66]">Estimasi Valuasi Aset Stok</p>
          <p className="text-2xl font-extrabold text-[#4A2B11] mt-1">{formatRp(s.total_inventory_valuation)}</p>
          <p className="text-xs text-[#6B5744] mt-1">{report?.stocks?.length || 0} jenis material aktif</p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setTab('profit')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
            tab === 'profit' ? 'bg-[#4A2B11] text-white' : 'bg-white border border-[#E5DCC8] text-[#5D4935]'
          }`}
        >
          <TrendingUp className="h-4 w-4" /> Analisis Keuntungan / Margin per Barang
        </button>
        <button
          onClick={() => setTab('purchases')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
            tab === 'purchases' ? 'bg-[#4A2B11] text-white' : 'bg-white border border-[#E5DCC8] text-[#5D4935]'
          }`}
        >
          <ShoppingBag className="h-4 w-4" /> Laporan Pembelian ({report?.purchases?.length || 0})
        </button>
        <button
          onClick={() => setTab('stocks')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
            tab === 'stocks' ? 'bg-[#4A2B11] text-white' : 'bg-white border border-[#E5DCC8] text-[#5D4935]'
          }`}
        >
          <Boxes className="h-4 w-4" /> Laporan Stok &amp; Valuasi ({report?.stocks?.length || 0})
        </button>
      </div>

      {/* Tables */}
      {loading ? (
        <div className="text-sm text-[#6B5744]">Menghitung laporan...</div>
      ) : tab === 'profit' ? (
        <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FAF6EC] text-[#6B5744] text-xs uppercase">
                <tr>
                  <th className="text-left px-5 py-3 font-bold">Barang / SKU</th>
                  <th className="text-right px-5 py-3 font-bold">Qty Terjual</th>
                  <th className="text-right px-5 py-3 font-bold">Total Omset</th>
                  <th className="text-right px-5 py-3 font-bold">Total Modal (HPP)</th>
                  <th className="text-right px-5 py-3 font-bold">Laba Kotor</th>
                  <th className="text-center px-5 py-3 font-bold">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EAD9]">
                {(report?.profitByProduct || []).length === 0 ? (
                  <tr><td colSpan={6} className="px-5 py-8 text-center text-[#8C7A66]">Belum ada penjualan pada periode ini.</td></tr>
                ) : report.profitByProduct.map((r, i) => {
                  const rev = Number(r.total_revenue || 0);
                  const prof = Number(r.total_profit || 0);
                  const pct = rev > 0 ? Math.round((prof / rev) * 1000) / 10 : 0;
                  return (
                    <tr key={i} className="hover:bg-[#FCF9F2]">
                      <td className="px-5 py-3.5">
                        <p className="font-bold text-[#2C1A0B]">{r.product_name}</p>
                        <p className="text-[11px] font-mono text-[#8C7A66]">{r.product_code} &bull; {r.category_name}</p>
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold">{Number(r.total_qty_sold)} {r.unit_name}</td>
                      <td className="px-5 py-3.5 text-right font-semibold">{formatRp(rev)}</td>
                      <td className="px-5 py-3.5 text-right text-[#6B5744]">{formatRp(r.total_cost)}</td>
                      <td className="px-5 py-3.5 text-right font-extrabold text-teal-700">{formatRp(prof)}</td>
                      <td className="px-5 py-3.5 text-center">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-50 text-teal-700">{pct}%</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'purchases' ? (
        <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FAF6EC] text-[#6B5744] text-xs uppercase">
                <tr>
                  <th className="text-left px-5 py-3 font-bold">No. Faktur</th>
                  <th className="text-left px-5 py-3 font-bold">Tanggal</th>
                  <th className="text-left px-5 py-3 font-bold">Pemasok</th>
                  <th className="text-left px-5 py-3 font-bold">Petugas</th>
                  <th className="text-right px-5 py-3 font-bold">Total Pembelian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EAD9]">
                {(report?.purchases || []).map((p) => (
                  <tr key={p.id} className="hover:bg-[#FCF9F2]">
                    <td className="px-5 py-3 font-mono text-xs font-bold text-[#4A2B11]">{p.invoice_number}</td>
                    <td className="px-5 py-3 text-xs">{new Date(p.purchase_date).toLocaleDateString('id-ID')}</td>
                    <td className="px-5 py-3 font-semibold">{p.supplier_name}</td>
                    <td className="px-5 py-3 text-xs text-[#6B5744]">{p.created_by}</td>
                    <td className="px-5 py-3 text-right font-extrabold text-[#2C1A0B]">{formatRp(p.grand_total)}</td>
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
                  <th className="text-left px-5 py-3 font-bold">Barang</th>
                  <th className="text-left px-5 py-3 font-bold">Kategori</th>
                  <th className="text-right px-5 py-3 font-bold">Stok</th>
                  <th className="text-right px-5 py-3 font-bold">Harga Beli Terakhir</th>
                  <th className="text-right px-5 py-3 font-bold">Nilai Aset</th>
                  <th className="text-center px-5 py-3 font-bold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EAD9]">
                {(report?.stocks || []).map((st) => (
                  <tr key={st.id} className="hover:bg-[#FCF9F2]">
                    <td className="px-5 py-3">
                      <p className="font-bold text-[#2C1A0B]">{st.name}</p>
                      <p className="text-[11px] font-mono text-[#8C7A66]">{st.code}</p>
                    </td>
                    <td className="px-5 py-3 text-xs">{st.category_name}</td>
                    <td className="px-5 py-3 text-right font-bold">{Number(st.stock)} {st.base_unit_name}</td>
                    <td className="px-5 py-3 text-right text-xs text-[#6B5744]">{formatRp(st.last_unit_cost)}</td>
                    <td className="px-5 py-3 text-right font-extrabold text-[#4A2B11]">
                      {formatRp(Math.round(Number(st.stock) * Number(st.last_unit_cost || 0)))}
                    </td>
                    <td className="px-5 py-3 text-center">
                      <StockBadge stock={st.stock} minStock={st.min_stock_alert} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
