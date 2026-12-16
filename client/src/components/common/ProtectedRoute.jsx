import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export const ProtectedRoute = () => {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="auth-page" role="status" aria-label="Checking session">
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <div className="skeleton" style={{ height: 24, width: '60%', margin: '0 auto 12px' }} />
          <div className="skeleton" style={{ height: 14, width: '80%', margin: '0 auto' }} />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
};
