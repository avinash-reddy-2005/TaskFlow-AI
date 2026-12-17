import { useState } from 'react';
import { KeyRound, Sparkles, Copy, Check, RefreshCw } from 'lucide-react';
import { authService } from '../../services/authService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getApiErrorMessage } from '../../services/api';

const generateStrongPassword = (length = 14) => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
  const array = new Uint32Array(length);
  window.crypto.getRandomValues(array);
  return Array.from(array, (x) => chars[x % chars.length]).join('');
};

export const GooglePasswordSetupModal = ({ onComplete }) => {
  const { refreshUser } = useAuth();
  const toast = useToast();

  const [mode, setMode] = useState('choose'); // 'choose' | 'auto'
  const [customPassword, setCustomPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [autoPassword, setAutoPassword] = useState(() => generateStrongPassword());
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(autoPassword);
      setCopied(true);
      toast.info('Password copied to clipboard!');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error('Unable to copy automatically. Please copy the password manually.');
    }
  };

  const handleRegenerate = () => {
    setAutoPassword(generateStrongPassword());
    setCopied(false);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');

    const passwordToSave = mode === 'auto' ? autoPassword : customPassword;

    if (mode === 'choose') {
      if (customPassword.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (customPassword !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSaving(true);
    try {
      await authService.setPassword({ newPassword: passwordToSave });
      await refreshUser();
      toast.success('Password saved! You can now sign in with Google or email & password.');
      onComplete();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to save password.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="pwd-setup-title">
      <div className="modal-card" style={{ maxWidth: 460 }}>
        <div className="modal-header" style={{ marginBottom: 8 }}>
          <h2 id="pwd-setup-title" className="modal-title">
            Set Up Your Account Password
          </h2>
        </div>
        <p style={{ margin: '0 0 18px', fontSize: '0.88rem', color: 'var(--color-text-secondary)' }}>
          Your Google account is ready! Choose how you&apos;d like to set a backup password so you can also sign in with your email anytime.
        </p>

        {/* Soft UI Mode Switcher */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 10,
            marginBottom: 18,
          }}
        >
          <button
            type="button"
            onClick={() => {
              setMode('choose');
              setError('');
            }}
            className="btn"
            style={{
              background: 'var(--color-surface)',
              color: mode === 'choose' ? 'var(--color-primary)' : 'var(--color-text-secondary)',
              boxShadow: mode === 'choose' ? 'var(--shadow-inset-sm)' : 'var(--shadow-xs)',
              fontWeight: mode === 'choose' ? 700 : 500,
            }}
          >
            <KeyRound size={15} />
            <span>Choose Password</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('auto');
              setError('');
            }}
            className="btn"
            style={{
              background: 'var(--color-surface)',
              color: mode === 'auto' ? 'var(--color-primary)' : 'var(--color-text-secondary)',
              boxShadow: mode === 'auto' ? 'var(--shadow-inset-sm)' : 'var(--shadow-xs)',
              fontWeight: mode === 'auto' ? 700 : 500,
            }}
          >
            <Sparkles size={15} />
            <span>Auto-Generate</span>
          </button>
        </div>

        {error && (
          <div className="alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
          {mode === 'choose' ? (
            <>
              <div className="form-group">
                <label className="form-label" htmlFor="google-custom-pwd">
                  New Password
                </label>
                <input
                  id="google-custom-pwd"
                  type="password"
                  className="input"
                  value={customPassword}
                  onChange={(e) => setCustomPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  autoComplete="new-password"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="google-confirm-pwd">
                  Confirm Password
                </label>
                <input
                  id="google-confirm-pwd"
                  type="password"
                  className="input"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  required
                />
              </div>
            </>
          ) : (
            <div className="form-group">
              <label className="form-label">Generated Strong Password</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  className="input"
                  value={autoPassword}
                  readOnly
                  style={{ fontFamily: 'monospace', fontWeight: 600, letterSpacing: '0.04em' }}
                />
                <button
                  type="button"
                  className="icon-btn"
                  onClick={handleRegenerate}
                  title="Generate another password"
                  aria-label="Generate another password"
                  style={{ width: 42, height: 42, flexShrink: 0, boxShadow: 'var(--shadow-xs)' }}
                >
                  <RefreshCw size={16} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={handleCopy}
                  title="Copy password"
                  aria-label="Copy password"
                  style={{ width: 42, height: 42, flexShrink: 0, boxShadow: 'var(--shadow-xs)' }}
                >
                  {copied ? <Check size={16} color="var(--color-success)" /> : <Copy size={16} />}
                </button>
              </div>
              <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                Save or copy this password before continuing so you can use it to sign in later.
              </span>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, gap: 12 }}>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={onComplete}
              disabled={saving}
            >
              Skip for now
            </button>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              <span>{saving ? 'Saving...' : 'Save Password & Continue'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
