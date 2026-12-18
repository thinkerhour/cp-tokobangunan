import { useEffect, useState, useCallback } from 'react';
import api from '../../api/axios';
import ConfirmModal from '../../components/ConfirmModal';
import toast from 'react-hot-toast';
import { Plus, Search, Pencil, Trash2, X, Truck, Phone, MapPin } from 'lucide-react';

function formatRp(val) {
  return 'Rp ' + Number(val || 0).toLocaleString('id-ID');
}

export default function SupplierList() {
  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modal, setModal] = useState({ open: false, item: null });
  const [form, setForm] = useState({ code: '', name: '', contact_person: '', phone: '', address: '' });
  const [delModal, setDelModal] = useState({ open: false, id: null, name: '' });

  const load = useCallback(async () => {
    try {
      const res = await api.get('/suppliers', { params: { search } });
      setSuppliers(res.data?.data || []);
    } catch {
      toast.error('Gagal memuat data pemasok');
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
            contact_person: item.contact_person || '',
            phone: item.phone || '',
            address: item.address || '',
          }
        : { code: '', name: '', contact_person: '', phone: '', address: '' }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (modal.item) {
        await api.put(`/suppliers/${modal.item.id}`, form);
        toast.success('Data pemasok diperbarui');
      } else {
        await api.post('/suppliers', form);
        toast.success('Pemasok baru ditambahkan');
      }
      setModal({ open: false, item: null });
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menyimpan pemasok');
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/suppliers/${delModal.id}`);
      toast.success('Pemasok dinonaktifkan');
      setDelModal({ open: false, id: null, name: '' });
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menghapus pemasok');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#2C1A0B]">Daftar Pemasok Resmi (Supplier)</h1>
          <p className="text-sm text-[#6B5744]">
            Kelola kontak pemasok, riwayat pengadaan, dan alamat pengiriman pabrik/distributor.
          </p>
        </div>
        <button
          onClick={() => openModal()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#4A2B11] hover:bg-[#3B210C] text-white text-sm font-semibold shadow-sm cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Tambah Pemasok
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-[#E5DCC8] p-4">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C7A66]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode, nama pemasok, sales/PIC, atau telepon..."
            className="w-full pl-10 pr-4 py-2 border border-[#D8CEB8] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4A2B11]"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAF6EC] text-[#6B5744] text-xs uppercase tracking-wider">
              <tr>
                <th className="text-left px-5 py-3 font-bold">Kode</th>
                <th className="text-left px-5 py-3 font-bold">Nama Pemasok / Distributor</th>
                <th className="text-left px-5 py-3 font-bold">Kontak &amp; PIC</th>
                <th className="text-left px-5 py-3 font-bold">Alamat Gudang</th>
                <th className="text-right px-5 py-3 font-bold">Total Transaksi</th>
                <th className="text-center px-5 py-3 font-bold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EAD9]">
              {loading ? (
                <tr><td colSpan={6} className="px-5 py-8 text-center text-[#8C7A66]">Memuat...</td></tr>
              ) : suppliers.length === 0 ? (
                <tr><td colSpan={6} className="px-5 py-8 text-center text-[#8C7A66]">Tidak ada data pemasok.</td></tr>
              ) : suppliers.map((s) => (
                <tr key={s.id} className="hover:bg-[#FCF9F2]">
                  <td className="px-5 py-3.5 font-mono text-xs font-bold text-[#6B5744]">{s.code}</td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2 font-bold text-[#2C1A0B]">
                      <Truck className="h-4 w-4 text-[#764A23]" />
                      {s.name}
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-xs">
                    <p className="font-semibold text-[#2C1A0B]">{s.contact_person || '-'}</p>
                    <p className="text-[#6B5744] flex items-center gap-1 mt-0.5">
                      <Phone className="h-3 w-3" /> {s.phone || '-'}
                    </p>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-[#5D4935] max-w-xs">
                    <span className="flex items-start gap-1">
                      <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#8C7A66]" />
                      {s.address || '-'}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <p className="font-bold text-[#4A2B11]">{formatRp(s.total_purchased)}</p>
                    <p className="text-[11px] text-[#8C7A66]">{s.purchase_count ?? 0} faktur</p>
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <button onClick={() => openModal(s)} className="p-1.5 text-amber-700 hover:bg-amber-50 rounded-lg cursor-pointer">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setDelModal({ open: true, id: s.id, name: s.name })}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                      >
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
              <h3 className="font-bold text-sm">{modal.item ? 'Edit Data Pemasok' : 'Tambah Pemasok Baru'}</h3>
              <button onClick={() => setModal({ open: false, item: null })}><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Kode Pemasok *</label>
                  <input
                    required
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    placeholder="Cth. SUP-003"
                    className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-sm uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#2C1A0B] mb-1">No. Telepon / WA</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="0812..."
                    className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Nama Pemasok / PT / CV *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Cth. PT Semen Indonesia Distributor"
                  className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Nama Sales / PIC</label>
                <input
                  value={form.contact_person}
                  onChange={(e) => setForm({ ...form, contact_person: e.target.value })}
                  placeholder="Cth. Bapak Hendra"
                  className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Alamat</label>
                <textarea
                  rows={2}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setModal({ open: false, item: null })} className="px-4 py-2 rounded-xl border border-[#D8CEB8] text-sm font-semibold">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#4A2B11] text-white text-sm font-semibold cursor-pointer">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={delModal.open}
        onClose={() => setDelModal({ open: false, id: null, name: '' })}
        onConfirm={handleDelete}
        title="Nonaktifkan Pemasok"
        confirmText="Nonaktifkan"
        message={`Yakin ingin menonaktifkan pemasok "${delModal.name}"?`}
      />
    </div>
  );
}
