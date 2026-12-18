import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { Calendar, Banknote, Landmark, ReceiptText, Printer, Users } from 'lucide-react';

function formatRp(val) {
  return 'Rp ' + Number(val || 0).toLocaleString('id-ID');
}

export default function SalesRecap() {
  const [mode, setMode] = useState('daily'); // daily | monthly | yearly
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/reports/recap', {
        params: { mode, date, year, month },
      });
      setData(res.data?.data);
    } catch {
      toast.error('Gagal memuat rekapitulasi penjualan');
    } finally {
      setLoading(false);
    }
  }, [mode, date, year, month]);

  useEffect(() => {
    load();
  }, [load]);

  const summary = data?.summary || {
    total_transactions: 0,
    total_revenue: 0,
    total_discount: 0,
    cash_total: 0,
    cash_count: 0,
    transfer_total: 0,
    transfer_count: 0,
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-extrabold text-[#2C1A0B]">Rekapitulasi Penjualan &amp; Jurnal Harian</h1>
          <p className="text-sm text-[#6B5744]">
            Rekap penjualan harian, bulanan, tahunan, pencocokan omset tunai/transfer, dan tutup kasir.
          </p>
        </div>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#D8CEB8] bg-white hover:bg-[#FAF6EC] text-sm font-semibold text-[#4A2B11] cursor-pointer"
        >
          <Printer className="h-4 w-4" /> Cetak Rekap / Tutup Kasir
        </button>
      </div>

      {/* Period Switcher */}
      <div className="bg-white rounded-2xl border border-[#E5DCC8] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 print:hidden">
        <div className="flex items-center gap-2">
          {[
            { key: 'daily', label: 'Rekap Harian & Tutup Kasir' },
            { key: 'monthly', label: 'Rekap Bulanan' },
            { key: 'yearly', label: 'Rekap Tahunan' },
          ].map((m) => (
            <button
              key={m.key}
              onClick={() => setMode(m.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                mode === m.key ? 'bg-[#4A2B11] text-white' : 'bg-[#FAF6EC] text-[#5D4935] hover:bg-[#EFE7D6]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-[#8C7A66]" />
          {mode === 'daily' && (
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="px-3 py-1.5 border border-[#D8CEB8] rounded-xl text-xs font-semibold"
            />
          )}
          {mode === 'monthly' && (
            <>
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="px-3 py-1.5 border border-[#D8CEB8] rounded-xl text-xs font-semibold"
              >
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {new Date(2026, i, 1).toLocaleDateString('id-ID', { month: 'long' })}
                  </option>
                ))}
              </select>
              <input
                type="number"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-24 px-3 py-1.5 border border-[#D8CEB8] rounded-xl text-xs font-semibold"
              />
            </>
          )}
          {mode === 'yearly' && (
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="w-28 px-3 py-1.5 border border-[#D8CEB8] rounded-xl text-xs font-semibold"
            />
          )}
        </div>
      </div>

      {/* 3 Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase text-[#8C7A66]">Total Omset Penjualan</p>
            <p className="text-2xl font-extrabold text-[#2C1A0B] mt-1">{formatRp(summary.total_revenue)}</p>
            <p className="text-xs text-[#6B5744] mt-1">
              {summary.total_transactions} transaksi &bull; Diskon: {formatRp(summary.total_discount)}
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-[#FAF3E4] text-[#4A2B11]"><ReceiptText className="h-6 w-6" /></div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase text-emerald-700">Total Penerimaan Tunai (Laci Kasir)</p>
            <p className="text-2xl font-extrabold text-emerald-800 mt-1">{formatRp(summary.cash_total)}</p>
            <p className="text-xs text-[#6B5744] mt-1">{summary.cash_count} transaksi tunai</p>
          </div>
          <div className="p-3 rounded-2xl bg-emerald-50 text-emerald-700"><Banknote className="h-6 w-6" /></div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase text-sky-700">Total Penerimaan Transfer Bank</p>
            <p className="text-2xl font-extrabold text-sky-800 mt-1">{formatRp(summary.transfer_total)}</p>
            <p className="text-xs text-[#6B5744] mt-1">{summary.transfer_count} transaksi transfer</p>
          </div>
          <div className="p-3 rounded-2xl bg-sky-50 text-sky-700"><Landmark className="h-6 w-6" /></div>
        </div>
      </div>

      {/* Rekap per Kasir (Tutup Kasir) */}
      {(data?.byCashier || []).length > 0 && (
        <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#EFE7D6] flex items-center gap-2 font-bold text-sm text-[#2C1A0B]">
            <Users className="h-4 w-4 text-[#4A2B11]" />
            <span>Rekapitulasi Penerimaan per Kasir</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FAF6EC] text-[#6B5744] text-xs uppercase">
                <tr>
                  <th className="text-left px-5 py-2.5 font-bold">Petugas / Kasir</th>
                  <th className="text-center px-5 py-2.5 font-bold">Jumlah Nota</th>
                  <th className="text-right px-5 py-2.5 font-bold">Tunai</th>
                  <th className="text-right px-5 py-2.5 font-bold">Transfer</th>
                  <th className="text-right px-5 py-2.5 font-bold">Total Disetor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EAD9]">
                {data.byCashier.map((c, idx) => (
                  <tr key={idx}>
                    <td className="px-5 py-3 font-bold text-[#2C1A0B]">{c.cashier_name}</td>
                    <td className="px-5 py-3 text-center">{c.tx_count}</td>
                    <td className="px-5 py-3 text-right">{formatRp(c.cash_total)}</td>
                    <td className="px-5 py-3 text-right">{formatRp(c.transfer_total)}</td>
                    <td className="px-5 py-3 text-right font-extrabold text-[#4A2B11]">{formatRp(c.grand_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Jurnal Harian / Daftar Nota */}
      <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#EFE7D6] font-bold text-sm text-[#2C1A0B]">
          Jurnal Transaksi Penjualan ({data?.journal?.length || 0} Nota)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAF6EC] text-[#6B5744] text-xs uppercase">
              <tr>
                <th className="text-left px-5 py-3 font-bold">No. Nota</th>
                <th className="text-left px-5 py-3 font-bold">Waktu</th>
                <th className="text-left px-5 py-3 font-bold">Pelanggan</th>
                <th className="text-left px-5 py-3 font-bold">Kasir</th>
                <th className="text-center px-5 py-3 font-bold">Metode</th>
                <th className="text-right px-5 py-3 font-bold">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EAD9]">
              {loading ? (
                <tr><td colSpan={6} className="px-5 py-8 text-center text-[#8C7A66]">Memuat jurnal...</td></tr>
              ) : (data?.journal || []).length === 0 ? (
                <tr><td colSpan={6} className="px-5 py-8 text-center text-[#8C7A66]">Tidak ada transaksi selesai pada periode ini.</td></tr>
              ) : data.journal.map((j) => (
                <tr key={j.id} className="hover:bg-[#FCF9F2]">
                  <td className="px-5 py-3 font-mono text-xs font-bold">
                    <Link to={`/sales/${j.id}`} className="text-[#4A2B11] hover:underline">
                      {j.invoice_number}
                    </Link>
                  </td>
                  <td className="px-5 py-3 text-xs text-[#6B5744]">
                    {new Date(j.transaction_date).toLocaleString('id-ID')}
                  </td>
                  <td className="px-5 py-3 text-xs font-semibold">{j.customer_name || 'Pembeli Langsung'}</td>
                  <td className="px-5 py-3 text-xs text-[#6B5744]">{j.cashier_name}</td>
                  <td className="px-5 py-3 text-center">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                      j.payment_method === 'transfer' ? 'bg-sky-50 text-sky-700' : 'bg-emerald-50 text-emerald-700'
                    }`}>
                      {j.payment_method || 'tunai'}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right font-extrabold text-[#2C1A0B]">{formatRp(j.grand_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
