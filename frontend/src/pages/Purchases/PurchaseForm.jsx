import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { ArrowLeft, Plus, Trash2, Upload, Save } from 'lucide-react';

function formatRp(val) {
  return 'Rp ' + Number(val || 0).toLocaleString('id-ID');
}

export default function PurchaseForm() {
  const navigate = useNavigate();
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(false);

  const [invoiceNumber, setInvoiceNumber] = useState(`FKT-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`);
  const [supplierId, setSupplierId] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [shippingCost, setShippingCost] = useState(0);
  const [ppnEnabled, setPpnEnabled] = useState(false);
  const [notes, setNotes] = useState('');
  const [attachment, setAttachment] = useState(null);

  const [items, setItems] = useState([
    { product_id: '', unit_id: '', conversion_factor: 1, quantity: 1, purchase_price: 0 },
  ]);

  useEffect(() => {
    Promise.all([api.get('/suppliers'), api.get('/products'), api.get('/units')])
      .then(([sRes, pRes, uRes]) => {
        setSuppliers(sRes.data?.data || []);
        setProducts(pRes.data?.data || []);
        setUnits(uRes.data?.data || []);
      })
      .catch(() => toast.error('Gagal memuat data master'));
  }, []);

  const handleProductChange = (idx, productId) => {
    const prod = products.find((p) => String(p.id) === String(productId));
    const next = [...items];
    next[idx].product_id = productId;
    if (prod) {
      next[idx].unit_id = String(prod.base_unit_id);
      next[idx].conversion_factor = 1;
    }
    setItems(next);
  };

  const handleUnitChange = (idx, unitId) => {
    const next = [...items];
    next[idx].unit_id = unitId;
    const prod = products.find((p) => String(p.id) === String(next[idx].product_id));
    const matchedPu = prod?.product_units?.find((pu) => String(pu.unit_id) === String(unitId));
    next[idx].conversion_factor = matchedPu ? Number(matchedPu.conversion_factor) : 1;
    setItems(next);
  };

  const updateItemField = (idx, field, val) => {
    const next = [...items];
    next[idx][field] = val;
    setItems(next);
  };

  const itemsSubtotal = items.reduce(
    (sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.purchase_price) || 0),
    0
  );
  const taxAmount = ppnEnabled ? Math.round(itemsSubtotal * 0.11) : 0;
  const grandTotal = itemsSubtotal + (Number(shippingCost) || 0) + taxAmount;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validItems = items.filter((it) => it.product_id && it.unit_id && Number(it.quantity) > 0);
    if (!supplierId || validItems.length === 0) {
      toast.error('Pilih pemasok dan minimal 1 item barang');
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('invoice_number', invoiceNumber);
      formData.append('supplier_id', supplierId);
      formData.append('purchase_date', purchaseDate);
      formData.append('shipping_cost', String(Number(shippingCost) || 0));
      formData.append('tax_amount', String(taxAmount));
      formData.append('notes', notes);
      formData.append('items', JSON.stringify(validItems));
      if (attachment) formData.append('attachment', attachment);

      await api.post('/purchases', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Barang masuk tersimpan & stok gudang otomatis bertambah!');
      navigate('/purchases');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menyimpan barang masuk');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl space-y-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate('/purchases')}
          className="p-2 bg-white border border-[#E5DCC8] hover:bg-[#FAF6EC] rounded-xl cursor-pointer"
        >
          <ArrowLeft className="h-5 w-5 text-[#4A2B11]" />
        </button>
        <div>
          <h1 className="text-2xl font-extrabold text-[#2C1A0B]">Input Barang Masuk dari Pemasok</h1>
          <p className="text-xs text-[#6B5744]">Stok produk otomatis bertambah dan harga beli tercatat dalam riwayat.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Invoice Header */}
        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Nomor Faktur / Surat Jalan *</label>
            <input
              required
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              className="w-full px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Pemasok (Supplier) *</label>
            <select
              required
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="w-full px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-sm"
            >
              <option value="">Pilih Pemasok</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Tanggal Penerimaan *</label>
            <input
              type="date"
              required
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              className="w-full px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-sm"
            />
          </div>
        </div>

        {/* Rincian Muatan Material Masuk */}
        <div className="bg-white rounded-2xl border border-[#E5DCC8] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#2C1A0B]">Rincian Muatan Material Masuk</h2>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-teal-50 text-teal-700">
              {items.length} Item Terdaftar
            </span>
          </div>

          <div className="space-y-3">
            {items.map((item, idx) => {
              const selectedProd = products.find((p) => String(p.id) === String(item.product_id));
              const availableUnits = selectedProd?.product_units?.length
                ? selectedProd.product_units.map((pu) => ({ id: pu.unit_id, name: pu.unit_name, factor: pu.conversion_factor }))
                : units.map((u) => ({ id: u.id, name: u.name, factor: 1 }));
              const lineSub = (Number(item.quantity) || 0) * (Number(item.purchase_price) || 0);

              return (
                <div key={idx} className="grid grid-cols-12 gap-2.5 items-end bg-[#FAF8F3] border border-[#EFE7D6] p-3.5 rounded-xl">
                  <div className="col-span-12 sm:col-span-4">
                    <label className="block text-[10px] font-bold text-[#8C7A66] mb-1">Material</label>
                    <select
                      required
                      value={item.product_id}
                      onChange={(e) => handleProductChange(idx, e.target.value)}
                      className="w-full px-2.5 py-2 bg-white border border-[#D8CEB8] rounded-lg text-xs"
                    >
                      <option value="">Pilih Material</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="col-span-6 sm:col-span-2">
                    <label className="block text-[10px] font-bold text-[#8C7A66] mb-1">Satuan Masuk</label>
                    <select
                      required
                      value={item.unit_id}
                      onChange={(e) => handleUnitChange(idx, e.target.value)}
                      className="w-full px-2.5 py-2 bg-white border border-[#D8CEB8] rounded-lg text-xs"
                    >
                      <option value="">Satuan</option>
                      {availableUnits.map((u) => (
                        <option key={u.id} value={u.id}>{u.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="col-span-6 sm:col-span-1">
                    <label className="block text-[10px] font-bold text-[#8C7A66] mb-1">Qty</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={item.quantity}
                      onChange={(e) => updateItemField(idx, 'quantity', e.target.value)}
                      className="w-full px-2.5 py-2 bg-white border border-[#D8CEB8] rounded-lg text-xs text-right"
                    />
                  </div>

                  <div className="col-span-6 sm:col-span-2">
                    <label className="block text-[10px] font-bold text-[#8C7A66] mb-1">Harga Beli (Rp)</label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={item.purchase_price}
                      onChange={(e) => updateItemField(idx, 'purchase_price', e.target.value)}
                      className="w-full px-2.5 py-2 bg-white border border-[#D8CEB8] rounded-lg text-xs text-right"
                    />
                  </div>

                  <div className="col-span-5 sm:col-span-2 text-right">
                    <label className="block text-[10px] font-bold text-[#8C7A66] mb-1">Subtotal</label>
                    <p className="py-2 text-xs font-extrabold text-[#2C1A0B]">{formatRp(lineSub)}</p>
                  </div>

                  <div className="col-span-1 flex justify-end pb-1.5">
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setItems(items.filter((_, i) => i !== idx))}
                        className="text-red-500 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setItems([...items, { product_id: '', unit_id: '', conversion_factor: 1, quantity: 1, purchase_price: 0 }])}
            className="w-full py-2.5 rounded-xl border border-dashed border-[#CBBBA0] text-xs font-bold text-[#4A2B11] hover:bg-[#FAF6EC] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Tambah Baris Material Masuk
          </button>
        </div>

        {/* Bottom Panel: Attachment + Total Calculation (matching Figma screenshot 3!) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 bg-white rounded-2xl border border-[#E5DCC8] p-6 space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#2C1A0B] mb-1.5">
                Lampiran Foto / Scan Surat Jalan Pabrik (Opsional)
              </label>
              <label className="flex items-center justify-between px-4 py-3 rounded-xl border border-dashed border-[#CBBBA0] bg-[#FAF8F3] hover:bg-[#FAF3E4] cursor-pointer text-xs">
                <span className="flex items-center gap-2 text-[#5D4935]">
                  <Upload className="h-4 w-4 text-[#4A2B11]" />
                  {attachment ? attachment.name : 'Pilih file gambar / PDF surat jalan...'}
                </span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setAttachment(e.target.files?.[0] || null)}
                  className="hidden"
                />
                <span className="px-2.5 py-1 rounded-lg bg-white border border-[#D8CEB8] font-semibold text-[#4A2B11]">
                  Pilih Berkas
                </span>
              </label>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Catatan Tambahan</label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Catatan pengiriman, nama sopir, atau keterangan faktur..."
                className="w-full px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-xs"
              />
            </div>
          </div>

          <div className="lg:col-span-6 bg-white rounded-2xl border border-[#E5DCC8] p-6 space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#8C7A66]">
              Kalkulasi Total Faktur Pembelian
            </h3>
            <div className="flex justify-between text-sm">
              <span className="text-[#6B5744]">Subtotal Pembelian Material</span>
              <span className="font-bold text-[#2C1A0B]">{formatRp(itemsSubtotal)}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#6B5744]">Biaya Bongkar Muat / Ekspedisi</span>
              <input
                type="number"
                min="0"
                value={shippingCost}
                onChange={(e) => setShippingCost(e.target.value)}
                className="w-36 px-3 py-1.5 border border-[#D8CEB8] rounded-lg text-right text-sm font-semibold"
              />
            </div>
            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center gap-2 text-[#6B5744] cursor-pointer">
                <input
                  type="checkbox"
                  checked={ppnEnabled}
                  onChange={(e) => setPpnEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#4A2B11]"
                />
                <span>PPN Faktur (11%)</span>
              </label>
              <span className="font-semibold text-[#2C1A0B]">{formatRp(taxAmount)}</span>
            </div>

            <div className="pt-3 border-t border-[#EFE7D6] flex items-center justify-between">
              <span className="text-sm font-extrabold text-[#2C1A0B]">GRAND TOTAL FAKTUR</span>
              <span className="text-2xl font-extrabold text-[#4A2B11]">{formatRp(grandTotal)}</span>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 rounded-xl bg-[#4A2B11] hover:bg-[#3B210C] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              {loading ? 'Menyimpan...' : 'Simpan Barang Masuk & Update Stok Gudang'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
