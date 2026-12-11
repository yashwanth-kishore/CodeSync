import React, { useState } from 'react';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './hooks/useAuth';
import { SocketProvider } from './context/SocketContext';
import { EditorProvider } from './context/EditorContext';
import { PreferencesProvider } from './context/PreferencesContext';

import { AuthLayout } from './components/auth/AuthLayout';
import { LoginForm } from './components/auth/LoginForm';
import { RegisterForm } from './components/auth/RegisterForm';
import { PasswordReset } from './components/auth/PasswordReset';

import { Dashboard } from './components/dashboard/Dashboard';
import { Workspace } from './components/editor/Workspace';

const MainAppContent = () => {
  const { user, loading } = useAuth();
  const [authView, setAuthView] = useState('login'); // 'login' | 'signup' | 'forgot-password'
  const [activeRoomCode, setActiveRoomCode] = useState(null); // Code of room user is editing
  const [userRole, setUserRole] = useState('editor'); // 'editor' | 'viewer'

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const room = params.get('room');
    const role = params.get('role');
    
    if (room) {
      setActiveRoomCode(room);
    }
    if (role === 'viewer' || role === 'editor') {
      setUserRole(role);
    }
  }, []);

  if (loading) {
    return (
      <div 
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100vh',
          backgroundColor: 'var(--bg-primary)',
          color: 'var(--text-secondary)',
          fontFamily: 'sans-serif'
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
          <span className="spinner" style={{ width: '24px', height: '24px', borderTopColor: 'var(--accent)' }}></span>
          <span>Loading Session...</span>
        </div>
      </div>
    );
  }

  // 1. Auth Routing
  if (!user) {
    switch (authView) {
      case 'signup':
        return (
          <AuthLayout title="Create your Account" subtitle="Join teams to write code collaboratively">
            <RegisterForm onViewChange={setAuthView} />
          </AuthLayout>
        );
      case 'forgot-password':
        return (
          <AuthLayout title="Reset your Password" subtitle="Recover access to your workspaces">
            <PasswordReset onViewChange={setAuthView} />
          </AuthLayout>
        );
      case 'login':
      default:
        return (
          <AuthLayout title="Sign In to Editor" subtitle="Welcome back! Resume your coding projects">
            <LoginForm onViewChange={setAuthView} />
          </AuthLayout>
        );
    }
  }

  // 2. Active Workspace Routing
  if (activeRoomCode) {
    return (
      <Workspace 
        activeRoomCode={activeRoomCode} 
        userRole={userRole} 
        onLeaveRoom={() => {
          // Clear query params from URL so refresh stays on dashboard
          window.history.replaceState({}, document.title, window.location.pathname);
          setActiveRoomCode(null);
        }} 
      />
    );
  }

  // 3. Default Dashboard View
  return <Dashboard onJoinRoom={setActiveRoomCode} />;
};

export const App = () => {
  return (
    <AuthProvider>
      <PreferencesProvider>
        <SocketProvider>
          <EditorProvider>
            <MainAppContent />
          </EditorProvider>
        </SocketProvider>
      </PreferencesProvider>
    </AuthProvider>
  );
};

export default App;
