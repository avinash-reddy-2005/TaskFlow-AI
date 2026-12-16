import { Link } from 'react-router-dom';
import { FileQuestion, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const NotFoundPage = () => {
  const { isAuthenticated } = useAuth();

  return (
    <div className="auth-page">
      <div className="auth-card" style={{ textAlign: 'center' }}>
        <div
          className="empty-state-icon"
          style={{ margin: '0 auto 14px', width: 56, height: 56 }}
        >
          <FileQuestion size={28} />
        </div>
        <h1 style={{ margin: '0 0 8px', fontSize: '1.6rem' }}>404 — Page Not Found</h1>
        <p style={{ margin: '0 0 22px', color: 'var(--color-text-muted)', fontSize: '0.92rem' }}>
          The page you are looking for does not exist or may have been moved.
        </p>
        <Link to={isAuthenticated ? '/dashboard' : '/login'} className="btn btn-primary">
          <ArrowLeft size={16} />
          <span>{isAuthenticated ? 'Back to Dashboard' : 'Go to Login'}</span>
        </Link>
      </div>
    </div>
  );
};
