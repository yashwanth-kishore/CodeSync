import React, { useEffect, useRef, useState } from 'react';
import { Terminal } from 'xterm';
import { FitAddon } from 'xterm-addon-fit';
import { X, Maximize2, Minimize2 } from 'lucide-react';
import { usePreferences } from '../../hooks/usePreferences';
import { io } from 'socket.io-client';   // <-- added
import 'xterm/css/xterm.css';
import './TerminalPanel.css';

export const TerminalPanel = ({ onClose, isExpanded, onToggleExpand }) => {
  const terminalRef = useRef(null);
  const xtermRef = useRef(null);
  const fitAddonRef = useRef(null);
  const { preferences } = usePreferences();

  // Terminal resizing state
  const [terminalHeight, setTerminalHeight] = useState(250);
  const [isDragging, setIsDragging] = useState(false);

  // Handle manual resizing
  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e) => {
      const newHeight = window.innerHeight - e.clientY;
      if (newHeight > 100 && newHeight < window.innerHeight * 0.8) {
        setTerminalHeight(newHeight);
        fitAddonRef.current?.fit();
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  const handleMouseDown = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  useEffect(() => {
    if (!terminalRef.current) return;

    // Initialize xterm.js
    const term = new Terminal({
      cursorBlink: true,
      fontFamily: "'Fira Code', monospace",
      fontSize: preferences.fontSize,
      theme: {
        background: preferences.theme === 'vs-light' ? '#ffffff' : '#1e1e1e',
        foreground: preferences.theme === 'vs-light' ? '#333333' : '#cccccc',
        cursor: preferences.theme === 'vs-light' ? '#333333' : '#ffffff'
      }
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(terminalRef.current);
    fitAddon.fit();

    // Connect to backend terminal namespace via proxy or direct host
    const socket = io('/terminal', {
      transports: ['websocket', 'polling']
    });

    // Listen for backend output
    socket.on('output', (data) => {
      term.write(data);
    });

    // Send user input to backend
    term.onData((data) => {
      socket.emit('input', data);
    });

    xtermRef.current = term;
    fitAddonRef.current = fitAddon;

    // Initial resize sync
    socket.emit('resize', { cols: term.cols, rows: term.rows });

    // Handle window resize
    const handleResize = () => {
      fitAddon.fit();
      if (term.cols && term.rows) {
        socket.emit('resize', { cols: term.cols, rows: term.rows });
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      socket.disconnect();
      term.dispose();
    };
  }, []);

  // Update theme dynamically
  useEffect(() => {
    if (xtermRef.current) {
      xtermRef.current.options.theme = {
        background: preferences.theme === 'vs-light' ? '#ffffff' : '#1e1e1e',
        foreground: preferences.theme === 'vs-light' ? '#333333' : '#cccccc',
        cursor: preferences.theme === 'vs-light' ? '#333333' : '#ffffff'
      };
      xtermRef.current.options.fontSize = preferences.fontSize;
      fitAddonRef.current?.fit();
    }
  }, [preferences.theme, preferences.fontSize]);

  // Refit when expanded state changes
  useEffect(() => {
    const timeout = setTimeout(() => {
      fitAddonRef.current?.fit();
    }, 300);
    return () => clearTimeout(timeout);
  }, [isExpanded]);

  return (
    <div
      className={`terminal-panel ${isExpanded ? 'expanded' : ''}`}
      style={!isExpanded ? { height: `${terminalHeight}px` } : {}}
    >
      {!isExpanded && (
        <div
          className="terminal-resizer"
          onMouseDown={handleMouseDown}
        />
      )}
      <div className="terminal-header">
        <div className="terminal-tabs">
          <div className="terminal-tab active">TERMINAL</div>
          <div className="terminal-tab">OUTPUT</div>
        </div>
        <div className="terminal-actions">
          <button onClick={onToggleExpand} title={isExpanded ? "Minimize" : "Maximize"}>
            {isExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
          <button onClick={onClose} title="Close Terminal">
            <X size={14} />
          </button>
        </div>
      </div>
      <div className="terminal-body" ref={terminalRef}></div>
    </div>
  );
};
