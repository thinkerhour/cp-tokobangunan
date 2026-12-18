import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function OwnerRoute({ children }) {
  const { isOwner, loading } = useAuth();
  if (loading) return null;
  if (!isOwner()) return <Navigate to="/dashboard" replace />;
  return children;
}
