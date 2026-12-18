import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F6F2E7] flex items-center justify-center text-[#4A2B11] text-sm font-medium">
        Memuat sesi pengguna...
      </div>
    );
  }
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}
