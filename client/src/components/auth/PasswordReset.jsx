import React, { useState } from 'react';
import { Mail, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';

export const PasswordReset = ({ onViewChange }) => {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Email is required');
      return;
    }

    setError('');
    setLoading(true);

    const result = await forgotPassword(email);
    setLoading(false);

    if (result.success) {
      setSuccessMsg(result.message);
    } else {
      setError(result.error);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {successMsg ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', textAlign: 'center' }}>
          <div style={{ color: 'var(--success)', fontSize: '0.9rem', lineHeight: '1.4' }}>
            {successMsg}
          </div>
          <Button onClick={() => onViewChange('login')} variant="secondary" fullWidth>
            Back to Sign In
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: '1.4', marginBottom: '0.25rem' }}>
            Enter your email address and we'll send you a link to reset your password.
          </p>

          {error && (
            <div style={{ color: 'var(--danger)', fontSize: '0.85rem', textAlign: 'center' }}>
              {error}
            </div>
          )}

          <Input
            label="Email Address"
            type="email"
            placeholder="you@example.com"
            icon={Mail}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={error}
          />

          <Button type="submit" loading={loading} fullWidth>
            Send Reset Link
          </Button>

          <button
            type="button"
            onClick={() => onViewChange('login')}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              background: 'none',
              border: 'none',
              color: 'var(--text-secondary)',
              fontSize: '0.875rem',
              cursor: 'pointer',
              marginTop: '0.5rem',
              fontWeight: 500
            }}
          >
            <ArrowLeft size={16} /> Back to Sign In
          </button>
        </form>
      )}
    </div>
  );
};

export default PasswordReset;
