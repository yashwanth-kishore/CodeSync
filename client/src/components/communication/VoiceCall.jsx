import React, { useState, useEffect } from 'react';
import { Mic, Volume2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { CallControls } from './CallControls';
import './VoiceCall.css';

export const VoiceCall = ({ onLeave }) => {
  const { user } = useAuth();
  const [micActive, setMicActive] = useState(true);
  const [localStream, setLocalStream] = useState(null);

  // Mock speaking participants
  const [participants, setParticipants] = useState([
    { id: 'peer_1', name: 'Alex J.', avatar: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Alex', isSpeaking: true },
    { id: 'peer_2', name: 'Sarah C.', avatar: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Sarah', isSpeaking: false }
  ]);

  useEffect(() => {
    async function startAudio() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        setLocalStream(stream);
      } catch (err) {
        console.warn('Microphone access denied or unavailable.', err.message);
      }
    }

    if (micActive) {
      startAudio();
    } else {
      if (localStream) {
        localStream.getTracks().forEach(t => t.stop());
        setLocalStream(null);
      }
    }

    return () => {
      if (localStream) {
        localStream.getTracks().forEach(t => t.stop());
      }
    };
  }, [micActive]);

  // Simulate remote peer speaking waveform ripples
  useEffect(() => {
    const interval = setInterval(() => {
      setParticipants(prev =>
        prev.map(p => ({
          ...p,
          isSpeaking: Math.random() > 0.4
        }))
      );
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  const handleToggleMic = () => {
    setMicActive(!micActive);
    if (localStream) {
      localStream.getAudioTracks().forEach(t => {
        t.enabled = !micActive;
      });
    }
  };

  const handleLeaveCall = () => {
    if (localStream) {
      localStream.getTracks().forEach(t => t.stop());
    }
    onLeave();
  };

  return (
    <div className="voice-call-overlay animate-fade-in">
      <div className="voice-call-header font-heading">
        <Volume2 size={20} className="header-icon" />
        <h3>Active Voice Channel</h3>
      </div>

      <div className="voice-grid">
        {/* Local user tile */}
        <div className="voice-tile">
          <div className={`voice-avatar-wrapper ${micActive ? 'speaking-ripple' : ''}`}>
            <img src={user?.avatar} alt={user?.name} className="voice-avatar" />
            {!micActive && <div className="voice-muted-badge">Muted</div>}
          </div>
          <span className="voice-name">{user?.name} (You)</span>
        </div>

        {/* Remote users */}
        {participants.map(peer => (
          <div key={peer.id} className="voice-tile">
            <div className={`voice-avatar-wrapper ${peer.isSpeaking ? 'speaking-ripple' : ''}`}>
              <img src={peer.avatar} alt={peer.name} className="voice-avatar" />
            </div>
            <span className="voice-name">{peer.name}</span>
          </div>
        ))}
      </div>

      <div className="voice-controls-wrapper">
        <CallControls
          micActive={micActive}
          videoActive={false}
          screenActive={false}
          onToggleMic={handleToggleMic}
          onToggleVideo={() => {}}
          onToggleScreen={() => {}}
          onLeaveCall={handleLeaveCall}
        />
      </div>
    </div>
  );
};

export default VoiceCall;
