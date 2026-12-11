import React, { useState, useEffect, useRef } from 'react';
import { Video } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useSocket } from '../../hooks/useSocket';
import { CallControls } from './CallControls';
import './VideoCall.css';

export const VideoCall = ({ onLeave }) => {
  const { user } = useAuth();
  const { socket, isConnected } = useSocket();
  
  const [micActive, setMicActive] = useState(true);
  const [videoActive, setVideoActive] = useState(true);
  const [localStream, setLocalStream] = useState(null);
  
  const localVideoRef = useRef(null);

  // Mock list of active session call peers
  const peers = [
    { id: 'peer_1', name: 'Dev Sarah', avatar: 'https://api.dicebear.com/7.x/adventurer/svg?seed=Sarah', videoActive: false },
    { id: 'peer_2', name: 'Dev James', avatar: 'https://api.dicebear.com/7.x/adventurer/svg?seed=James', videoActive: true }
  ];

  useEffect(() => {
    async function startCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true
        });
        setLocalStream(stream);
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.warn('Camera access denied or not available. Falling back to avatar mockup.', err.message);
        setVideoActive(false);
      }
    }

    if (videoActive) {
      startCamera();
    } else {
      if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
        setLocalStream(null);
      }
    }

    return () => {
      if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [videoActive]);

  const handleToggleMic = () => {
    setMicActive(!micActive);
    if (localStream) {
      localStream.getAudioTracks().forEach(track => {
        track.enabled = !micActive;
      });
    }
  };

  const handleToggleVideo = () => {
    setVideoActive(!videoActive);
  };

  const handleLeaveCall = () => {
    if (localStream) {
      localStream.getTracks().forEach(track => track.stop());
    }
    onLeave();
  };

  return (
    <div className="video-call-overlay animate-fade-in">
      <div className="video-grid">
        {/* Local Stream */}
        <div className="video-tile local-tile">
          {videoActive && localStream ? (
            <video ref={localVideoRef} autoPlay playsInline muted className="video-element" />
          ) : (
            <div className="video-placeholder">
              <img src={user?.avatar} alt={user?.name} className="video-avatar" />
            </div>
          )}
          <div className="video-label">{user?.name} (You)</div>
        </div>

        {/* Remote Streams */}
        {peers.map((peer) => (
          <div key={peer.id} className="video-tile">
            {peer.videoActive ? (
              <div className="video-placeholder active-video">
                <Video size={32} className="pulse-icon" />
                <span className="live-badge">Sarah Live</span>
              </div>
            ) : (
              <div className="video-placeholder">
                <img src={peer.avatar} alt={peer.name} className="video-avatar" />
              </div>
            )}
            <div className="video-label">{peer.name}</div>
          </div>
        ))}
      </div>

      <div className="video-controls-wrapper">
        <CallControls
          micActive={micActive}
          videoActive={videoActive}
          screenActive={false}
          onToggleMic={handleToggleMic}
          onToggleVideo={handleToggleVideo}
          onToggleScreen={() => {}}
          onLeaveCall={handleLeaveCall}
        />
      </div>
    </div>
  );
};

export default VideoCall;
