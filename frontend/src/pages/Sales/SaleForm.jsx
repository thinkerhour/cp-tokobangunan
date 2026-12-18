import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api/axios';
import StockBadge from '../../components/StockBadge';
import toast from 'react-hot-toast';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  Banknote,
  Landmark,
  Upload,
  CheckCircle2,
  ArrowLeft,
  FileText,
  RotateCcw,
} from 'lucide-react';

function formatRp(val) {
  return 'Rp ' + Number(val || 0).toLocaleString('id-ID');
}

export default function SaleForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Filter product catalog
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [selectedUnitMap, setSelectedUnitMap] = useState({});

  // Cart & Transaction state
  const [invoiceNumber, setInvoiceNumber] = useState(() => {
    const d = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    return `TRX-${d}-${String(Date.now()).slice(-4)}`;
  });
  const [transactionDate, setTransactionDate] = useState(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
  });
  const [customerId, setCustomerId] = useState('');
  const [cart, setCart] = useState([]);
  const [discountGlobal, setDiscountGlobal] = useState(0);
  const [notes, setNotes] = useState('');

  // Payment state
  const [paymentMethod, setPaymentMethod] = useState('tunai');
  const [amountPaid, setAmountPaid] = useState('');
  const [transferProof, setTransferProof] = useState(null);
  const [existingProofPath, setExistingProofPath] = useState(null);

  // Success modal for quick PDF print
  const [savedSale, setSavedSale] = useState(null);

  const loadMasterData = useCallback(async () => {
    try {
      const [pRes, cRes, custRes] = await Promise.all([
        api.get('/products'),
        api.get('/categories'),
        api.get('/customers'),
      ]);
      const prodList = pRes.data?.data || [];
      setProducts(prodList);
      setCategories(cRes.data?.data || []);
      setCustomers(custRes.data?.data || []);

      // Default selected unit per product
      const initialUnits = {};
      for (const p of prodList) {
        if (p.product_units?.length > 0) {
          const base = p.product_units.find((u) => u.is_base_unit) || p.product_units[0];
          initialUnits[p.id] = base.id;
        }
      }
      setSelectedUnitMap(initialUnits);

      if (isEdit) {
        const sRes = await api.get(`/sales/${id}`);
        const sale = sRes.data?.data;
        if (!sale) throw new Error('Transaksi tidak ditemukan');
        if (sale.status === 'canceled') {
          toast.error('Transaksi yang dibatalkan tidak bisa dikoreksi');
          navigate(`/sales/${id}`);
          return;
        }
        setInvoiceNumber(sale.invoice_number);
        if (sale.transaction_date) {
          const dt = new Date(sale.transaction_date);
          dt.setMinutes(dt.getMinutes() - dt.getTimezoneOffset());
          setTransactionDate(dt.toISOString().slice(0, 16));
        }
        setCustomerId(sale.customer_id ? String(sale.customer_id) : '');
        setNotes(sale.notes || '');

        const itemDiscSum = (sale.items || []).reduce((acc, it) => acc + Number(it.discount_item || 0), 0);
        const derivedGlobal = Math.max(0, Number(sale.discount_total || 0) - itemDiscSum);
        setDiscountGlobal(derivedGlobal);

        setCart(
          (sale.items || []).map((it) => {
            const prod = prodList.find((p) => p.id === it.product_id);
            const matchedPu = prod?.product_units?.find((u) => u.id === it.product_unit_id);
            return {
              product_id: it.product_id,
              product_code: it.product_code,
              product_name: it.product_name,
              product_unit_id: it.product_unit_id,
              unit_name: it.unit_name || matchedPu?.unit_name || '-',
              conversion_factor: Number(it.conversion_factor || matchedPu?.conversion_factor || 1),
              normal_price: Number(matchedPu?.sell_price || it.unit_price),
              unit_price: Number(it.unit_price),
              quantity: Number(it.quantity),
              discount_item: Number(it.discount_item || 0),
              max_stock: Number(prod?.stock || 0) + Number(it.quantity) * Number(it.conversion_factor || 1),
            };
          })
        );

        const pay = sale.payments?.[0];
        if (pay) {
          setPaymentMethod(pay.payment_method || 'tunai');
          setAmountPaid(String(Number(pay.amount_paid || 0)));
          setExistingProofPath(pay.transfer_proof_path || null);
        }
      }
    } catch {
      toast.error('Gagal memuat data kasir');
    } finally {
      setLoading(false);
    }
  }, [id, isEdit, navigate]);

  useEffect(() => {
    loadMasterData();
  }, [loadMasterData]);

  const filteredProducts = products.filter((p) => {
    if (categoryId && String(p.category_id) !== String(categoryId)) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q);
    }
    return true;
  });

  const addToCart = (product) => {
    const selectedPuId = selectedUnitMap[product.id] || product.product_units?.[0]?.id;
    const pu = product.product_units?.find((u) => String(u.id) === String(selectedPuId));
    if (!pu) {
      toast.error(`Produk "${product.name}" belum memiliki satuan harga jual`);
      return;
    }

    const factor = Number(pu.conversion_factor || 1);
    const existingIdx = cart.findIndex(
      (c) => c.product_id === product.id && String(c.product_unit_id) === String(pu.id)
    );

    if (existingIdx >= 0) {
      const next = [...cart];
      const nextQty = Number(next[existingIdx].quantity) + 1;
      if (nextQty * factor > Number(product.stock) && !isEdit) {
        toast.error(`Stok "${product.name}" tidak mencukupi`);
        return;
      }
      next[existingIdx].quantity = nextQty;
      setCart(next);
    } else {
      if (factor > Number(product.stock) && !isEdit) {
        toast.error(`Stok "${product.name}" habis atau kurang dari 1 ${pu.unit_name}`);
        return;
      }
      setCart([
        ...cart,
        {
          product_id: product.id,
          product_code: product.code,
          product_name: product.name,
          product_unit_id: pu.id,
          unit_name: pu.unit_name,
          conversion_factor: factor,
          normal_price: Number(pu.sell_price),
          unit_price: Number(pu.sell_price),
          quantity: 1,
          discount_item: 0,
          max_stock: Number(product.stock),
        },
      ]);
    }
  };

  const updateCartItem = (idx, field, val) => {
    const next = [...cart];
    next[idx][field] = val;
    setCart(next);
  };

  const removeCartItem = (idx) => {
    setCart(cart.filter((_, i) => i !== idx));
  };

  // Calculations
  const grossSubtotal = cart.reduce(
    (sum, it) => sum + (Number(it.unit_price) || 0) * (Number(it.quantity) || 0),
    0
  );
  const itemDiscountSum = cart.reduce((sum, it) => sum + (Number(it.discount_item) || 0), 0);
  const netItemsSubtotal = Math.max(0, grossSubtotal - itemDiscountSum);
  const selectedCustomer = customers.find((c) => String(c.id) === String(customerId));
  const totalDiscount = itemDiscountSum + (Number(discountGlobal) || 0);
  const grandTotal = Math.max(0, netItemsSubtotal - (Number(discountGlobal) || 0));

  const paidNumeric =
    paymentMethod === 'transfer'
      ? Number(amountPaid || grandTotal)
      : Number(amountPaid || 0);
  const changeAmount = paymentMethod === 'tunai' ? Math.max(0, paidNumeric - grandTotal) : 0;

  const handleCustomerChange = (custId) => {
    setCustomerId(custId);
    const cust = customers.find((c) => String(c.id) === String(custId));
    if (cust && Number(cust.default_discount_percent) > 0 && netItemsSubtotal > 0) {
      const autoDisc = Math.round((netItemsSubtotal * Number(cust.default_discount_percent)) / 100);
      setDiscountGlobal(autoDisc);
      toast.success(`Diskon pelanggan ${cust.default_discount_percent}% diterapkan (${formatRp(autoDisc)})`);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (cart.length === 0) {
      toast.error('Keranjang belanja masih kosong');
      return;
    }

    const finalPaid = paymentMethod === 'transfer' && !amountPaid ? grandTotal : paidNumeric;
    if (finalPaid < grandTotal) {
      toast.error('Jumlah pembayaran kurang dari Total Tagihan');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('invoice_number', invoiceNumber);
      formData.append('transaction_date', transactionDate.replace('T', ' ') + ':00');
      if (customerId) formData.append('customer_id', customerId);
      formData.append('discount_global', String(Number(discountGlobal) || 0));
      formData.append('notes', notes);
      formData.append(
        'items',
        JSON.stringify(
          cart.map((c) => ({
            product_id: c.product_id,
            product_unit_id: c.product_unit_id,
            quantity: Number(c.quantity),
            unit_price: Number(c.unit_price),
            discount_item: Number(c.discount_item || 0),
          }))
        )
      );
      formData.append(
        'payment',
        JSON.stringify({
          payment_method: paymentMethod,
          amount_paid: finalPaid,
          change_amount: paymentMethod === 'tunai' ? Math.max(0, finalPaid - grandTotal) : 0,
        })
      );
      if (transferProof) {
        formData.append('transfer_proof', transferProof);
      }

      let res;
      if (isEdit) {
        res = await api.put(`/sales/${id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success('Transaksi berhasil dikoreksi & stok disesuaikan');
        navigate(`/sales/${id}`);
      } else {
        res = await api.post('/sales', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success('Transaksi penjualan berhasil disimpan!');
        setSavedSale({
          id: res.data?.data?.id,
          invoice_number: res.data?.data?.invoice_number || invoiceNumber,
          grand_total: grandTotal,
          change_amount: paymentMethod === 'tunai' ? Math.max(0, finalPaid - grandTotal) : 0,
        });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal memproses transaksi');
    } finally {
      setSubmitting(false);
    }
  };

  const openInvoicePdf = async (saleId) => {
    try {
      const res = await api.get(`/sales/${saleId}/invoice`, { responseType: 'blob' });
      const blobUrl = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      window.open(blobUrl, '_blank');
    } catch {
      toast.error('Gagal membuka PDF nota');
    }
  };

  const resetFormForNewSale = () => {
    const d = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    setInvoiceNumber(`TRX-${d}-${String(Date.now()).slice(-4)}`);
    setCart([]);
    setCustomerId('');
    setDiscountGlobal(0);
    setNotes('');
    setAmountPaid('');
    setTransferProof(null);
    setSavedSale(null);
    loadMasterData();
  };

  if (loading) {
    return <div className="text-sm text-[#6B5744] animate-pulse">Memuat antarmuka Kasir &amp; Penjualan...</div>;
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          {isEdit && (
            <button
              type="button"
              onClick={() => navigate(`/sales/${id}`)}
              className="p-2 bg-white border border-[#E5DCC8] hover:bg-[#FAF6EC] rounded-xl cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5 text-[#4A2B11]" />
            </button>
          )}
          <div>
            <h1 className="text-2xl font-extrabold text-[#2C1A0B]">
              {isEdit ? `Koreksi Transaksi — ${invoiceNumber}` : 'Kasir & Penjualan (POS)'}
            </h1>
            <p className="text-sm text-[#6B5744]">
              {isEdit
                ? 'Ubah item, satuan, harga khusus, atau diskon. Stok gudang akan disesuaikan otomatis.'
                : 'Pilih material dan satuan jual, terapkan harga khusus/diskon, lalu simpan pembayaran.'}
            </p>
          </div>
        </div>
        {!isEdit && (
          <button
            type="button"
            onClick={resetFormForNewSale}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D8CEB8] bg-white hover:bg-[#FAF6EC] text-xs font-semibold text-[#4A2B11] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Kasir
          </button>
        )}
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT: Product Catalog */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-[#E5DCC8] p-4 space-y-4 shadow-xs">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C7A66]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari barang cepat: ketik nama material atau kode (cth. Semen, Besi, Pipa)..."
              className="w-full pl-10 pr-4 py-2.5 border border-[#D8CEB8] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4A2B11]"
            />
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryId('')}
              className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                categoryId === ''
                  ? 'bg-[#4A2B11] text-white'
                  : 'bg-[#FAF6EC] text-[#5D4935] hover:bg-[#EFE7D6]'
              }`}
            >
              Semua
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryId(String(c.id))}
                className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                  String(categoryId) === String(c.id)
                    ? 'bg-[#4A2B11] text-white'
                    : 'bg-[#FAF6EC] text-[#5D4935] hover:bg-[#EFE7D6]'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          {/* Product Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[650px] overflow-y-auto pr-1">
            {filteredProducts.length === 0 ? (
              <div className="col-span-full py-12 text-center text-sm text-[#8C7A66]">
                Material tidak ditemukan.
              </div>
            ) : (
              filteredProducts.map((p) => {
                const activePuId = selectedUnitMap[p.id] || p.product_units?.[0]?.id;
                const activePu = p.product_units?.find((u) => String(u.id) === String(activePuId));
                const outOfStock = Number(p.stock) <= 0 && !isEdit;

                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl border p-3.5 flex flex-col justify-between transition-all ${
                      outOfStock
                        ? 'bg-gray-50 border-gray-200 opacity-70'
                        : 'bg-[#FCF9F2] border-[#E5DCC8] hover:border-[#764A23]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#FAF3E4] text-[#6B5744] truncate">
                          {p.category_name}
                        </span>
                        <StockBadge stock={p.stock} minStock={p.min_stock_alert} />
                      </div>
                      <h3 className="text-sm font-extrabold text-[#2C1A0B] leading-snug">{p.name}</h3>
                      <p className="text-[11px] font-mono text-[#8C7A66] mt-0.5">
                        {p.code} &bull; Stok: {Number(p.stock).toLocaleString('id-ID')} {p.base_unit_name}
                      </p>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-[#EFE7D6] space-y-2">
                      {p.product_units?.length > 0 && (
                        <select
                          value={activePuId || ''}
                          onChange={(e) =>
                            setSelectedUnitMap({ ...selectedUnitMap, [p.id]: e.target.value })
                          }
                          className="w-full px-2 py-1.5 bg-white border border-[#D8CEB8] rounded-lg text-xs font-semibold text-[#4A2B11]"
                        >
                          {p.product_units.map((pu) => (
                            <option key={pu.id} value={pu.id}>
                              {pu.unit_name} — {formatRp(pu.sell_price)}
                            </option>
                          ))}
                        </select>
                      )}

                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-[10px] text-[#8C7A66]">Harga Jual</p>
                          <p className="text-sm font-extrabold text-[#4A2B11]">
                            {formatRp(activePu?.sell_price || 0)}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={outOfStock || !activePu}
                          onClick={() => addToCart(p)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#4A2B11] hover:bg-[#3B210C] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" /> Tambah
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT: Shopping Cart & Payment */}
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-5 bg-white rounded-2xl border border-[#E5DCC8] p-5 space-y-4 shadow-xs"
        >
          {/* Header Transaction Info */}
          <div className="grid grid-cols-2 gap-3 pb-3 border-b border-[#EFE7D6]">
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#8C7A66] mb-1">No. Transaksi</label>
              <input
                required
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                readOnly={isEdit}
                className="w-full px-3 py-1.5 bg-[#FAF8F3] border border-[#D8CEB8] rounded-lg text-xs font-mono font-bold text-[#2C1A0B]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#8C7A66] mb-1">Waktu Transaksi</label>
              <input
                type="datetime-local"
                required
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-[#FAF8F3] border border-[#D8CEB8] rounded-lg text-xs text-[#2C1A0B]"
              />
            </div>
          </div>

          {/* Customer Selector */}
          <div>
            <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Pelanggan</label>
            <select
              value={customerId}
              onChange={(e) => handleCustomerChange(e.target.value)}
              className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-xs bg-white"
            >
              <option value="">Pembeli Langsung (Umum)</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {Number(c.default_discount_percent) > 0 ? `(Diskon ${c.default_discount_percent}%)` : ''}
                </option>
              ))}
            </select>
            {selectedCustomer && (
              <p className="text-[11px] text-teal-700 mt-1 font-medium">
                Pelanggan Setia: {selectedCustomer.name} ({selectedCustomer.phone || '-'})
              </p>
            )}
          </div>

          {/* Cart Items */}
          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {cart.length === 0 ? (
              <div className="py-8 rounded-xl border border-dashed border-[#D8CEB8] bg-[#FAF8F3] text-center text-xs text-[#8C7A66]">
                <ShoppingBag className="h-6 w-6 mx-auto mb-1.5 text-[#B5A895]" />
                Pilih barang di sebelah kiri untuk dimasukkan ke keranjang.
              </div>
            ) : (
              cart.map((item, idx) => {
                const lineNet = Math.max(
                  0,
                  (Number(item.unit_price) || 0) * (Number(item.quantity) || 0) -
                    (Number(item.discount_item) || 0)
                );
                const isCustomPrice = Number(item.unit_price) !== Number(item.normal_price);

                return (
                  <div key={`${item.product_id}-${item.product_unit_id}`} className="p-3 rounded-xl bg-[#FAF8F3] border border-[#EDE5D2] space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-extrabold text-[#2C1A0B]">
                          {item.product_name}{' '}
                          <span className="font-semibold text-[#764A23]">({item.unit_name})</span>
                        </p>
                        <p className="text-[10px] text-[#8C7A66]">
                          Harga normal: {formatRp(item.normal_price)}
                          {isCustomPrice && (
                            <span className="ml-1.5 px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-bold">
                              Harga Khusus
                            </span>
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeCartItem(idx)}
                        className="text-red-500 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-12 gap-2 items-center">
                      {/* Qty +/- */}
                      <div className="col-span-4 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateCartItem(idx, 'quantity', Math.max(0.5, Number(item.quantity) - 1))
                          }
                          className="p-1 rounded-lg bg-white border border-[#D8CEB8] hover:bg-[#EFE7D6] cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          value={item.quantity}
                          onChange={(e) => updateCartItem(idx, 'quantity', e.target.value)}
                          className="w-full px-1.5 py-1 bg-white border border-[#D8CEB8] rounded-lg text-xs text-center font-bold"
                        />
                        <button
                          type="button"
                          onClick={() => updateCartItem(idx, 'quantity', Number(item.quantity) + 1)}
                          className="p-1 rounded-lg bg-white border border-[#D8CEB8] hover:bg-[#EFE7D6] cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      {/* Harga Khusus */}
                      <div className="col-span-4">
                        <label className="block text-[9px] font-bold text-[#8C7A66]">Harga Satuan (Rp)</label>
                        <input
                          type="number"
                          min="0"
                          value={item.unit_price}
                          onChange={(e) => updateCartItem(idx, 'unit_price', e.target.value)}
                          className="w-full px-2 py-1 bg-white border border-[#D8CEB8] rounded-lg text-xs text-right font-semibold"
                        />
                      </div>

                      {/* Diskon Item */}
                      <div className="col-span-4">
                        <label className="block text-[9px] font-bold text-[#8C7A66]">Diskon Item (Rp)</label>
                        <input
                          type="number"
                          min="0"
                          value={item.discount_item}
                          onChange={(e) => updateCartItem(idx, 'discount_item', e.target.value)}
                          className="w-full px-2 py-1 bg-white border border-[#D8CEB8] rounded-lg text-xs text-right"
                        />
                      </div>
                    </div>

                    <div className="text-right text-xs font-extrabold text-[#4A2B11]">
                      Subtotal: {formatRp(lineNet)}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Discount Global & Total */}
          <div className="pt-3 border-t border-[#EFE7D6] space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#6B5744]">Subtotal Kotor ({cart.length} item)</span>
              <span className="font-bold text-[#2C1A0B]">{formatRp(grossSubtotal)}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#6B5744]">Diskon Tambahan Transaksi (Rp)</span>
              <input
                type="number"
                min="0"
                value={discountGlobal}
                onChange={(e) => setDiscountGlobal(e.target.value)}
                className="w-32 px-2.5 py-1 border border-[#D8CEB8] rounded-lg text-right font-semibold text-red-700"
              />
            </div>
            {totalDiscount > 0 && (
              <div className="flex items-center justify-between text-red-600 font-semibold">
                <span>Total Seluruh Diskon</span>
                <span>-{formatRp(totalDiscount)}</span>
              </div>
            )}
            <div className="pt-2 border-t border-[#EFE7D6] flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase text-[#6B5744]">Total Tagihan</span>
              <span className="text-2xl font-extrabold text-[#4A2B11]">{formatRp(grandTotal)}</span>
            </div>
          </div>

          {/* Metode Pembayaran */}
          <div className="pt-3 border-t border-[#EFE7D6] space-y-3">
            <label className="block text-xs font-bold text-[#2C1A0B]">Metode Pembayaran</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('tunai')}
                className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  paymentMethod === 'tunai'
                    ? 'bg-[#4A2B11] text-white border-[#4A2B11]'
                    : 'bg-[#FAF6EC] text-[#5D4935] border-[#D8CEB8]'
                }`}
              >
                <Banknote className="h-4 w-4" /> Tunai (Cash)
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('transfer')}
                className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  paymentMethod === 'transfer'
                    ? 'bg-[#4A2B11] text-white border-[#4A2B11]'
                    : 'bg-[#FAF6EC] text-[#5D4935] border-[#D8CEB8]'
                }`}
              >
                <Landmark className="h-4 w-4" /> Transfer Bank
              </button>
            </div>

            {paymentMethod === 'tunai' ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#2C1A0B]">Uang Diterima dari Pelanggan (Rp)</label>
                  <button
                    type="button"
                    onClick={() => setAmountPaid(String(grandTotal))}
                    className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-[#FAF3E4] text-[#4A2B11] hover:bg-[#EFE7D6] cursor-pointer"
                  >
                    Uang Pas
                  </button>
                </div>
                <input
                  type="number"
                  min="0"
                  required
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                  placeholder="Masukkan nominal bayar tunai..."
                  className="w-full px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-sm font-bold text-[#2C1A0B]"
                />
                <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-between">
                  <span className="text-xs font-bold text-teal-800">UANG KEMBALIAN</span>
                  <span className="text-lg font-extrabold text-teal-800">{formatRp(changeAmount)}</span>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div>
                  <label className="block text-xs font-bold text-[#2C1A0B] mb-1">Nominal Transfer (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    value={amountPaid || grandTotal}
                    onChange={(e) => setAmountPaid(e.target.value)}
                    className="w-full px-3.5 py-2 border border-[#D8CEB8] rounded-xl text-sm font-bold text-[#2C1A0B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#2C1A0B] mb-1">
                    Unggah Bukti Transfer (JPG/PNG/PDF)
                  </label>
                  <label className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-dashed border-[#CBBBA0] bg-[#FAF8F3] hover:bg-[#FAF3E4] cursor-pointer text-xs">
                    <span className="flex items-center gap-2 text-[#5D4935] truncate">
                      <Upload className="h-4 w-4 text-[#4A2B11] shrink-0" />
                      {transferProof
                        ? transferProof.name
                        : existingProofPath
                        ? 'Bukti sudah tersimpan (klik untuk ganti)'
                        : 'Pilih foto struk / screenshot transfer...'}
                    </span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={(e) => setTransferProof(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            )}

            <div>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Catatan transaksi (opsional)..."
                className="w-full px-3 py-2 border border-[#D8CEB8] rounded-xl text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || cart.length === 0}
              className="w-full py-3 rounded-xl bg-[#4A2B11] hover:bg-[#3B210C] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting
                ? 'Memproses Transaksi...'
                : isEdit
                ? 'Simpan Koreksi & Sesuaikan Stok'
                : 'Simpan & Potong Stok'}
            </button>
          </div>
        </form>
      </div>

      {/* Success Modal with Print PDF */}
      {savedSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl border border-[#E5DCC8] shadow-xl w-full max-w-md p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-[#2C1A0B]">Transaksi Berhasil Disimpan!</h3>
              <p className="text-xs font-mono text-[#6B5744] mt-1">{savedSale.invoice_number}</p>
            </div>
            <div className="bg-[#FAF6EC] border border-[#EDE5D2] rounded-xl p-4 space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-[#6B5744]">Total Tagihan:</span>
                <span className="font-extrabold text-[#4A2B11]">{formatRp(savedSale.grand_total)}</span>
              </div>
              {savedSale.change_amount > 0 && (
                <div className="flex justify-between text-teal-700">
                  <span>Kembalian:</span>
                  <span className="font-extrabold">{formatRp(savedSale.change_amount)}</span>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => openInvoicePdf(savedSale.id)}
                className="py-2.5 px-3 rounded-xl border border-[#4A2B11] text-[#4A2B11] hover:bg-[#FAF6EC] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileText className="h-4 w-4" /> Cetak / Unduh Nota PDF
              </button>
              <button
                type="button"
                onClick={resetFormForNewSale}
                className="py-2.5 px-3 rounded-xl bg-[#4A2B11] hover:bg-[#3B210C] text-white text-xs font-bold cursor-pointer"
              >
                Transaksi Baru
              </button>
            </div>
            <button
              type="button"
              onClick={() => navigate(`/sales/${savedSale.id}`)}
              className="text-xs font-semibold text-[#764A23] hover:underline cursor-pointer"
            >
              Lihat Detail Transaksi &rarr;
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
