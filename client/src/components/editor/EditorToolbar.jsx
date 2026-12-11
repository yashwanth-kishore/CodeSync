import React from 'react';
import { X, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useEditor } from '../../hooks/useEditor';
import { useSocket } from '../../hooks/useSocket';
import './EditorToolbar.css';

export const EditorToolbar = ({ typingPeers = [] }) => {
  const { openTabs, activeFile, openFile, closeFile, files } = useEditor();
  const { isConnected } = useSocket();

  const formatTypingText = () => {
    if (typingPeers.length === 0) return null;

    if (typingPeers.length === 1) {
      const peer = typingPeers[0];
      if (peer.file && peer.file !== activeFile) {
        const fileName = peer.file.split('/').pop();
        return `${peer.userName} is editing ${fileName}`;
      }
      return `${peer.userName} is typing...`;
    }

    if (typingPeers.length === 2) {
      return `${typingPeers[0].userName}, ${typingPeers[1].userName} are editing...`;
    }

    return `${typingPeers[0].userName} +${typingPeers.length - 1} are editing...`;
  };

  const typingText = formatTypingText();
  const primaryTyper = typingPeers[0];

  return (
    <div className="editor-toolbar-container">
      {/* Tabs list */}
      <div className="editor-tabs">
        {openTabs.map((tabPath) => {
          const file = files[tabPath];
          if (!file) return null;
          const isActive = tabPath === activeFile;

          return (
            <div
              key={tabPath}
              className={`editor-tab ${isActive ? 'active' : ''}`}
              onClick={() => openFile(tabPath)}
            >
              <span className="tab-name">{file.name}</span>
              <button
                className="tab-close-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  closeFile(tabPath);
                }}
              >
                <X size={12} />
              </button>
            </div>
          );
        })}
      </div>

      {/* Sync actions & active editor attribution */}
      <div className="toolbar-actions">
        {typingText && primaryTyper && (
          <div
            className="live-typing-pill"
            title={typingPeers.map(p => `${p.userName}${p.file ? ` (${p.file})` : ''}`).join(', ')}
            style={{
              '--typer-color': primaryTyper.userColor || '#6366f1',
              borderColor: primaryTyper.userColor ? `${primaryTyper.userColor}66` : undefined
            }}
          >
            <span className="live-typing-dot" />
            <span className="live-typing-text">{typingText}</span>
          </div>
        )}

        <div className={`sync-status-indicator ${isConnected ? 'synced' : 'offline'}`}>
          {isConnected ? (
            <>
              <CheckCircle2 size={14} className="status-icon" />
              <span>Live Sync Active</span>
            </>
          ) : (
            <>
              <AlertCircle size={14} className="status-icon" />
              <span>Local Sandbox Mode</span>
            </>
          )}
        </div>

      </div>
    </div>
  );
};
