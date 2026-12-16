import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export const PublicOnlyRoute = () => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="auth-page" role="status" aria-label="Loading">
        <div className="auth-card">
          <div className="skeleton" style={{ height: 24, width: '50%', margin: '0 auto 12px' }} />
          <div className="skeleton" style={{ height: 14, width: '75%', margin: '0 auto' }} />
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
};
