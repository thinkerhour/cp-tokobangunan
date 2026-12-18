import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from '../components/Layout';
import ProtectedRoute from '../components/ProtectedRoute';
import OwnerRoute from '../components/OwnerRoute';
import Login from '../pages/Login';
import Dashboard from '../pages/Dashboard';
import ProductList from '../pages/Products/ProductList';
import ProductForm from '../pages/Products/ProductForm';
import ProductDetail from '../pages/Products/ProductDetail';
import CategoriesUnitsPage from '../pages/MasterData/CategoriesUnitsPage';
import SupplierList from '../pages/Suppliers/SupplierList';
import PurchaseList from '../pages/Purchases/PurchaseList';
import PurchaseForm from '../pages/Purchases/PurchaseForm';
import SaleForm from '../pages/Sales/SaleForm';
import SaleList from '../pages/Sales/SaleList';
import SaleDetail from '../pages/Sales/SaleDetail';
import StockOverview from '../pages/Stock/StockOverview';
import SalesRecap from '../pages/Reports/SalesRecap';
import OwnerReports from '../pages/Reports/OwnerReports';
import CustomerList from '../pages/Customers/CustomerList';
import UserManagement from '../pages/Users/UserManagement';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />

          {/* Sprint 2: Kasir, Penjualan, Pembayaran & Nota PDF (FR-12 - FR-19) */}
          <Route path="/pos" element={<SaleForm />} />
          <Route path="/sales" element={<SaleList />} />
          <Route path="/sales/:id" element={<SaleDetail />} />
          <Route path="/sales/:id/edit" element={<SaleForm />} />

          {/* Sprint 3: Stok, Penyesuaian, Retur, Rekap Harian & Pelanggan (FR-20 - FR-25, FR-29 - FR-30) */}
          <Route path="/stocks" element={<StockOverview />} />
          <Route path="/recap" element={<SalesRecap />} />
          <Route path="/customers" element={<CustomerList />} />

          {/* Sprint 1: Master Data Barang & Multi-Satuan (FR-04 - FR-07) */}
          <Route path="/products" element={<ProductList />} />
          <Route path="/products/new" element={<ProductForm />} />
          <Route path="/products/:id" element={<ProductDetail />} />
          <Route path="/products/:id/edit" element={<ProductForm />} />
          <Route path="/categories-units" element={<CategoriesUnitsPage />} />

          {/* Sprint 1: Pemasok, Barang Masuk & Riwayat Harga Beli (FR-08 - FR-11) */}
          <Route path="/suppliers" element={<SupplierList />} />
          <Route path="/purchases" element={<PurchaseList />} />
          <Route path="/purchases/new" element={<PurchaseForm />} />

          {/* Owner Only: Laporan Profit/Margin & Ekspor (FR-26 - FR-28) & Kelola Pengguna (FR-02 - FR-03) */}
          <Route
            path="/owner-reports"
            element={
              <OwnerRoute>
                <OwnerReports />
              </OwnerRoute>
            }
          />
          <Route
            path="/users"
            element={
              <OwnerRoute>
                <UserManagement />
              </OwnerRoute>
            }
          />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
