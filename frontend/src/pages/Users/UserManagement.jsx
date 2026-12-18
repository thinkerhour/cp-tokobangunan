import { useEffect, useState } from 'react';
import api from '../../api/axios';
import ConfirmModal from '../../components/ConfirmModal';
import toast from 'react-hot-toast';
import {
  Users,
  ShieldCheck,
  UserPlus,
  Pencil,
  Trash2,
  X,
  Activity,
  CheckCircle2,
  Lock,
} from 'lucide-react';

export default function UserManagement() {
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modal, setModal] = useState({ open: false, item: null });
  const [form, setForm] = useState({
    username: '',
    full_name: '',
    password: '',
    role: 'karyawan',
    is_active: true,
  });
  const [delModal, setDelModal] = useState({ open: false, item: null });

  const loadAll = async () => {
    try {
      const [uRes, lRes] = await Promise.all([
        api.get('/users'),
        api.get('/users/logs?limit=25'),
      ]);
      setUsers(uRes.data?.data || []);
      setLogs(lRes.data?.data || []);
    } catch {
      toast.error('Gagal memuat data pengguna');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openModal = (item = null) => {
    setModal({ open: true, item });
    setForm(
      item
        ? {
            username: item.username,
            full_name: item.full_name,
            password: '',
            role: item.role,
            is_active: Boolean(item.is_active),
          }
        : { username: '', full_name: '', password: '', role: 'karyawan', is_active: true }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (modal.item) {
        await api.put(`/users/${modal.item.id}`, form);
        toast.success('Akun pengguna diperbarui');
      } else {
        await api.post('/users', form);
        toast.success('Pengguna baru berhasil ditambahkan');
      }
      setModal({ open: false, item: null });
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menyimpan data pengguna');
    }
  };

  const handleDeactivate = async () => {
    try {
      await api.delete(`/users/${delModal.item.id}`);
      toast.success('Akun dinonaktifkan');
      setDelModal({ open: false, item: null });
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menonaktifkan akun');
    }
  };

  const activeCount = users.filter((u) => u.is_active).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#2C1A0B]">Kelola Pengguna &amp; Hak Akses</h1>
          <p className="text-sm text-[#6B5744]">
            Manajemen akun Owner &amp; Karyawan, pengaturan RBAC, serta log audit aktivitas sistem.
          </p>
        </div>
        <button
          onClick={() => openModal()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#4A2B11] hover:bg-[#3B210C] text-white text-sm font-semibold shadow-sm cursor-pointer"
        >
          <UserPlus className="h-4 w-4" /> Tambah Pengguna Baru
        </button>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase text-[#8C7A66]">Total Akun Terdaftar</p>
            <p className="text-3xl font-extrabold text-[#2C1A0B] mt-1">{users.length} <span className="text-sm font-semibold">Akun</span></p>
          </div>
          <div className="p-3 rounded-2xl bg-[#FAF3E4] text-[#4A2B11]"><Users className="h-5 w-5" /></div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase text-emerald-700">Akun Aktif</p>
            <p className="text-3xl font-extrabold text-emerald-700 mt-1">{activeCount} <span className="text-sm font-semibold">Aktif</span></p>
          </div>
          <div className="p-3 rounded-2xl bg-emerald-50 text-emerald-700"><CheckCircle2 className="h-5 w-5" /></div>
        </div>
        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase text-teal-700">Keamanan RBAC</p>
            <p className="text-2xl font-extrabold text-teal-700 mt-1">JWT + Bcrypt</p>
          </div>
          <div className="p-3 rounded-2xl bg-teal-50 text-teal-700"><ShieldCheck className="h-5 w-5" /></div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* User Table */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E5DCC8] shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EFE7D6] font-bold text-[#2C1A0B]">
            Daftar Akun Pengguna
          </div>
          <div className="divide-y divide-[#F1EAD9]">
            {loading ? (
              <p className="p-6 text-center text-sm text-[#8C7A66]">Memuat...</p>
            ) : users.map((u) => (
              <div key={u.id} className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FCF9F2]">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#4A2B11] text-white flex items-center justify-center font-bold text-sm">
                    {u.full_name?.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-[#2C1A0B]">{u.full_name}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                        u.role === 'owner' ? 'bg-teal-600 text-white' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {u.role}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-[#8C7A66]">@{u.username}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                    u.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'
                  }`}>
                    {u.is_active ? 'Aktif' : 'Nonaktif'}
                  </span>
                  <button onClick={() => openModal(u)} className="p-1.5 text-amber-700 hover:bg-amber-50 rounded-lg cursor-pointer">
                    <Pencil className="h-4 w-4" />
                  </button>
                  {u.is_active ? (
                    <button
                      onClick={() => setDelModal({ open: true, item: u })}
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* RBAC Matrix */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E5DCC8] p-5 space-y-3">
          <div className="flex items-center gap-2 font-bold text-[#2C1A0B]">
            <Lock className="h-4 w-4 text-[#4A2B11]" />
            <span>Matriks Hak Akses (RBAC)</span>
          </div>
          <div className="space-y-2 text-xs">
            {[
              { mod: 'Dashboard & Pemantauan Stok', owner: true, kary: true },
              { mod: 'Master Barang, Kategori, Satuan & Impor', owner: true, kary: true },
              { mod: 'Pemasok, Barang Masuk & Riwayat Harga Beli', owner: true, kary: true },
              { mod: 'Kelola Akun Pengguna & Reset Sandi', owner: true, kary: false },
              { mod: 'Laporan Keuntungan / Margin (Rahasia)', owner: true, kary: false },
            ].map((row, idx) => (
              <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF8F3] border border-[#EFE7D6]">
                <span className="font-medium text-[#2C1A0B]">{row.mod}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="px-2 py-0.5 rounded bg-teal-600 text-white font-bold text-[10px]">OWNER</span>
                  {row.kary ? (
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">KARYAWAN</span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-red-100 text-red-700 font-bold text-[10px]">TERKUNCI</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Activity Logs */}
      <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EFE7D6] flex items-center gap-2 font-bold text-[#2C1A0B]">
          <Activity className="h-4 w-4 text-[#4A2B11]" />
          <span>Log Audit Keamanan &amp; Aktivitas Terbaru</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#FAF6EC] text-[#6B5744] uppercase">
              <tr>
                <th className="text-left px-5 py-2.5 font-bold">Waktu</th>
                <th className="text-left px-5 py-2.5 font-bold">Pengguna</th>
                <th className="text-left px-5 py-2.5 font-bold">Aksi</th>
                <th className="text-left px-5 py-2.5 font-bold">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EAD9]">
              {logs.length === 0 ? (
                <tr><td colSpan={4} className="px-5 py-6 text-center text-[#8C7A66]">Belum ada log aktivitas.</td></tr>
              ) : logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-5 py-2.5 text-[#6B5744] whitespace-nowrap">
                    {new Date(l.created_at).toLocaleString('id-ID')}
                  </td>
                  <td className="px-5 py-2.5 font-semibold text-[#2C1A0B]">
                    {l.full_name || l.username} <span className="text-[#8C7A66]">({l.role})</span>
                  </td>
                  <td className="px-5 py-2.5 font-mono font-bold text-[#4A2B11]">{l.action}</td>
                  <td className="px-5 py-2.5 text-[#5D4935] truncate max-w-md">
                    {typeof l.details === 'string' ? l.details : JSON.stringify(l.details)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit User Modal */}
      {modal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 bg-[#4A2B11] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">{modal.item ? 'Edit Akun Pengguna' : 'Tambah Pengguna Baru'}</h3>
              <button onClick={() => setModal({ open: false, item: null })}><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Username *</label>
                <input
                  required
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  placeholder="Cth. budi.kasir"
                  className="w-full px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Nama Lengkap *</label>
                <input
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  placeholder="Cth. Budi Santoso"
                  className="w-full px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#2C1A0B] mb-1">
                  {modal.item ? 'Kata Sandi Baru (kosongkan jika tidak ubah)' : 'Kata Sandi * (min 6 karakter)'}
                </label>
                <input
                  type="password"
                  required={!modal.item}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Peran (Role)</label>
                  <select
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-sm"
                  >
                    <option value="karyawan">Karyawan</option>
                    <option value="owner">Owner</option>
                  </select>
                </div>
                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 text-sm font-semibold text-[#2C1A0B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_active}
                      onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                      className="w-4 h-4 accent-[#4A2B11]"
                    />
                    Akun Aktif
                  </label>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModal({ open: false, item: null })} className="px-4 py-2 rounded-xl border border-[#D8CEB8] text-sm font-semibold">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#4A2B11] text-white text-sm font-semibold cursor-pointer">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={delModal.open}
        onClose={() => setDelModal({ open: false, item: null })}
        onConfirm={handleDeactivate}
        title="Nonaktifkan Akun"
        confirmText="Nonaktifkan"
        message={`Yakin ingin menonaktifkan akun "${delModal.item?.full_name}"?`}
      />
    </div>
  );
}
