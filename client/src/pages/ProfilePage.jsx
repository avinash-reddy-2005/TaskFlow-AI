import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Mail, Calendar, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { aiService } from '../services/aiService';
import { formatDate, getInitials } from '../utils/formatters';

export const ProfilePage = () => {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [aiStatus, setAiStatus] = useState(null);

  useEffect(() => {
    aiService
      .getStatus()
      .then(setAiStatus)
      .catch(() => setAiStatus(null));
  }, []);

  const handleLogout = async () => {
    await logout();
    toast.info('Signed out successfully.');
    navigate('/login');
  };

  return (
    <div style={{ maxWidth: 680, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
        <div
          className="user-avatar"
          style={{ width: 64, height: 64, fontSize: '1.35rem', flexShrink: 0 }}
        >
          {getInitials(user?.name)}
        </div>
        <div style={{ flex: 1 }}>
          <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{user?.name}</h2>
          <p style={{ margin: '4px 0 0', color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>
            {user?.email}
          </p>
        </div>
        <button type="button" className="btn btn-danger" onClick={handleLogout}>
          <LogOut size={16} /> Logout
        </button>
      </div>

      <div className="card">
        <h3 className="card-title" style={{ marginBottom: 14 }}>Account Details</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: '0.92rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <User size={16} color="var(--color-text-muted)" />
            <span style={{ color: 'var(--color-text-muted)', width: 130 }}>Full Name</span>
            <strong>{user?.name}</strong>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Mail size={16} color="var(--color-text-muted)" />
            <span style={{ color: 'var(--color-text-muted)', width: 130 }}>Email</span>
            <strong>{user?.email}</strong>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Calendar size={16} color="var(--color-text-muted)" />
            <span style={{ color: 'var(--color-text-muted)', width: 130 }}>Member Since</span>
            <strong>{formatDate(user?.createdAt)}</strong>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShieldCheck size={16} color="var(--color-success)" />
            <span style={{ color: 'var(--color-text-muted)', width: 130 }}>Session Auth</span>
            <span>HTTP-only JWT Cookie + CSRF Protection</span>
          </div>
          {aiStatus && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ color: 'var(--color-text-muted)', width: 156 }}>AI Integration</span>
              <span className={`badge ${aiStatus.isMock ? 'badge-mock' : 'badge-groq'}`}>
                {aiStatus.provider} ({aiStatus.model})
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
