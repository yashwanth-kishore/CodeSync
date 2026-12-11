import React from 'react';
import { Mic, MicOff, Video, VideoOff, PhoneOff, Monitor, MonitorOff } from 'lucide-react';
import './CallControls.css';

export const CallControls = ({
  micActive,
  videoActive,
  screenActive,
  onToggleMic,
  onToggleVideo,
  onToggleScreen,
  onLeaveCall
}) => {
  return (
    <div className="call-controls-container glass-panel">
      {/* Mic toggle */}
      <button
        onClick={onToggleMic}
        className={`control-btn ${!micActive ? 'inactive' : ''}`}
        title={micActive ? 'Mute Mic' : 'Unmute Mic'}
      >
        {micActive ? <Mic size={18} /> : <MicOff size={18} />}
      </button>

      {/* Video toggle */}
      <button
        onClick={onToggleVideo}
        className={`control-btn ${!videoActive ? 'inactive' : ''}`}
        title={videoActive ? 'Stop Video' : 'Start Video'}
      >
        {videoActive ? <Video size={18} /> : <VideoOff size={18} />}
      </button>

      {/* Screen toggle */}
      <button
        onClick={onToggleScreen}
        className={`control-btn ${!screenActive ? 'inactive' : ''}`}
        title={screenActive ? 'Stop Screen Share' : 'Share Screen'}
      >
        {screenActive ? <MonitorOff size={18} /> : <Monitor size={18} />}
      </button>

      {/* End call */}
      <button
        onClick={onLeaveCall}
        className="control-btn hangup-btn"
        title="Leave Call"
      >
        <PhoneOff size={18} />
      </button>
    </div>
  );
};
export default CallControls;
