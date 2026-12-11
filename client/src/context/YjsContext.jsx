import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import * as Y from 'yjs';
import { WebrtcProvider } from 'y-webrtc';
import { useAuth } from '../hooks/useAuth';

const YjsContext = createContext(null);

// Generate a bright distinguishable color for each user
const USER_COLORS = [
  '#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6',
  '#ec4899', '#06b6d4', '#f97316', '#14b8a6', '#6366f1',
  '#e11d48', '#84cc16', '#a855f7', '#0ea5e9', '#d946ef'
];

const getColorForUser = (userId) => {
  let hash = 0;
  const str = String(userId);
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return USER_COLORS[Math.abs(hash) % USER_COLORS.length];
};

export const YjsProvider = ({ roomCode, children }) => {
  const [ydoc, setYdoc] = useState(null);
  const [provider, setProvider] = useState(null);
  const [awareness, setAwareness] = useState(null);
  const [isYjsSynced, setIsYjsSynced] = useState(false);
  const { user } = useAuth();
  const providerRef = useRef(null);
  const docRef = useRef(null);

  useEffect(() => {
    if (!roomCode) return;

    // 1. Create a new Yjs document
    const doc = new Y.Doc();
    docRef.current = doc;

    // 2. Connect to WebRTC provider using the roomCode
    const envSignaling = import.meta.env.VITE_YJS_SIGNALING_URLS;
    const signalingServers = envSignaling
      ? envSignaling.split(',').map((s) => s.trim()).filter(Boolean)
      : ['wss://signaling.yjs.dev', 'wss://y-webrtc-signaling-eu.herokuapp.com'];

    const webrtcProvider = new WebrtcProvider(`collab-editor-${roomCode}`, doc, {
      signaling: signalingServers
    });
    providerRef.current = webrtcProvider;

    // 3. Set user awareness info
    if (user) {
      const userColor = user.color || getColorForUser(user.id);
      webrtcProvider.awareness.setLocalStateField('user', {
        name: user.name || 'Anonymous',
        color: userColor,
        colorLight: userColor + '33', // semi-transparent for selection highlight
        id: user.id
      });
    }

    // Mark as synced after a short delay (WebRTC establishes peer connections)
    const syncTimeout = setTimeout(() => {
      setIsYjsSynced(true);
    }, 500);

    webrtcProvider.on('synced', () => {
      setIsYjsSynced(true);
    });

    setYdoc(doc);
    setProvider(webrtcProvider);
    setAwareness(webrtcProvider.awareness);

    return () => {
      clearTimeout(syncTimeout);
      webrtcProvider.destroy();
      doc.destroy();
      docRef.current = null;
      providerRef.current = null;
      setIsYjsSynced(false);
    };
  }, [roomCode]);

  // Update awareness when user changes
  useEffect(() => {
    if (!awareness || !user) return;
    const userColor = user.color || getColorForUser(user.id);
    awareness.setLocalStateField('user', {
      name: user.name || 'Anonymous',
      color: userColor,
      colorLight: userColor + '33',
      id: user.id
    });
  }, [awareness, user]);

  // Get or create a Y.Text for a specific file path
  const getYText = useCallback((filePath) => {
    if (!docRef.current || !filePath) return null;
    // Use a sanitized key — Y.Text name for each file
    const key = `file:${filePath}`;
    return docRef.current.getText(key);
  }, [ydoc]);

  return (
    <YjsContext.Provider value={{ ydoc, provider, awareness, isYjsSynced, getYText }}>
      {children}
    </YjsContext.Provider>
  );
};

export const useYjs = () => useContext(YjsContext);
