import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../../api/axios';
import StockBadge from '../../components/StockBadge';
import { ArrowLeft, Pencil } from 'lucide-react';
import toast from 'react-hot-toast';

function formatRp(val) {
  return 'Rp ' + Number(val || 0).toLocaleString('id-ID');
}

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [pRes, hRes] = await Promise.all([
          api.get(`/products/${id}`),
          api.get(`/purchases/product/${id}`).catch(() => ({ data: { data: [] } })),
        ]);
        setProduct(pRes.data?.data);
        setHistory(hRes.data?.data || []);
      } catch {
        toast.error('Gagal memuat detail barang');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  if (loading) return <div className="text-[#6B5744] text-sm">Memuat detail barang...</div>;
  if (!product) return <div className="text-red-600 font-semibold">Barang tidak ditemukan.</div>;

  return (
    <div className="max-w-4xl space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/products')}
            className="p-2 bg-white border border-[#E5DCC8] hover:bg-[#FAF6EC] rounded-xl cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5 text-[#4A2B11]" />
          </button>
          <div>
            <h1 className="text-2xl font-extrabold text-[#2C1A0B]">{product.name}</h1>
            <p className="text-xs font-mono text-[#8C7A66]">{product.code}</p>
          </div>
        </div>
        <Link
          to={`/products/${id}/edit`}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#4A2B11] hover:bg-[#3B210C] text-white rounded-xl font-semibold text-sm"
        >
          <Pencil className="h-4 w-4" /> Edit Barang
        </Link>
      </div>

      <div className="bg-white rounded-2xl shadow-xs border border-[#E5DCC8] p-6 space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <p className="text-xs text-[#8C7A66]">Kategori</p>
            <p className="font-semibold text-[#2C1A0B]">{product.category_name || '-'}</p>
          </div>
          <div>
            <p className="text-xs text-[#8C7A66]">Satuan Dasar</p>
            <p className="font-semibold text-[#2C1A0B]">{product.base_unit_name || '-'}</p>
          </div>
          <div>
            <p className="text-xs text-[#8C7A66]">Stok Saat Ini</p>
            <p className="text-lg font-extrabold text-[#2C1A0B]">
              {Number(product.stock).toLocaleString('id-ID')} {product.base_unit_name}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#8C7A66] mb-1">Status Stok</p>
            <StockBadge stock={product.stock} minStock={product.min_stock_alert} />
          </div>
        </div>

        {product.product_units?.length > 0 && (
          <div>
            <h3 className="text-sm font-bold text-[#2C1A0B] mb-2">Daftar Satuan &amp; Harga Jual</h3>
            <div className="overflow-hidden border border-[#EFE7D6] rounded-xl">
              <table className="w-full text-sm">
                <thead className="bg-[#FAF6EC] text-[#6B5744] text-xs uppercase">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-bold">Satuan</th>
                    <th className="text-right px-4 py-2.5 font-bold">Faktor Konversi</th>
                    <th className="text-right px-4 py-2.5 font-bold">Harga Jual</th>
                    <th className="text-center px-4 py-2.5 font-bold">Dasar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EAD9]">
                  {product.product_units.map((pu) => (
                    <tr key={pu.id}>
                      <td className="px-4 py-2.5 font-semibold text-[#2C1A0B]">{pu.unit_name}</td>
                      <td className="px-4 py-2.5 text-right text-[#5D4935]">{Number(pu.conversion_factor)}</td>
                      <td className="px-4 py-2.5 text-right font-bold text-[#4A2B11]">{formatRp(pu.sell_price)}</td>
                      <td className="px-4 py-2.5 text-center">{pu.is_base_unit ? '✓' : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Purchase Price History */}
      <div className="bg-white rounded-2xl shadow-xs border border-[#E5DCC8] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EFE7D6] flex items-center justify-between">
          <h2 className="text-base font-bold text-[#2C1A0B]">Riwayat Harga Beli dari Pemasok</h2>
          <Link to="/purchases" className="text-xs font-semibold text-[#764A23] hover:underline">
            Bandingkan Semua Pemasok &rarr;
          </Link>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-[#FAF6EC] text-[#6B5744] text-xs uppercase">
            <tr>
              <th className="text-left px-6 py-3 font-bold">Tanggal</th>
              <th className="text-left px-6 py-3 font-bold">No. Faktur</th>
              <th className="text-left px-6 py-3 font-bold">Pemasok</th>
              <th className="text-right px-6 py-3 font-bold">Qty</th>
              <th className="text-right px-6 py-3 font-bold">Harga Beli</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1EAD9]">
            {history.length === 0 ? (
              <tr><td colSpan={5} className="px-6 py-6 text-center text-[#8C7A66]">Belum ada riwayat pembelian barang ini.</td></tr>
            ) : history.map((h, i) => (
              <tr key={i} className="hover:bg-[#FCF9F2]">
                <td className="px-6 py-3">{new Date(h.purchase_date).toLocaleDateString('id-ID')}</td>
                <td className="px-6 py-3 font-mono text-xs font-semibold">{h.invoice_number}</td>
                <td className="px-6 py-3 font-semibold text-[#2C1A0B]">{h.supplier_name}</td>
                <td className="px-6 py-3 text-right">{Number(h.quantity)} {h.unit_name}</td>
                <td className="px-6 py-3 text-right font-bold text-[#4A2B11]">{formatRp(h.purchase_price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
