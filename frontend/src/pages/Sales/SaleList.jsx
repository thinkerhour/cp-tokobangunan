import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import {
  Plus,
  Search,
  Eye,
  Pencil,
  XCircle,
  FileText,
  Banknote,
  Landmark,
  Receipt,
  Image as ImageIcon,
  RotateCcw,
  X,
} from 'lucide-react';

function formatRp(val) {
  return 'Rp ' + Number(val || 0).toLocaleString('id-ID');
}

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5001/api').replace(/\/api$/, '');

export default function SaleList() {
  const navigate = useNavigate();
  const [sales, setSales] = useState([]);
  const [summary, setSummary] = useState({
    completedCount: 0,
    canceledCount: 0,
    totalRevenue: 0,
    cashTotal: 0,
    cashCount: 0,
    transferTotal: 0,
    transferCount: 0,
  });
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [status, setStatus] = useState('');

  // Cancel modal
  const [cancelModal, setCancelModal] = useState({ open: false, sale: null });
  const [cancelReason, setCancelReason] = useState('');
  const [canceling, setCanceling] = useState(false);

  // Proof modal
  const [proofModal, setProofModal] = useState({ open: false, path: null, invoice: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/sales', {
        params: {
          search: search || undefined,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
          payment_method: paymentMethod || undefined,
          status: status || undefined,
        },
      });
      setSales(res.data?.data || []);
      if (res.data?.summary) setSummary(res.data.summary);
    } catch {
      toast.error('Gagal memuat riwayat penjualan');
    } finally {
      setLoading(false);
    }
  }, [search, startDate, endDate, paymentMethod, status]);

  useEffect(() => {
    load();
  }, [load]);

  const resetFilters = () => {
    setSearch('');
    setStartDate('');
    setEndDate('');
    setPaymentMethod('');
    setStatus('');
  };

  const handleOpenPdf = async (saleId) => {
    try {
      const res = await api.get(`/sales/${saleId}/invoice`, { responseType: 'blob' });
      const blobUrl = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      window.open(blobUrl, '_blank');
    } catch {
      toast.error('Gagal membuka nota PDF');
    }
  };

  const handleCancelSubmit = async (e) => {
    e.preventDefault();
    setCanceling(true);
    try {
      await api.post(`/sales/${cancelModal.sale.id}/cancel`, { reason: cancelReason });
      toast.success('Transaksi dibatalkan & stok barang telah dikembalikan');
      setCancelModal({ open: false, sale: null });
      setCancelReason('');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal membatalkan transaksi');
    } finally {
      setCanceling(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#2C1A0B]">Riwayat Penjualan &amp; Pembayaran</h1>
          <p className="text-sm text-[#6B5744]">
            Daftar transaksi kasir, verifikasi bukti transfer, koreksi, pembatalan, dan cetak nota PDF.
          </p>
        </div>
        <Link
          to="/pos"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#4A2B11] hover:bg-[#3B210C] text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="h-4 w-4" /> Buka Kasir (POS)
        </Link>
      </div>

      {/* 3 Summary Cards (matching Figma screenshot #2) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#8C7A66]">Total Penjualan Selesai</p>
            <p className="text-2xl font-extrabold text-[#2C1A0B] mt-1">{formatRp(summary.totalRevenue)}</p>
            <p className="text-xs text-[#6B5744] mt-1">
              {summary.completedCount} transaksi selesai &bull; {summary.canceledCount} dibatalkan
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-[#FAF3E4] text-[#4A2B11]">
            <Receipt className="h-6 w-6" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Transaksi Tunai</p>
            <p className="text-2xl font-extrabold text-[#2C1A0B] mt-1">{formatRp(summary.cashTotal)}</p>
            <p className="text-xs text-[#6B5744] mt-1">{summary.cashCount} pembayaran tunai</p>
          </div>
          <div className="p-3 rounded-2xl bg-emerald-50 text-emerald-700">
            <Banknote className="h-6 w-6" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-sky-700">Pembayaran Transfer Bank</p>
            <p className="text-2xl font-extrabold text-[#2C1A0B] mt-1">{formatRp(summary.transferTotal)}</p>
            <p className="text-xs text-[#6B5744] mt-1">{summary.transferCount} pembayaran transfer</p>
          </div>
          <div className="p-3 rounded-2xl bg-sky-50 text-sky-700">
            <Landmark className="h-6 w-6" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-[#E5DCC8] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
        <div className="lg:col-span-2">
          <label className="block text-[10px] font-bold uppercase text-[#8C7A66] mb-1">Pencarian</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C7A66]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="No. transaksi / pelanggan / kasir..."
              className="w-full pl-9 pr-3 py-2 border border-[#D8CEB8] rounded-xl text-xs"
            />
          </div>
        </div>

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
          <label className="block text-[10px] font-bold uppercase text-[#8C7A66] mb-1">Metode &amp; Status</label>
          <div className="flex gap-1.5">
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-1/2 px-2 py-2 border border-[#D8CEB8] rounded-xl text-xs"
            >
              <option value="">Metode</option>
              <option value="tunai">Tunai</option>
              <option value="transfer">Transfer</option>
            </select>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-1/2 px-2 py-2 border border-[#D8CEB8] rounded-xl text-xs"
            >
              <option value="">Status</option>
              <option value="completed">Selesai</option>
              <option value="canceled">Batal</option>
            </select>
          </div>
        </div>

        <div>
          <button
            type="button"
            onClick={resetFilters}
            className="w-full py-2 px-3 rounded-xl border border-[#D8CEB8] bg-[#FAF6EC] hover:bg-[#EFE7D6] text-xs font-bold text-[#4A2B11] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAF6EC] text-[#6B5744] text-xs uppercase tracking-wider">
              <tr>
                <th className="text-left px-5 py-3 font-bold">No. Transaksi</th>
                <th className="text-left px-5 py-3 font-bold">Waktu &amp; Kasir</th>
                <th className="text-left px-5 py-3 font-bold">Pelanggan</th>
                <th className="text-left px-5 py-3 font-bold">Pembayaran</th>
                <th className="text-right px-5 py-3 font-bold">Total Tagihan</th>
                <th className="text-center px-5 py-3 font-bold">Status</th>
                <th className="text-center px-5 py-3 font-bold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EAD9]">
              {loading ? (
                <tr><td colSpan={7} className="px-5 py-8 text-center text-[#8C7A66]">Memuat riwayat penjualan...</td></tr>
              ) : sales.length === 0 ? (
                <tr><td colSpan={7} className="px-5 py-8 text-center text-[#8C7A66]">Belum ada data transaksi penjualan.</td></tr>
              ) : (
                sales.map((s) => {
                  const isCanceled = s.status === 'canceled';
                  return (
                    <tr key={s.id} className="hover:bg-[#FCF9F2]">
                      <td className="px-5 py-3.5">
                        <Link
                          to={`/sales/${s.id}`}
                          className="font-mono text-xs font-extrabold text-[#4A2B11] hover:underline"
                        >
                          {s.invoice_number}
                        </Link>
                        <p className="text-[11px] text-[#8C7A66]">{s.item_count} item barang</p>
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <p className="font-semibold text-[#2C1A0B]">
                          {new Date(s.transaction_date).toLocaleString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                        <p className="text-[#8C7A66]">Kasir: {s.cashier_name || '-'}</p>
                      </td>
                      <td className="px-5 py-3.5 text-xs font-semibold text-[#2C1A0B]">
                        {s.customer_name || 'Pembeli Langsung'}
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        {s.payment_method ? (
                          <div className="space-y-1">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold text-[11px] uppercase ${
                                s.payment_method === 'transfer'
                                  ? 'bg-sky-50 text-sky-700 border border-sky-200'
                                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              }`}
                            >
                              {s.payment_method}
                            </span>
                            {s.transfer_proof_path && (
                              <button
                                type="button"
                                onClick={() =>
                                  setProofModal({
                                    open: true,
                                    path: s.transfer_proof_path,
                                    invoice: s.invoice_number,
                                  })
                                }
                                className="flex items-center gap-1 text-[11px] text-[#764A23] hover:underline cursor-pointer"
                              >
                                <ImageIcon className="h-3 w-3" /> Lihat Bukti
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-[#8C7A66]">-</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <p
                          className={`font-extrabold ${
                            isCanceled ? 'line-through text-[#8C7A66]' : 'text-[#2C1A0B]'
                          }`}
                        >
                          {formatRp(s.grand_total)}
                        </p>
                        {Number(s.discount_total) > 0 && (
                          <p className="text-[10px] text-red-600">Diskon: -{formatRp(s.discount_total)}</p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        {isCanceled ? (
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700 border border-red-200">
                            Dibatalkan
                          </span>
                        ) : (
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-50 text-teal-700 border border-teal-200">
                            Selesai
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => navigate(`/sales/${s.id}`)}
                            title="Detail Transaksi"
                            className="p-1.5 text-[#4A2B11] hover:bg-[#FAF3E4] rounded-lg cursor-pointer"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleOpenPdf(s.id)}
                            title="Cetak / Unduh Nota PDF"
                            className="p-1.5 text-teal-700 hover:bg-teal-50 rounded-lg cursor-pointer"
                          >
                            <FileText className="h-4 w-4" />
                          </button>
                          {!isCanceled && (
                            <>
                              <button
                                onClick={() => navigate(`/sales/${s.id}/edit`)}
                                title="Koreksi / Edit Transaksi"
                                className="p-1.5 text-amber-700 hover:bg-amber-50 rounded-lg cursor-pointer"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => setCancelModal({ open: true, sale: s })}
                                title="Batalkan Transaksi"
                                className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                              >
                                <XCircle className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Cancel Confirmation Modal */}
      {cancelModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 bg-red-700 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Batalkan Transaksi {cancelModal.sale?.invoice_number}</h3>
              <button onClick={() => setCancelModal({ open: false, sale: null })}><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={handleCancelSubmit} className="p-6 space-y-4">
              <p className="text-xs text-[#5D4935]">
                Pembatalan akan mengembalikan seluruh stok barang dalam transaksi ini ke gudang secara otomatis dan dicatat dalam log audit.
              </p>
              <div>
                <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Alasan Pembatalan</label>
                <input
                  required
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Cth: Pelanggan salah pesan ukuran / batal beli"
                  className="w-full px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCancelModal({ open: false, sale: null })}
                  className="px-4 py-2 rounded-xl border border-[#D8CEB8] text-sm font-semibold"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  disabled={canceling}
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {canceling ? 'Membatalkan...' : 'Ya, Batalkan & Kembalikan Stok'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Transfer Proof Viewer Modal */}
      {proofModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 bg-[#4A2B11] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Bukti Transfer — {proofModal.invoice}</h3>
              <button onClick={() => setProofModal({ open: false, path: null, invoice: '' })}><X className="h-4 w-4" /></button>
            </div>
            <div className="p-5 flex flex-col items-center gap-3">
              {proofModal.path?.toLowerCase().endsWith('.pdf') ? (
                <a
                  href={`${API_ORIGIN}${proofModal.path}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2 rounded-xl bg-[#4A2B11] text-white text-sm font-semibold"
                >
                  Buka Berkas Bukti (PDF)
                </a>
              ) : (
                <img
                  src={`${API_ORIGIN}${proofModal.path}`}
                  alt="Bukti Transfer"
                  className="max-h-[65vh] rounded-xl border border-[#E5DCC8] object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
