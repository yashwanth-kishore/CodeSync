import React, { useState } from 'react';
import { LogOut, Plus, LogIn, Sparkles, Terminal, Search, Bell } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { CollaborativeProjects } from './CollaborativeProjects';
import { RecentActivity } from './RecentActivity';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import './Dashboard.css';

export const Dashboard = ({ onJoinRoom }) => {
  const { user, logout } = useAuth();
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [roomCodeInput, setRoomCodeInput] = useState('');

  // Create project form states
  const [projName, setProjName] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projPrivacy, setProjPrivacy] = useState('private');
  const [generatedRoomId, setGeneratedRoomId] = useState('');

  const [projects, setProjects] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('recent');
  const workspaceTabs = ['recent', 'private', 'shared', 'starred'];
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  const handleOpenCreateModal = () => {
    // Generate a random room ID (e.g. ROOM-ABCD-1234)
    const randomCode = Math.random().toString(36).substring(2, 6).toUpperCase() + '-' + Math.random().toString(36).substring(2, 6).toUpperCase();
    setGeneratedRoomId(`ROOM-${randomCode}`);
    setProjName('');
    setProjDesc('');
    setProjPrivacy('private');
    setIsCreateModalOpen(true);
  };

  // Mock timeline activities (can be moved to DB later)
  const activities = [
    { id: '1', type: 'edit', userName: 'Dev James', text: 'updated App.jsx in Realtime Sandbox', time: '10 mins ago' },
    { id: '2', type: 'join', userName: 'Dev Sarah', text: 'joined UI Components room', time: '1 hour ago' },
    { id: '3', type: 'commit', userName: 'You', text: 'created WebSocket Server room', time: '2 hours ago' }
  ];

  React.useEffect(() => {
    const fetchProjects = async () => {
      try {
        const token = localStorage.getItem('collab_editor_token');
        const res = await fetch('/api/projects', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        const data = await res.json();
        if (data.success) {
          // Map DB models to expected shape (id, name, roomCode)
          const mapped = data.projects.map(p => ({
            id: p.id,
            name: p.name,
            roomCode: p.roomCode || p.id,
            description: p.description || 'Project workspace',
            activeUsers: 1,
            lastOpenedFile: p.lastOpenedFile || 'README.md',
            lastUpdated: p.lastUpdated || 'Recently',
            visibility: p.visibility || 'private',
            isStarred: p.isStarred || false
          }));
          setProjects(mapped);
        }
      } catch (err) {
        console.error('Failed to fetch projects', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchProjects();
  }, []);

  const handleJoinSubmit = (e) => {
    e.preventDefault();
    if (!roomCodeInput.trim()) return;
    const cleanCode = roomCodeInput.trim();
    onJoinRoom(cleanCode);
    setIsJoinModalOpen(false);
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!projName.trim()) return;

    try {
      const token = localStorage.getItem('collab_editor_token');
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ 
          name: projName.trim(), 
          description: projDesc.trim(),
          visibility: projPrivacy,
          roomId: generatedRoomId 
        })
      });
      const data = await res.json();
      if (data.success) {
        setProjName('');
        setProjDesc('');
        setIsCreateModalOpen(false);
        // Redirect to new workspace using canonical roomCode
        onJoinRoom(data.project?.roomCode || data.project?.id || generatedRoomId);
      }
    } catch (err) {
      console.error('Failed to create project', err);
    }
  };

  const filteredProjects = projects.filter(p => {
    // apply tab filter
    if (activeTab === 'starred' && !p.isStarred) return false;
    if (activeTab === 'private' && p.visibility !== 'private') return false;
    if (activeTab === 'shared' && p.visibility !== 'shared') return false;
    
    // apply search query
    if (searchQuery && !p.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    
    return true;
  });

  return (
    <div className="dashboard-layout animate-fade-in">
      {/* Header */}
      <header className="dashboard-header">
        <div className="brand">
          <Terminal className="brand-logo" />
          <h2 className="font-heading">CollabEditor Dashboard</h2>
        </div>
        <div className="user-menu">
          <div className="user-profile" onClick={() => setIsProfileModalOpen(true)} style={{ cursor: 'pointer' }}>
            <img src={user?.avatar} alt={user?.name} className="user-avatar" />
            <span className="user-name font-heading">{user?.name}</span>
          </div>
          <button className="logout-btn" onClick={() => setIsLogoutModalOpen(true)} title="Sign Out">
            <LogOut size={16} />
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="dashboard-main-container">
        <div className="dashboard-content">
            
          {/* Welcome and actions */}
          <div className="dashboard-welcome glass-panel">
              <div className="welcome-text">
                <div className="sparkle-title">
                  <Sparkles size={18} className="sparkle-icon" />
                  <h2 className="font-heading">Welcome back, {user?.name}!</h2>
                </div>
                <p>Create a new collaboration room or input an invite code to join your team members instantly.</p>
              </div>
              <div className="welcome-actions">
                <Button
                  variant="primary"
                  onClick={handleOpenCreateModal}
                  icon={Plus}
                >
                  Create Room
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setIsJoinModalOpen(true)}
                  icon={LogIn}
                >
                  Join with Code
                </Button>
              </div>
            </div>

            {/* Global Search Bar */}
            <div className="global-search-container glass-panel" style={{ display: 'flex', alignItems: 'center', padding: '1rem 1.5rem', gap: '1rem', borderRadius: '12px' }}>
              <Search size={22} style={{ color: 'var(--text-muted)' }} />
              <input 
                type="text" 
                placeholder="Search workspaces by name..." 
                value={searchQuery} 
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ flex: 1, background: 'transparent', border: 'none', color: 'var(--text-primary)', outline: 'none', fontSize: '1.05rem' }}
              />
            </div>

            {/* Projects grid */}
            <div className="dashboard-section">
              <div className="section-header" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '1rem', marginBottom: '1rem' }}>
                <h3 className="section-title font-heading">Your Active Workspaces</h3>
                <div className="workspace-tabs">
                  {workspaceTabs.map(tab => (
                    <button 
                      key={tab} 
                      className={`tab-btn ${activeTab === tab ? 'active' : ''}`}
                      onClick={() => setActiveTab(tab)}
                    >
                      {tab.charAt(0).toUpperCase() + tab.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
              <CollaborativeProjects
                projects={filteredProjects}
                onJoinProject={onJoinRoom}
                isLoading={isLoading}
              />
            </div>
          </div>

          {/* Sidebar Activity */}
          <aside className="dashboard-sidebar">
            <RecentActivity activities={activities} />

            <div className="notifications-panel glass-panel">
              <div className="panel-header">
                <Bell size={16} />
                <h4 className="font-heading">Notifications</h4>
              </div>
              <div className="panel-content">
                <p className="no-activity">No new notifications.</p>
              </div>
            </div>
          </aside>
      </main>

      {/* Join Room Modal */}
      <Modal
        isOpen={isJoinModalOpen}
        onClose={() => setIsJoinModalOpen(false)}
        title="Join Collaborative Room"
        size="small"
      >
        <form onSubmit={handleJoinSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <Input
            label="Room Code"
            type="text"
            placeholder="e.g. ROOM-11A-22B"
            value={roomCodeInput}
            onChange={(e) => setRoomCodeInput(e.target.value)}
            required
            style={{ fontFamily: 'monospace' }}
          />
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
            <Button variant="secondary" onClick={() => setIsJoinModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">
              Join Room
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create Room Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Create Workspace"
        size="small"
      >
        <form onSubmit={handleCreateSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <Input
            label="Workspace Name"
            type="text"
            placeholder="e.g. UI Components"
            value={projName}
            onChange={(e) => setProjName(e.target.value)}
            required
          />
          <Input
            label="Description (optional)"
            type="text"
            placeholder="Short text about the purpose of the workspace"
            value={projDesc}
            onChange={(e) => setProjDesc(e.target.value)}
          />
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)' }}>Privacy Setting</label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {[
                { id: 'private', label: 'Private', desc: 'invite-only' },
                { id: 'public', label: 'Public', desc: 'anyone with link' },
                { id: 'protected', label: 'Protected', desc: 'requires approval' }
              ].map(p => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setProjPrivacy(p.id)}
                  style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    padding: '0.5rem',
                    borderRadius: '6px',
                    border: `1px solid ${projPrivacy === p.id ? 'var(--accent)' : 'var(--border)'}`,
                    background: projPrivacy === p.id ? 'rgba(99, 102, 241, 0.1)' : 'transparent',
                    color: projPrivacy === p.id ? 'var(--text-primary)' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>{p.label}</span>
                  <span style={{ fontSize: '0.65rem', opacity: 0.8, marginTop: '2px' }}>{p.desc}</span>
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)' }}>Room ID / Invite Link</label>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <input
                type="text"
                value={generatedRoomId}
                readOnly
                style={{ 
                  flex: 1, 
                  fontFamily: 'monospace', 
                  background: 'var(--bg-tertiary)', 
                  border: '1px solid var(--border)', 
                  padding: '0.5rem 0.75rem', 
                  borderRadius: '6px',
                  color: 'var(--text-secondary)',
                  outline: 'none'
                }}
              />
              <Button 
                type="button" 
                variant="secondary" 
                onClick={() => navigator.clipboard.writeText(generatedRoomId)}
              >
                 Copy
              </Button>
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Share this auto-generated code to invite your team.</p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
            <Button variant="secondary" onClick={() => setIsCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">
              Create Workspace
            </Button>
          </div>
        </form>
      </Modal>

      {/* User Profile Modal */}
      <Modal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        title="User Profile"
        size="small"
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5rem', padding: '1rem 0' }}>
          <div style={{ position: 'relative' }}>
            <img 
              src={user?.avatar || 'https://via.placeholder.com/150'} 
              alt={user?.name} 
              style={{ width: '100px', height: '100px', borderRadius: '50%', border: '3px solid var(--accent)', objectFit: 'cover' }} 
            />
          </div>
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Full Name</span>
              <div style={{ background: 'var(--bg-tertiary)', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border)', color: 'var(--text-primary)', fontWeight: 500 }}>
                {user?.name || 'N/A'}
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Email Address</span>
              <div style={{ background: 'var(--bg-tertiary)', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border)', color: 'var(--text-primary)', fontWeight: 500 }}>
                {user?.email || 'N/A'}
              </div>
            </div>
          </div>
          <div style={{ width: '100%', display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
            <Button variant="primary" onClick={() => setIsProfileModalOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>

      {/* Logout Confirmation Modal */}
      <Modal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        title="Confirm Sign Out"
        size="small"
      >
        <div style={{ padding: '1rem 0' }}>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem', fontSize: '0.95rem' }}>
            Are you sure you want to sign out of your account?
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
            <Button variant="secondary" onClick={() => setIsLogoutModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={logout} style={{ backgroundColor: 'var(--danger)' }}>
              Sign Out
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default Dashboard;
