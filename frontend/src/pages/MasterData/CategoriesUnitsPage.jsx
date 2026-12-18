import { useEffect, useState } from 'react';
import api from '../../api/axios';
import ConfirmModal from '../../components/ConfirmModal';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, X, Tags, Ruler } from 'lucide-react';

export default function CategoriesUnitsPage() {
  const [categories, setCategories] = useState([]);
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);

  // Category Modal
  const [catModal, setCatModal] = useState({ open: false, item: null });
  const [catForm, setCatForm] = useState({ code: '', name: '', description: '' });

  // Unit Modal
  const [unitModal, setUnitModal] = useState({ open: false, item: null });
  const [unitForm, setUnitForm] = useState({ code: '', name: '' });

  // Delete Confirm
  const [delModal, setDelModal] = useState({ open: false, type: null, id: null, name: '' });

  const loadAll = async () => {
    try {
      const [cRes, uRes] = await Promise.all([api.get('/categories'), api.get('/units')]);
      setCategories(cRes.data?.data || []);
      setUnits(uRes.data?.data || []);
    } catch {
      toast.error('Gagal memuat kategori dan satuan');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openCatModal = (item = null) => {
    setCatModal({ open: true, item });
    setCatForm(item ? { code: item.code, name: item.name, description: item.description || '' } : { code: '', name: '', description: '' });
  };

  const saveCat = async (e) => {
    e.preventDefault();
    try {
      if (catModal.item) {
        await api.put(`/categories/${catModal.item.id}`, catForm);
        toast.success('Kategori berhasil diperbarui');
      } else {
        await api.post('/categories', catForm);
        toast.success('Kategori berhasil ditambahkan');
      }
      setCatModal({ open: false, item: null });
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menyimpan kategori');
    }
  };

  const openUnitModal = (item = null) => {
    setUnitModal({ open: true, item });
    setUnitForm(item ? { code: item.code, name: item.name } : { code: '', name: '' });
  };

  const saveUnit = async (e) => {
    e.preventDefault();
    try {
      if (unitModal.item) {
        await api.put(`/units/${unitModal.item.id}`, unitForm);
        toast.success('Satuan berhasil diperbarui');
      } else {
        await api.post('/units', unitForm);
        toast.success('Satuan berhasil ditambahkan');
      }
      setUnitModal({ open: false, item: null });
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menyimpan satuan');
    }
  };

  const confirmDelete = async () => {
    try {
      const endpoint = delModal.type === 'cat' ? `/categories/${delModal.id}` : `/units/${delModal.id}`;
      await api.delete(endpoint);
      toast.success(delModal.type === 'cat' ? 'Kategori dihapus' : 'Satuan dihapus');
      setDelModal({ open: false, type: null, id: null, name: '' });
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menghapus data');
    }
  };

  if (loading) return <div className="text-sm text-[#6B5744]">Memuat data...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#2C1A0B]">Kategori &amp; Master Satuan Barang</h1>
        <p className="text-sm text-[#6B5744]">
          Pengelolaan klasifikasi material toko bangunan dan satuan dasar/konversi yang tersedia.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Categories Panel */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E5DCC8] shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EFE7D6] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Tags className="h-4 w-4 text-[#4A2B11]" />
              <h2 className="font-bold text-[#2C1A0B]">Kategori Material ({categories.length})</h2>
            </div>
            <button
              onClick={() => openCatModal()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#4A2B11] hover:bg-[#3B210C] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Tambah Kategori
            </button>
          </div>

          <div className="divide-y divide-[#F1EAD9]">
            {categories.map((c) => (
              <div key={c.id} className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[#FCF9F2]">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#FAF3E4] text-[#4A2B11]">
                      {c.code}
                    </span>
                    <span className="font-bold text-sm text-[#2C1A0B]">{c.name}</span>
                  </div>
                  {c.description && <p className="text-xs text-[#8C7A66] mt-0.5">{c.description}</p>}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#FAF6EC] text-[#5D4935]">
                    {c.product_count ?? 0} Barang
                  </span>
                  <button onClick={() => openCatModal(c)} className="p-1.5 text-amber-700 hover:bg-amber-50 rounded-lg cursor-pointer">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => setDelModal({ open: true, type: 'cat', id: c.id, name: c.name })}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Units Panel */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E5DCC8] shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EFE7D6] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Ruler className="h-4 w-4 text-[#4A2B11]" />
              <h2 className="font-bold text-[#2C1A0B]">Master Satuan ({units.length})</h2>
            </div>
            <button
              onClick={() => openUnitModal()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#4A2B11] hover:bg-[#3B210C] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Tambah Satuan
            </button>
          </div>

          <div className="divide-y divide-[#F1EAD9] max-h-[520px] overflow-y-auto">
            {units.map((u) => (
              <div key={u.id} className="px-5 py-3 flex items-center justify-between hover:bg-[#FCF9F2]">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#FAF3E4] text-[#4A2B11]">
                    {u.code}
                  </span>
                  <span className="font-semibold text-sm text-[#2C1A0B]">{u.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[#8C7A66]">{u.usage_count ?? 0} produk</span>
                  <button onClick={() => openUnitModal(u)} className="p-1.5 text-amber-700 hover:bg-amber-50 rounded-lg cursor-pointer">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => setDelModal({ open: true, type: 'unit', id: u.id, name: u.name })}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Category Modal */}
      {catModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 bg-[#4A2B11] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">{catModal.item ? 'Edit Kategori' : 'Tambah Kategori Baru'}</h3>
              <button onClick={() => setCatModal({ open: false, item: null })}><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={saveCat} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Kode Kategori *</label>
                <input
                  required
                  value={catForm.code}
                  onChange={(e) => setCatForm({ ...catForm, code: e.target.value })}
                  placeholder="Cth. BK"
                  className="w-full px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-sm uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Nama Kategori *</label>
                <input
                  required
                  value={catForm.name}
                  onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  placeholder="Cth. Bahan Kasaran"
                  className="w-full px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Deskripsi</label>
                <textarea
                  rows={2}
                  value={catForm.description}
                  onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                  className="w-full px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setCatModal({ open: false, item: null })} className="px-4 py-2 rounded-xl border border-[#D8CEB8] text-sm font-semibold">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#4A2B11] text-white text-sm font-semibold cursor-pointer">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Unit Modal */}
      {unitModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 bg-[#4A2B11] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">{unitModal.item ? 'Edit Satuan' : 'Tambah Satuan Baru'}</h3>
              <button onClick={() => setUnitModal({ open: false, item: null })}><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={saveUnit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Kode Satuan *</label>
                <input
                  required
                  value={unitForm.code}
                  onChange={(e) => setUnitForm({ ...unitForm, code: e.target.value })}
                  placeholder="Cth. SAK"
                  className="w-full px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-sm uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Nama Satuan *</label>
                <input
                  required
                  value={unitForm.name}
                  onChange={(e) => setUnitForm({ ...unitForm, name: e.target.value })}
                  placeholder="Cth. Sak"
                  className="w-full px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setUnitModal({ open: false, item: null })} className="px-4 py-2 rounded-xl border border-[#D8CEB8] text-sm font-semibold">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#4A2B11] text-white text-sm font-semibold cursor-pointer">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={delModal.open}
        onClose={() => setDelModal({ open: false, type: null, id: null, name: '' })}
        onConfirm={confirmDelete}
        title={`Hapus ${delModal.type === 'cat' ? 'Kategori' : 'Satuan'}`}
        message={`Yakin ingin menghapus "${delModal.name}"?`}
      />
    </div>
  );
}
