import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm, useFieldArray } from 'react-hook-form';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { Plus, Trash2, ArrowLeft } from 'lucide-react';

export default function ProductForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);
  const [categories, setCategories] = useState([]);
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit, control, reset, formState: { errors } } = useForm({
    defaultValues: {
      code: '',
      name: '',
      category_id: '',
      base_unit_id: '',
      stock: 0,
      min_stock_alert: 5,
      is_active: true,
      product_units: [{ unit_id: '', conversion_factor: 1, sell_price: 0, is_base_unit: true }],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'product_units' });

  useEffect(() => {
    const load = async () => {
      const [catRes, unitRes] = await Promise.all([api.get('/categories'), api.get('/units')]);
      setCategories(catRes.data?.data || []);
      setUnits(unitRes.data?.data || []);
      if (isEdit) {
        const res = await api.get(`/products/${id}`);
        const p = res.data?.data;
        if (p) {
          reset({
            code: p.code,
            name: p.name,
            category_id: String(p.category_id),
            base_unit_id: String(p.base_unit_id),
            stock: p.stock,
            min_stock_alert: p.min_stock_alert,
            is_active: Boolean(p.is_active),
            product_units: p.product_units?.length
              ? p.product_units.map((u) => ({
                  unit_id: String(u.unit_id),
                  conversion_factor: u.conversion_factor,
                  sell_price: u.sell_price,
                  is_base_unit: Boolean(u.is_base_unit),
                }))
              : [{ unit_id: String(p.base_unit_id), conversion_factor: 1, sell_price: 0, is_base_unit: true }],
          });
        }
      }
    };
    load().catch(() => toast.error('Gagal memuat data form barang'));
  }, [id, isEdit, reset]);

  const onSubmit = async (data) => {
    setLoading(true);
    try {
      const payload = {
        ...data,
        category_id: Number(data.category_id),
        base_unit_id: Number(data.base_unit_id),
        stock: Number(data.stock || 0),
        min_stock_alert: Number(data.min_stock_alert || 5),
        product_units: (data.product_units || [])
          .filter((u) => u.unit_id)
          .map((u) => ({
            unit_id: Number(u.unit_id),
            conversion_factor: Number(u.conversion_factor || 1),
            sell_price: Number(u.sell_price || 0),
            is_base_unit: Boolean(u.is_base_unit),
          })),
      };

      if (isEdit) {
        await api.put(`/products/${id}`, payload);
        toast.success('Data barang berhasil diperbarui');
      } else {
        await api.post('/products', payload);
        toast.success('Barang baru berhasil ditambahkan');
      }
      navigate('/products');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menyimpan barang');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate('/products')}
          className="p-2 bg-white border border-[#E5DCC8] hover:bg-[#FAF6EC] rounded-xl cursor-pointer"
        >
          <ArrowLeft className="h-5 w-5 text-[#4A2B11]" />
        </button>
        <div>
          <h1 className="text-2xl font-extrabold text-[#2C1A0B]">
            {isEdit ? 'Edit Data Barang' : 'Tambah Barang Baru'}
          </h1>
          <p className="text-xs text-[#6B5744]">Lengkapi identitas barang, stok minimum, dan harga per satuan.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="bg-white rounded-2xl shadow-xs border border-[#E5DCC8] p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Kode Barang *</label>
            <input
              {...register('code', { required: 'Kode wajib diisi' })}
              className="w-full px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4A2B11]"
              placeholder="Cth. PRD-011"
            />
            {errors.code && <p className="mt-1 text-xs text-red-600">{errors.code.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Nama Barang *</label>
            <input
              {...register('name', { required: 'Nama wajib diisi' })}
              className="w-full px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4A2B11]"
              placeholder="Cth. Semen Gresik 40kg"
            />
            {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Kategori *</label>
            <select
              {...register('category_id', { required: 'Kategori wajib dipilih' })}
              className="w-full px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4A2B11]"
            >
              <option value="">Pilih Kategori</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {errors.category_id && <p className="mt-1 text-xs text-red-600">{errors.category_id.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Satuan Dasar Penyimpanan *</label>
            <select
              {...register('base_unit_id', { required: 'Satuan dasar wajib dipilih' })}
              className="w-full px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4A2B11]"
            >
              <option value="">Pilih Satuan Dasar</option>
              {units.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.code})</option>)}
            </select>
            {errors.base_unit_id && <p className="mt-1 text-xs text-red-600">{errors.base_unit_id.message}</p>}
          </div>

          {!isEdit && (
            <div>
              <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Stok Awal</label>
              <input
                type="number"
                step="0.01"
                {...register('stock')}
                className="w-full px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4A2B11]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Batas Minimum Stok (Alert)</label>
            <input
              type="number"
              step="0.01"
              {...register('min_stock_alert')}
              className="w-full px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4A2B11]"
            />
          </div>

          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" {...register('is_active')} className="w-4 h-4 accent-[#4A2B11] rounded" />
              <span className="text-sm font-semibold text-[#2C1A0B]">Barang Aktif Dijual</span>
            </label>
          </div>
        </div>

        {/* Multi-Satuan */}
        <div className="pt-2 border-t border-[#EFE7D6]">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-[#2C1A0B]">Konfigurasi Multi-Satuan &amp; Harga Jual</h3>
              <p className="text-xs text-[#8C7A66]">Faktor konversi relatif terhadap satuan dasar (misal satuan dasar = 1).</p>
            </div>
            <button
              type="button"
              onClick={() => append({ unit_id: '', conversion_factor: 1, sell_price: 0, is_base_unit: false })}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FAF6EC] border border-[#D8CEB8] text-xs text-[#4A2B11] hover:bg-[#EFE7D6] font-semibold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Tambah Satuan
            </button>
          </div>

          <div className="space-y-3">
            {fields.map((field, idx) => (
              <div key={field.id} className="grid grid-cols-12 gap-2.5 items-center bg-[#FAF8F3] border border-[#EFE7D6] p-3 rounded-xl">
                <div className="col-span-4">
                  <label className="block text-[10px] font-bold text-[#8C7A66] mb-1">Satuan</label>
                  <select
                    {...register(`product_units.${idx}.unit_id`, { required: true })}
                    className="w-full px-2.5 py-1.5 bg-white border border-[#D8CEB8] rounded-lg text-xs"
                  >
                    <option value="">Pilih Satuan</option>
                    {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </select>
                </div>
                <div className="col-span-3">
                  <label className="block text-[10px] font-bold text-[#8C7A66] mb-1">Konversi ke Dasar</label>
                  <input
                    type="number"
                    step="0.0001"
                    {...register(`product_units.${idx}.conversion_factor`)}
                    className="w-full px-2.5 py-1.5 bg-white border border-[#D8CEB8] rounded-lg text-xs"
                  />
                </div>
                <div className="col-span-3">
                  <label className="block text-[10px] font-bold text-[#8C7A66] mb-1">Harga Jual (Rp)</label>
                  <input
                    type="number"
                    step="1"
                    {...register(`product_units.${idx}.sell_price`)}
                    className="w-full px-2.5 py-1.5 bg-white border border-[#D8CEB8] rounded-lg text-xs"
                  />
                </div>
                <div className="col-span-2 flex items-center justify-between pt-4">
                  <label className="flex items-center gap-1 text-[11px] font-semibold text-[#5D4935]">
                    <input type="checkbox" {...register(`product_units.${idx}.is_base_unit`)} className="w-3.5 h-3.5 accent-[#4A2B11]" />
                    Dasar
                  </label>
                  {fields.length > 1 && (
                    <button type="button" onClick={() => remove(idx)} className="text-red-500 hover:text-red-700 cursor-pointer">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-[#EFE7D6]">
          <button
            type="button"
            onClick={() => navigate('/products')}
            className="px-4 py-2 rounded-xl border border-[#D8CEB8] text-sm font-semibold text-[#5D4935] hover:bg-[#FAF6EC]"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2 rounded-xl bg-[#4A2B11] hover:bg-[#3B210C] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
          >
            {loading ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Simpan Barang'}
          </button>
        </div>
      </form>
    </div>
  );
}
