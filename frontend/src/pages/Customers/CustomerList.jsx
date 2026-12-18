import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import ConfirmModal from '../../components/ConfirmModal';
import toast from 'react-hot-toast';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Eye,
  Award,
  Users,
  Wallet,
  Gift,
  Phone,
  X,
} from 'lucide-react';

function formatRp(val) {
  return 'Rp ' + Number(val || 0).toLocaleString('id-ID');
}

export default function CustomerList() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modal, setModal] = useState({ open: false, item: null });
  const [form, setForm] = useState({
    code: '',
    name: '',
    phone: '',
    address: '',
    default_discount_percent: 0,
  });
  const [delModal, setDelModal] = useState({ open: false, id: null, name: '' });
  const [detailModal, setDetailModal] = useState({ open: false, data: null });

  const load = useCallback(async () => {
    try {
      const res = await api.get('/customers', { params: { search } });
      setCustomers(res.data?.data || []);
    } catch {
      toast.error('Gagal memuat data pelanggan');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  const openModal = (item = null) => {
    setModal({ open: true, item });
    setForm(
      item
        ? {
            code: item.code,
            name: item.name,
            phone: item.phone || '',
            address: item.address || '',
            default_discount_percent: item.default_discount_percent || 0,
          }
        : {
            code: `CST-${String(Date.now()).slice(-4)}`,
            name: '',
            phone: '',
            address: '',
            default_discount_percent: 0,
          }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (modal.item) {
        await api.put(`/customers/${modal.item.id}`, form);
        toast.success('Data pelanggan diperbarui');
      } else {
        await api.post('/customers', form);
        toast.success('Pelanggan setia ditambahkan');
      }
      setModal({ open: false, item: null });
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menyimpan pelanggan');
    }
  };

  const openDetail = async (id) => {
    try {
      const res = await api.get(`/customers/${id}`);
      setDetailModal({ open: true, data: res.data?.data });
    } catch {
      toast.error('Gagal memuat riwayat pelanggan');
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/customers/${delModal.id}`);
      toast.success('Pelanggan dihapus');
      setDelModal({ open: false, id: null, name: '' });
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menghapus pelanggan');
    }
  };

  const totalSpentAll = customers.reduce((sum, c) => sum + Number(c.total_spent || 0), 0);
  const totalDiscountAll = customers.reduce((sum, c) => sum + Number(c.total_discount_given || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#2C1A0B]">Pelanggan Setia &amp; Reward</h1>
          <p className="text-sm text-[#6B5744]">
            Kelola kontraktor/tukang/pelanggan tetap, poin reward, dan diskon otomatis saat transaksi di kasir.
          </p>
        </div>
        <button
          onClick={() => openModal()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#4A2B11] hover:bg-[#3B210C] text-white text-sm font-semibold shadow-sm cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Tambah Pelanggan Baru
        </button>
      </div>

      {/* Summary Cards (matching Figma screenshot 4) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase text-[#8C7A66]">Total Pelanggan Terdaftar</p>
            <p className="text-3xl font-extrabold text-[#2C1A0B] mt-1">{customers.length} <span className="text-sm font-semibold">Mitra</span></p>
          </div>
          <div className="p-3 rounded-2xl bg-[#FAF3E4] text-[#4A2B11]"><Users className="h-6 w-6" /></div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase text-[#8C7A66]">Akumulasi Belanja Mitra</p>
            <p className="text-2xl font-extrabold text-[#2C1A0B] mt-1">{formatRp(totalSpentAll)}</p>
          </div>
          <div className="p-3 rounded-2xl bg-teal-50 text-teal-700"><Wallet className="h-6 w-6" /></div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase text-[#8C7A66]">Total Diskon / Reward Diberikan</p>
            <p className="text-2xl font-extrabold text-[#4A2B11] mt-1">{formatRp(totalDiscountAll)}</p>
          </div>
          <div className="p-3 rounded-2xl bg-amber-50 text-amber-700"><Gift className="h-6 w-6" /></div>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white rounded-2xl border border-[#E5DCC8] p-4">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C7A66]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode, nama pelanggan/kontraktor, atau nomor telepon..."
            className="w-full pl-10 pr-4 py-2 border border-[#D8CEB8] rounded-xl text-sm"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAF6EC] text-[#6B5744] text-xs uppercase">
              <tr>
                <th className="text-left px-5 py-3 font-bold">Kode &amp; Nama Pelanggan</th>
                <th className="text-left px-5 py-3 font-bold">Kontak</th>
                <th className="text-center px-5 py-3 font-bold">Tier &amp; Poin</th>
                <th className="text-center px-5 py-3 font-bold">Diskon Default</th>
                <th className="text-right px-5 py-3 font-bold">Total Belanja</th>
                <th className="text-center px-5 py-3 font-bold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EAD9]">
              {loading ? (
                <tr><td colSpan={6} className="px-5 py-8 text-center text-[#8C7A66]">Memuat...</td></tr>
              ) : customers.length === 0 ? (
                <tr><td colSpan={6} className="px-5 py-8 text-center text-[#8C7A66]">Belum ada data pelanggan.</td></tr>
              ) : customers.map((c) => (
                <tr key={c.id} className="hover:bg-[#FCF9F2]">
                  <td className="px-5 py-3.5">
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#FAF3E4] text-[#6B5744]">
                      {c.code}
                    </span>
                    <p className="font-bold text-[#2C1A0B] mt-1">{c.name}</p>
                    {c.address && <p className="text-xs text-[#8C7A66]">{c.address}</p>}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-[#5D4935]">
                    <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" /> {c.phone || '-'}</span>
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      c.loyalty_badge === 'gold'
                        ? 'bg-amber-100 text-amber-800'
                        : c.loyalty_badge === 'silver'
                        ? 'bg-slate-100 text-slate-700'
                        : 'bg-[#FAF3E4] text-[#5D3818]'
                    }`}>
                      <Award className="h-3 w-3" /> {c.loyalty_tier}
                    </span>
                    <p className="text-[11px] text-[#6B5744] mt-0.5 font-semibold">{c.reward_points} Poin</p>
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 font-bold text-xs">
                      {Number(c.default_discount_percent || 0)}%
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <p className="font-extrabold text-[#2C1A0B]">{formatRp(c.total_spent)}</p>
                    <p className="text-[11px] text-[#8C7A66]">{c.total_transactions} transaksi</p>
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <button onClick={() => openDetail(c.id)} className="p-1.5 text-[#4A2B11] hover:bg-[#FAF3E4] rounded-lg cursor-pointer">
                        <Eye className="h-4 w-4" />
                      </button>
                      <button onClick={() => openModal(c)} className="p-1.5 text-amber-700 hover:bg-amber-50 rounded-lg cursor-pointer">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => setDelModal({ open: true, id: c.id, name: c.name })} className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {modal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 bg-[#4A2B11] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">{modal.item ? 'Edit Pelanggan Setia' : 'Tambah Pelanggan Baru'}</h3>
              <button onClick={() => setModal({ open: false, item: null })}><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Kode Pelanggan *</label>
                  <input
                    required
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-sm uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Diskon Reward (%)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="50"
                    value={form.default_discount_percent}
                    onChange={(e) => setForm({ ...form, default_discount_percent: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Nama Lengkap / Mitra / CV *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Cth. Pak Joko (Mandor Jaya)"
                  className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">No. Telepon / WhatsApp</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="0812..."
                  className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Alamat Proyek / Domisili</label>
                <textarea
                  rows={2}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModal({ open: false, item: null })} className="px-4 py-2 rounded-xl border border-[#D8CEB8] text-sm font-semibold">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#4A2B11] text-white text-sm font-semibold cursor-pointer">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer Detail History Modal */}
      {detailModal.open && detailModal.data && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xl w-full max-w-lg overflow-hidden max-h-[85vh] flex flex-col">
            <div className="px-6 py-4 bg-[#4A2B11] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">{detailModal.data.name}</h3>
                <p className="text-xs text-[#E6D4B8]">{detailModal.data.loyalty_tier} &bull; {detailModal.data.reward_points} Poin Reward</p>
              </div>
              <button onClick={() => setDetailModal({ open: false, data: null })}><X className="h-4 w-4" /></button>
            </div>
            <div className="p-5 overflow-y-auto space-y-3">
              <div className="p-3 rounded-xl bg-[#FAF6EC] flex justify-between text-xs">
                <span>Total Akumulasi Belanja:</span>
                <span className="font-extrabold text-[#4A2B11]">{formatRp(detailModal.data.total_spent)}</span>
              </div>
              <h4 className="text-xs font-bold uppercase text-[#8C7A66]">Riwayat Transaksi Terakhir</h4>
              {(detailModal.data.sales_history || []).length === 0 ? (
                <p className="text-xs text-[#8C7A66]">Belum ada riwayat transaksi.</p>
              ) : (
                <div className="divide-y divide-[#F1EAD9] border border-[#EFE7D6] rounded-xl">
                  {detailModal.data.sales_history.map((sh) => (
                    <div key={sh.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <Link to={`/sales/${sh.id}`} className="font-mono font-bold text-[#4A2B11] hover:underline">
                          {sh.invoice_number}
                        </Link>
                        <p className="text-[#8C7A66]">{new Date(sh.transaction_date).toLocaleDateString('id-ID')}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-[#2C1A0B]">{formatRp(sh.grand_total)}</p>
                        <span className={`text-[10px] font-bold ${sh.status === 'canceled' ? 'text-red-600' : 'text-teal-700'}`}>
                          {sh.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={delModal.open}
        onClose={() => setDelModal({ open: false, id: null, name: '' })}
        onConfirm={handleDelete}
        title="Hapus Pelanggan"
        message={`Yakin ingin menghapus pelanggan "${delModal.name}"?`}
      />
    </div>
  );
}
