import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import StockBadge from '../../components/StockBadge';
import ConfirmModal from '../../components/ConfirmModal';
import toast from 'react-hot-toast';
import { Plus, Search, Eye, Pencil, Trash2, Upload, Download, X, FileSpreadsheet } from 'lucide-react';

function formatRp(val) {
  return 'Rp ' + Number(val || 0).toLocaleString('id-ID');
}

export default function ProductList() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [loading, setLoading] = useState(true);
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null, name: '' });

  // Import CSV modal
  const [importOpen, setImportOpen] = useState(false);
  const [csvFile, setCsvFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);

  const navigate = useNavigate();

  const load = useCallback(async () => {
    try {
      const [prodRes, catRes] = await Promise.all([
        api.get('/products', { params: { search, category_id: categoryId || undefined } }),
        api.get('/categories'),
      ]);
      setProducts(prodRes.data?.data || []);
      setCategories(catRes.data?.data || []);
    } catch {
      toast.error('Gagal memuat data produk');
    } finally {
      setLoading(false);
    }
  }, [search, categoryId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDelete = async () => {
    try {
      await api.delete(`/products/${deleteModal.id}`);
      toast.success('Barang dinonaktifkan');
      setDeleteModal({ open: false, id: null, name: '' });
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal hapus barang');
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const res = await api.get('/products/import-template', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'template_impor_barang.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error('Gagal mengunduh template CSV');
    }
  };

  const handleImportSubmit = async (e) => {
    e.preventDefault();
    if (!csvFile) {
      toast.error('Pilih file CSV terlebih dahulu');
      return;
    }
    setImporting(true);
    setImportResult(null);
    try {
      const formData = new FormData();
      formData.append('file', csvFile);
      const res = await api.post('/products/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImportResult(res.data?.data);
      toast.success(res.data?.message || 'Impor data barang selesai');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal mengimpor file CSV');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#2C1A0B]">Master Data Barang &amp; Multi-Satuan</h1>
          <p className="text-sm text-[#6B5744]">
            Kelola daftar material, konversi multi-satuan, harga jual, serta impor data awal.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              setImportOpen(true);
              setImportResult(null);
              setCsvFile(null);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#D8CEB8] bg-white hover:bg-[#FAF6EC] text-[#4A2B11] text-sm font-semibold cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            Impor Data Awal (CSV)
          </button>
          <Link
            to="/products/new"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#4A2B11] hover:bg-[#3B210C] text-white text-sm font-semibold shadow-sm"
          >
            <Plus className="h-4 w-4" />
            Tambah Barang Baru
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-[#E5DCC8] p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C7A66]" />
          <input
            type="text"
            placeholder="Cari kode atau nama barang..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-[#D8CEB8] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4A2B11]"
          />
        </div>
        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="sm:w-56 px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4A2B11]"
        >
          <option value="">Semua Kategori</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAF6EC] text-[#6B5744] text-xs uppercase tracking-wider">
              <tr>
                <th className="text-left px-5 py-3 font-bold">Kode &amp; Nama Barang</th>
                <th className="text-left px-5 py-3 font-bold">Kategori</th>
                <th className="text-left px-5 py-3 font-bold">Multi-Satuan &amp; Harga Jual</th>
                <th className="text-right px-5 py-3 font-bold">Stok Aktual</th>
                <th className="text-center px-5 py-3 font-bold">Status</th>
                <th className="text-center px-5 py-3 font-bold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EAD9]">
              {loading ? (
                <tr><td colSpan={6} className="px-5 py-8 text-center text-[#8C7A66]">Memuat data...</td></tr>
              ) : products.length === 0 ? (
                <tr><td colSpan={6} className="px-5 py-8 text-center text-[#8C7A66]">Belum ada data barang.</td></tr>
              ) : products.map((p) => (
                <tr key={p.id} className="hover:bg-[#FCF9F2]">
                  <td className="px-5 py-3.5">
                    <span className="inline-block font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#FAF3E4] text-[#6B5744] mb-1">
                      {p.code}
                    </span>
                    <p className="font-bold text-[#2C1A0B]">{p.name}</p>
                    <p className="text-xs text-[#8C7A66]">Satuan Dasar: {p.base_unit_name || '-'}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="inline-block px-2.5 py-1 rounded-lg bg-[#FAF6EC] border border-[#EDE5D2] text-xs font-medium text-[#5D3818]">
                      {p.category_name || '-'}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="space-y-1">
                      {(p.product_units || []).length === 0 ? (
                        <span className="text-xs text-[#8C7A66]">Belum ada satuan harga</span>
                      ) : p.product_units.map((pu) => (
                        <div key={pu.id} className="flex items-center justify-between gap-4 text-xs bg-[#FAF8F3] px-2.5 py-1 rounded-lg border border-[#EFE7D6]">
                          <span className="font-semibold text-[#4A2B11]">
                            {pu.unit_name} {pu.is_base_unit ? '(Dasar)' : `(×${Number(pu.conversion_factor)})`}
                          </span>
                          <span className="font-bold text-[#2C1A0B]">{formatRp(pu.sell_price)}</span>
                        </div>
                      ))}
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <p className="font-extrabold text-[#2C1A0B]">
                      {Number(p.stock).toLocaleString('id-ID')} {p.base_unit_name || ''}
                    </p>
                    <p className="text-[11px] text-[#8C7A66]">Min: {Number(p.min_stock_alert)}</p>
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    <StockBadge stock={p.stock} minStock={p.min_stock_alert} />
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        onClick={() => navigate(`/products/${p.id}`)}
                        title="Detail & Riwayat Harga"
                        className="p-1.5 text-[#4A2B11] hover:bg-[#FAF3E4] rounded-lg cursor-pointer"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => navigate(`/products/${p.id}/edit`)}
                        title="Edit Barang"
                        className="p-1.5 text-amber-700 hover:bg-amber-50 rounded-lg cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setDeleteModal({ open: true, id: p.id, name: p.name })}
                        title="Nonaktifkan Barang"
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

      {/* Delete Confirm Modal */}
      <ConfirmModal
        isOpen={deleteModal.open}
        onClose={() => setDeleteModal({ open: false, id: null, name: '' })}
        onConfirm={handleDelete}
        title="Nonaktifkan Barang"
        confirmText="Nonaktifkan"
        message={`Yakin ingin menonaktifkan barang "${deleteModal.name}"?`}
      />

      {/* Import Data Awal Modal (FR-07) */}
      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 bg-[#4A2B11] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4" />
                <h3 className="font-bold text-sm">Impor Data Awal Barang (CSV)</h3>
              </div>
              <button onClick={() => setImportOpen(false)} className="text-white/80 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleImportSubmit} className="p-6 space-y-4">
              <div className="p-3.5 rounded-xl bg-[#FAF6EC] border border-[#EDE5D2] text-xs space-y-2">
                <p className="font-bold text-[#2C1A0B]">Panduan Format CSV:</p>
                <p className="text-[#5D4935]">
                  Kolom: <span className="font-mono">kode, nama, kode_kategori, kode_satuan_dasar, stok_awal, min_stok, harga_jual_dasar, satuan_tambahan</span>
                </p>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#D8CEB8] text-[#4A2B11] font-semibold hover:bg-[#F6F2E7] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh Template CSV
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2C1A0B] mb-1.5">Pilih File CSV (.csv)</label>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-[#5D4935] file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#4A2B11] file:text-white hover:file:bg-[#3B210C] border border-[#D8CEB8] rounded-xl p-1.5"
                />
              </div>

              {importResult && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-1">
                  <p className="font-bold text-emerald-800">
                    Berhasil: {importResult.created} barang baru ditambahkan, {importResult.updated} barang diperbarui.
                  </p>
                  {importResult.errors?.length > 0 && (
                    <ul className="list-disc pl-4 text-red-700 mt-1">
                      {importResult.errors.map((err, idx) => <li key={idx}>{err}</li>)}
                    </ul>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#D8CEB8] text-sm font-semibold text-[#5D4935] hover:bg-[#FAF6EC]"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  disabled={importing}
                  className="px-4 py-2 rounded-xl bg-[#4A2B11] hover:bg-[#3B210C] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {importing ? 'Mengimpor...' : 'Mulai Impor Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
