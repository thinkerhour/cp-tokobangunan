import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  FileText,
  Pencil,
  XCircle,
  Upload,
  Printer,
  CheckCircle2,
  ExternalLink,
  X,
} from 'lucide-react';

function formatRp(val) {
  return 'Rp ' + Number(val || 0).toLocaleString('id-ID');
}

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5001/api').replace(/\/api$/, '');

export default function SaleDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [sale, setSale] = useState(null);
  const [loading, setLoading] = useState(true);

  // Proof upload
  const [proofFile, setProofFile] = useState(null);
  const [uploadingProof, setUploadingProof] = useState(false);

  // Cancel modal
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [canceling, setCanceling] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get(`/sales/${id}`);
      setSale(res.data?.data);
    } catch {
      toast.error('Gagal memuat detail transaksi');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleOpenPdf = async () => {
    try {
      const res = await api.get(`/sales/${id}/invoice`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      window.open(url, '_blank');
    } catch {
      toast.error('Gagal menghasilkan nota PDF');
    }
  };

  const handleUploadProof = async (e) => {
    e.preventDefault();
    if (!proofFile) return;
    setUploadingProof(true);
    try {
      const fd = new FormData();
      fd.append('sale_id', id);
      fd.append('payment_method', 'transfer');
      fd.append('amount_paid', String(sale.grand_total));
      fd.append('change_amount', '0');
      fd.append('transfer_proof', proofFile);
      await api.post('/payments', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Bukti transfer berhasil diunggah');
      setProofFile(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal mengunggah bukti');
    } finally {
      setUploadingProof(false);
    }
  };

  const handleCancel = async (e) => {
    e.preventDefault();
    setCanceling(true);
    try {
      await api.post(`/sales/${id}/cancel`, { reason: cancelReason });
      toast.success('Transaksi dibatalkan & stok dikembalikan');
      setCancelOpen(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal membatalkan transaksi');
    } finally {
      setCanceling(false);
    }
  };

  if (loading) return <div className="text-sm text-[#6B5744]">Memuat detail transaksi...</div>;
  if (!sale) return <div className="text-red-600 font-semibold">Transaksi tidak ditemukan.</div>;

  const isCanceled = sale.status === 'canceled';
  const latestPayment = sale.payments?.[0] || null;

  return (
    <div className="max-w-4xl space-y-5">
      {/* Action Header (hidden when printing) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/sales')}
            className="p-2 bg-white border border-[#E5DCC8] hover:bg-[#FAF6EC] rounded-xl cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5 text-[#4A2B11]" />
          </button>
          <div>
            <h1 className="text-2xl font-extrabold text-[#2C1A0B]">Detail Transaksi {sale.invoice_number}</h1>
            <p className="text-xs text-[#6B5744]">
              {new Date(sale.transaction_date).toLocaleString('id-ID')} &bull; Kasir: {sale.cashier_name}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleOpenPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#4A2B11] hover:bg-[#3B210C] text-white text-xs font-bold cursor-pointer"
          >
            <FileText className="h-4 w-4" /> Unduh Nota PDF
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D8CEB8] bg-white hover:bg-[#FAF6EC] text-xs font-bold text-[#4A2B11] cursor-pointer"
          >
            <Printer className="h-4 w-4" /> Cetak Struk
          </button>
          {!isCanceled && (
            <>
              <Link
                to={`/sales/${id}/edit`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
              >
                <Pencil className="h-3.5 w-3.5" /> Koreksi
              </Link>
              <button
                onClick={() => setCancelOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
              >
                <XCircle className="h-3.5 w-3.5" /> Batalkan
              </button>
            </>
          )}
        </div>
      </div>

      {/* Printable Invoice Card */}
      <div className="bg-white rounded-2xl border border-[#E5DCC8] p-6 space-y-5 shadow-xs print:border-0 print:shadow-none">
        <div className="flex items-start justify-between border-b border-[#EFE7D6] pb-4">
          <div>
            <h2 className="text-lg font-extrabold text-[#4A2B11]">TOKO BANGUNAN SUMBER REZEKI</h2>
            <p className="text-xs text-[#6B5744]">Jl. Raya Logistik No. 48, Area Gudang Utama &bull; Telp (021) 884-9120</p>
          </div>
          <div className="text-right">
            <span
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold ${
                isCanceled ? 'bg-red-100 text-red-700' : 'bg-teal-50 text-teal-700'
              }`}
            >
              {isCanceled ? <XCircle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              {isCanceled ? 'DIBATALKAN' : 'SELESAI / LUNAS'}
            </span>
            <p className="font-mono text-xs font-bold text-[#2C1A0B] mt-1">{sale.invoice_number}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs bg-[#FAF8F3] p-4 rounded-xl border border-[#EDE5D2]">
          <div>
            <p className="text-[#8C7A66]">Pelanggan</p>
            <p className="font-bold text-[#2C1A0B] mt-0.5">{sale.customer_name || 'Pembeli Langsung (Umum)'}</p>
            {sale.customer_phone && <p className="text-[#6B5744]">{sale.customer_phone}</p>}
          </div>
          <div>
            <p className="text-[#8C7A66]">Kasir Bertugas</p>
            <p className="font-bold text-[#2C1A0B] mt-0.5">{sale.cashier_name || '-'}</p>
          </div>
          <div>
            <p className="text-[#8C7A66]">Tanggal Transaksi</p>
            <p className="font-bold text-[#2C1A0B] mt-0.5">{new Date(sale.transaction_date).toLocaleString('id-ID')}</p>
          </div>
        </div>

        {/* Items Table */}
        <div className="border border-[#EFE7D6] rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-[#FAF6EC] text-[#6B5744] text-xs uppercase">
              <tr>
                <th className="text-left px-4 py-2.5 font-bold">Barang / Material</th>
                <th className="text-right px-4 py-2.5 font-bold">Qty</th>
                <th className="text-right px-4 py-2.5 font-bold">Harga Satuan</th>
                <th className="text-right px-4 py-2.5 font-bold">Diskon Item</th>
                <th className="text-right px-4 py-2.5 font-bold">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EAD9]">
              {(sale.items || []).map((it) => (
                <tr key={it.id}>
                  <td className="px-4 py-3">
                    <p className="font-bold text-[#2C1A0B]">{it.product_name}</p>
                    <p className="text-[11px] font-mono text-[#8C7A66]">{it.product_code}</p>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold">
                    {Number(it.quantity)} {it.unit_name}
                  </td>
                  <td className="px-4 py-3 text-right">{formatRp(it.unit_price)}</td>
                  <td className="px-4 py-3 text-right text-red-600">
                    {Number(it.discount_item) > 0 ? `-${formatRp(it.discount_item)}` : '-'}
                  </td>
                  <td className="px-4 py-3 text-right font-extrabold text-[#2C1A0B]">{formatRp(it.subtotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals & Payment Summary */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="p-4 rounded-xl bg-[#FAF8F3] border border-[#EDE5D2] space-y-2 text-xs">
            <h3 className="font-bold text-[#2C1A0B]">Informasi Pembayaran</h3>
            {latestPayment ? (
              <>
                <p>
                  Metode: <span className="font-bold uppercase text-[#4A2B11]">{latestPayment.payment_method}</span>
                </p>
                <p>Nominal Dibayar: <span className="font-bold">{formatRp(latestPayment.amount_paid)}</span></p>
                {latestPayment.payment_method === 'tunai' && (
                  <p>Kembalian: <span className="font-bold text-teal-700">{formatRp(latestPayment.change_amount)}</span></p>
                )}
                {latestPayment.transfer_proof_path && (
                  <div className="pt-1 print:hidden">
                    <a
                      href={`${API_ORIGIN}${latestPayment.transfer_proof_path}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#764A23] hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Lihat Bukti Transfer Terunggah
                    </a>
                  </div>
                )}
              </>
            ) : (
              <p className="text-[#8C7A66]">Belum ada catatan pembayaran.</p>
            )}
            {sale.notes && <p className="text-[#6B5744] pt-1 border-t border-[#EFE7D6]">Catatan: {sale.notes}</p>}
          </div>

          <div className="p-4 rounded-xl bg-[#FAF6EC] border border-[#EDE5D2] space-y-1.5 text-sm">
            <div className="flex justify-between text-xs text-[#6B5744]">
              <span>Subtotal Kotor</span>
              <span className="font-semibold text-[#2C1A0B]">{formatRp(sale.subtotal)}</span>
            </div>
            <div className="flex justify-between text-xs text-red-600">
              <span>Total Diskon</span>
              <span className="font-semibold">-{formatRp(sale.discount_total)}</span>
            </div>
            <div className="pt-2 border-t border-[#E5DCC8] flex justify-between items-center">
              <span className="font-extrabold text-[#2C1A0B]">GRAND TOTAL</span>
              <span className="text-2xl font-extrabold text-[#4A2B11]">{formatRp(sale.grand_total)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Upload Transfer Proof Card (if not canceled) */}
      {!isCanceled && (
        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5 print:hidden">
          <h3 className="text-sm font-bold text-[#2C1A0B] mb-2">Unggah / Tambah Bukti Transfer Pembayaran</h3>
          <form onSubmit={handleUploadProof} className="flex flex-col sm:flex-row gap-3 items-center">
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={(e) => setProofFile(e.target.files?.[0] || null)}
              className="flex-1 w-full text-xs text-[#5D4935] file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#FAF3E4] file:text-[#4A2B11] border border-[#D8CEB8] rounded-xl p-1"
            />
            <button
              type="submit"
              disabled={!proofFile || uploadingProof}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#4A2B11] hover:bg-[#3B210C] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              {uploadingProof ? 'Mengunggah...' : 'Unggah Bukti'}
            </button>
          </form>
        </div>
      )}

      {/* Cancel Modal */}
      {cancelOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 print:hidden">
          <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 bg-red-700 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Batalkan Transaksi {sale.invoice_number}</h3>
              <button onClick={() => setCancelOpen(false)}><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={handleCancel} className="p-6 space-y-4">
              <p className="text-xs text-[#5D4935]">
                Seluruh stok barang yang terjual pada transaksi ini akan dikembalikan ke gudang.
              </p>
              <input
                required
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Masukkan alasan pembatalan..."
                className="w-full px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-sm"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setCancelOpen(false)} className="px-4 py-2 rounded-xl border border-[#D8CEB8] text-sm font-semibold">Tutup</button>
                <button type="submit" disabled={canceling} className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold cursor-pointer">
                  {canceling ? 'Membatalkan...' : 'Konfirmasi Batalkan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
