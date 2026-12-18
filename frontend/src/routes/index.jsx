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
import UserManagement from '../pages/Users/UserManagement';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />

          {/* Master Data Barang & Multi-Satuan (FR-04 - FR-07) */}
          <Route path="/products" element={<ProductList />} />
          <Route path="/products/new" element={<ProductForm />} />
          <Route path="/products/:id" element={<ProductDetail />} />
          <Route path="/products/:id/edit" element={<ProductForm />} />
          <Route path="/categories-units" element={<CategoriesUnitsPage />} />

          {/* Pemasok, Barang Masuk & Riwayat Harga Beli (FR-08 - FR-11) */}
          <Route path="/suppliers" element={<SupplierList />} />
          <Route path="/purchases" element={<PurchaseList />} />
          <Route path="/purchases/new" element={<PurchaseForm />} />

          {/* Kelola Pengguna & Hak Akses - Owner Only (FR-02 - FR-03) */}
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
