import React, { useState, useEffect } from 'react';
import { Share2, Copy, Check } from 'lucide-react';
import { useSocket } from '../../hooks/useSocket';
import { useAuth } from '../../hooks/useAuth';
import { Avatar, AvatarGroup } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import './ActiveCollaborators.css';

export const ActiveCollaborators = ({ activeFile, roomCode, typingPeers = [] }) => {
  const { socket, isConnected } = useSocket();
  const { user: currentUser } = useAuth();
  const [collaborators, setCollaborators] = useState([]);
  
  // Share state
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [shareRole, setShareRole] = useState('editor'); // 'editor' | 'viewer'

  const handleCopyLink = () => {
    const inviteLink = `${window.location.origin}/?room=${encodeURIComponent(roomCode)}&role=${shareRole}`;
    navigator.clipboard.writeText(inviteLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyCodeOnly = () => {
    navigator.clipboard.writeText(roomCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  useEffect(() => {
    // Standard collaborator lists start with the user themselves
    if (!currentUser) return;
    setCollaborators([currentUser]);

    if (!socket || !isConnected) return;

    const handleRoomUsers = (users) => {
      setCollaborators(users);
    };

    const handleUserJoined = (user) => {
      setCollaborators(prev => {
        if (prev.some(u => u.id === user.id)) return prev;
        return [...prev, user];
      });
    };

    const handleUserLeft = ({ userId }) => {
      setCollaborators(prev => prev.filter(u => u.id !== userId));
    };

    // Listen for room user lists
    socket.on('room-users', handleRoomUsers);
    socket.on('user-joined', handleUserJoined);
    socket.on('user-left', handleUserLeft);

    // Request active room user sync
    if (roomCode) {
      socket.emit('get-room-users', roomCode);
    }

    return () => {
      socket.off('room-users', handleRoomUsers);
      socket.off('user-joined', handleUserJoined);
      socket.off('user-left', handleUserLeft);
    };
  }, [socket, isConnected, currentUser, roomCode]);

  const typingByUserId = new Map(typingPeers.map(p => [p.userId, p]));

  return (
    <div className="active-collaborators-container" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <AvatarGroup max={4}>
          {collaborators.map((peer) => {
            const typingInfo = typingByUserId.get(peer.id);
            const isPeerTyping = Boolean(typingInfo);
            const tooltip = typingInfo
              ? `${peer.name} (typing${typingInfo.file ? ` in ${typingInfo.file.split('/').pop()}` : ''})`
              : peer.name;

            return (
              <Avatar
                key={peer.id}
                src={peer.avatar}
                name={peer.name}
                title={tooltip}
                borderColor={peer.color}
                isTyping={isPeerTyping}
                size="medium"
              />
            );
          })}
        </AvatarGroup>
        <span className="collaborators-count font-heading">
          {collaborators.length} online
        </span>
      </div>

      <Button
        variant="primary"
        size="small"
        onClick={() => setIsShareModalOpen(true)}
        icon={Share2}
        style={{ padding: '0.25rem 0.75rem', height: '32px' }}
      >
        Share Room
      </Button>

      {/* Share room invite modal */}
      <Modal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        title="Invite Collaborators"
        size="small"
      >
        <div className="share-modal-content">
          <p className="share-description" style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1.5rem', lineHeight: 1.5 }}>
            Share this link or room code with team members to start editing code together in real-time.
          </p>
          
          <div className="share-field" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <span className="share-label" style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Room Code</span>
            <div className="share-input-wrapper" style={{ display: 'flex', gap: '0.5rem' }}>
              <input 
                type="text" 
                readOnly 
                value={roomCode} 
                className="share-input font-mono" 
                style={{ flex: 1, padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid var(--border)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontWeight: 600 }}
              />
              <button 
                className="share-copy-btn" 
                onClick={handleCopyCodeOnly}
                title="Copy Room Code"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 0.75rem', borderRadius: '6px', border: '1px solid var(--border)', background: 'var(--bg-tertiary)', color: 'var(--text-secondary)', cursor: 'pointer', transition: 'all 0.2s' }}
              >
                {copiedCode ? <Check size={16} color="var(--success)" /> : <Copy size={16} />}
              </button>
            </div>
          </div>

          <div className="share-field" style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <span className="share-label" style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Role</span>
            <select 
              className="share-input font-mono" 
              style={{ padding: '0.5rem 0.75rem', width: '100%', cursor: 'pointer', borderRadius: '6px', border: '1px solid var(--border)', background: 'var(--bg-primary)', color: 'var(--text-primary)' }}
              value={shareRole}
              onChange={(e) => setShareRole(e.target.value)}
            >
              <option value="editor">Editor (Can edit code)</option>
              <option value="viewer">Viewer (Read-only)</option>
            </select>
          </div>

          <div className="share-field" style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <span className="share-label" style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Direct Invite Link</span>
            <div className="share-input-wrapper" style={{ display: 'flex', gap: '0.5rem' }}>
              <input 
                type="text" 
                readOnly 
                value={`${window.location.origin}/?room=${encodeURIComponent(roomCode)}&role=${shareRole}`} 
                className="share-input font-mono" 
                style={{ flex: 1, padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid var(--border)', background: 'var(--bg-primary)', color: 'var(--text-primary)' }}
              />
              <button 
                className="share-copy-btn" 
                onClick={handleCopyLink}
                title="Copy Invite Link"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 0.75rem', borderRadius: '6px', border: '1px solid var(--border)', background: 'var(--bg-tertiary)', color: 'var(--text-secondary)', cursor: 'pointer', transition: 'all 0.2s' }}
              >
                {copiedLink ? <Check size={16} color="var(--success)" /> : <Copy size={16} />}
              </button>
            </div>
          </div>

          {(copiedLink || copiedCode) && (
            <span className="copy-toast animate-fade-in" style={{ display: 'block', marginTop: '1rem', fontSize: '0.85rem', color: 'var(--success)', textAlign: 'center' }}>
              {copiedCode ? 'Room code copied to clipboard!' : 'Invite link copied to clipboard!'}
            </span>
          )}
        </div>
      </Modal>
    </div>
  );
};
