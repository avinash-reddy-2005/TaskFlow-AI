import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft } from 'lucide-react';
import { authService } from '../services/authService';
import { getApiErrorMessage } from '../services/api';

export const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sentMessage, setSentMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSentMessage('');

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authService.forgotPassword(email.trim());
      setSentMessage(res.message || 'Check your inbox for a password reset link.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to send reset link. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <span className="brand-icon" style={{ width: 46, height: 46, margin: '0 auto' }}>
            <img
              src="https://i.pinimg.com/1200x/a4/d0/62/a4d06255a42465b02f83285b54527f12.jpg"
              alt="TaskFlow AI Logo"
            />
          </span>
          <h1>Reset your password</h1>
          <p>Enter your account email and we&apos;ll send you a 15-minute reset link.</p>
        </div>

        {error && (
          <div className="alert-error" role="alert">
            {error}
          </div>
        )}

        {sentMessage ? (
          <div
            style={{
              background: 'var(--color-success-soft)',
              color: 'var(--color-success)',
              border: '1px solid rgba(21, 128, 61, 0.25)',
              borderRadius: 'var(--radius-md)',
              padding: '14px',
              fontSize: '0.9rem',
              textAlign: 'center',
              marginBottom: 16,
            }}
          >
            {sentMessage}
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="forgot-email">
                Email Address
              </label>
              <input
                id="forgot-email"
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Mail size={16} />
              <span>{submitting ? 'Sending link...' : 'Send Reset Link'}</span>
            </button>
          </form>
        )}

        <p style={{ textAlign: 'center', margin: '20px 0 0', fontSize: '0.88rem' }}>
          <Link
            to="/login"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              color: 'var(--color-primary)',
              fontWeight: 600,
            }}
          >
            <ArrowLeft size={15} />
            <span>Back to Sign In</span>
          </Link>
        </p>
      </div>
    </div>
  );
};
