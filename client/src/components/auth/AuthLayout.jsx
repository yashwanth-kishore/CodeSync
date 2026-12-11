import React from 'react';
import { Terminal } from 'lucide-react';
import './AuthLayout.css';

export const AuthLayout = ({ children, title, subtitle }) => {
  return (
    <div className="auth-bg-container">
      {/* Decorative moving blur dots */}
      <div className="glow-sphere sphere-1"></div>
      <div className="glow-sphere sphere-2"></div>

      <div className="auth-card glass-panel animate-fade-in">
        <div className="auth-brand">
          <Terminal size={32} className="brand-logo" />
          <h1 className="brand-name font-heading">CollabEditor</h1>
        </div>

        <div className="auth-header">
          <h2 className="auth-title font-heading">{title}</h2>
          {subtitle && <p className="auth-subtitle">{subtitle}</p>}
        </div>

        <div className="auth-content">
          {children}
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;
