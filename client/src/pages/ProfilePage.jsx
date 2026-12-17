import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Mail, Calendar, LogOut, ShieldCheck, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authService } from '../services/authService';
import { getApiErrorMessage } from '../services/api';
import { formatDate, getInitials } from '../utils/formatters';

export const ProfilePage = () => {
  const { user, logout, refreshUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdError, setPwdError] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  const handleLogout = async () => {
    await logout();
    toast.info('Signed out successfully.');
    navigate('/login');
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPwdError('');

    if (user?.hasPassword && !currentPassword) {
      setPwdError('Please enter your current password.');
      return;
    }
    if (newPassword.length < 6) {
      setPwdError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('New passwords do not match.');
      return;
    }

    setSavingPwd(true);
    try {
      await authService.setPassword({
        currentPassword: user?.hasPassword ? currentPassword : undefined,
        newPassword,
      });
      await refreshUser();
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success(
        user?.hasPassword
          ? 'Password updated successfully!'
          : 'Password created! You can now sign in with email & password too.'
      );
    } catch (err) {
      setPwdError(getApiErrorMessage(err, 'Failed to update password.'));
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div style={{ maxWidth: 680, display: 'flex', flexDirection: 'column', gap: 20 }}>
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
            <span style={{ color: 'var(--color-text-muted)', width: 130 }}>Account Status</span>
            <span>Verified &amp; Protected</span>
          </div>
        </div>
      </div>

      {/* Password Setup / Update Card */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">
              {user?.hasPassword ? 'Change Password' : 'Set Account Password'}
            </h3>
            <p className="card-subtitle">
              {user?.hasPassword
                ? 'Update your existing sign-in password.'
                : 'You signed in with Google. Create a password if you also want to log in with email & password.'}
            </p>
          </div>
        </div>

        {pwdError && (
          <div className="alert-error" role="alert">
            {pwdError}
          </div>
        )}

        <form onSubmit={handlePasswordSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {user?.hasPassword && (
            <div className="form-group">
              <label className="form-label" htmlFor="current-password">
                Current Password
              </label>
              <input
                id="current-password"
                type="password"
                className="input"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                autoComplete="current-password"
              />
            </div>
          )}

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="new-password">
                New Password
              </label>
              <input
                id="new-password"
                type="password"
                className="input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                autoComplete="new-password"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="confirm-new-password">
                Confirm Password
              </label>
              <input
                id="confirm-new-password"
                type="password"
                className="input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                autoComplete="new-password"
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
            <button type="submit" className="btn btn-primary" disabled={savingPwd}>
              <KeyRound size={16} />
              <span>
                {savingPwd
                  ? 'Saving...'
                  : user?.hasPassword
                  ? 'Update Password'
                  : 'Create Password'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
