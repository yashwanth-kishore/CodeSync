import React, { useState } from 'react';
import { Mail, Lock } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';

export const LoginForm = ({ onViewChange }) => {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = {};
    
    if (!email.trim()) newErrors.email = 'Email is required';
    if (!password) newErrors.password = 'Password is required';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setLoading(true);
    
    const result = await login(email, password);
    setLoading(false);
    
    if (!result.success) {
      setErrors({ form: result.error });
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {errors.form && (
        <div style={{ color: 'var(--danger)', fontSize: '0.85rem', textAlign: 'center' }}>
          {errors.form}
        </div>
      )}

      <Input
        label="Email Address"
        type="email"
        placeholder="you@example.com"
        icon={Mail}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={errors.email}
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <Input
          label="Password"
          type="password"
          placeholder="••••••••"
          icon={Lock}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        <div style={{ textAlign: 'right' }}>
          <button
            type="button"
            onClick={() => onViewChange('forgot-password')}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--accent-light)',
              fontSize: '0.8rem',
              cursor: 'pointer',
              fontWeight: 500
            }}
          >
            Forgot Password?
          </button>
        </div>
      </div>

      <Button type="submit" loading={loading} fullWidth>
        Sign In
      </Button>

      <div style={{ textAlign: 'center', fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
        Don't have an account?{' '}
        <button
          type="button"
          onClick={() => onViewChange('signup')}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--accent-light)',
            fontWeight: 600,
            cursor: 'pointer'
          }}
        >
          Create account
        </button>
      </div>
    </form>
  );
};

export default LoginForm;
