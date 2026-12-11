import { useState, useEffect, useRef } from 'react';
import { useSocket } from './useSocket';
import { useAuth } from './useAuth';
import { useYjs } from '../context/YjsContext';

/**
 * Tracks remote collaborators who are currently typing/editing code,
 * combining Socket.IO typing events and Yjs awareness state.
 * Returns an array of { userId, userName, userColor, file, updatedAt }.
 */
export const useTypingUsers = () => {
  const { socket, isConnected } = useSocket();
  const { user: currentUser } = useAuth();
  const yjs = useYjs();
  const awareness = yjs?.awareness;
  const ydoc = yjs?.ydoc;

  const [typingPeers, setTypingPeers] = useState([]);
  const socketTypingRef = useRef(new Map());

  useEffect(() => {
    const socketMap = socketTypingRef.current;

    const syncState = () => {
      const merged = new Map();

      // 1. Pull from Socket.IO typing events
      const now = Date.now();
      socketMap.forEach((peer, uid) => {
        if (uid === currentUser?.id) return;
        // Auto-expire after 4.5s if typing-stop was missed
        if (now - peer.updatedAt > 4500) {
          socketMap.delete(uid);
          return;
        }
        merged.set(uid, peer);
      });

      // 2. Merge Yjs awareness typing state
      if (awareness && ydoc) {
        awareness.getStates().forEach((state, clientID) => {
          if (clientID === ydoc.clientID || !state?.user) return;
          const uid = state.user.id || `yjs-${clientID}`;
          if (currentUser?.id && uid === currentUser.id) return;

          if (state.typing?.isTyping) {
            const existing = merged.get(uid);
            merged.set(uid, {
              userId: uid,
              userName: state.user.name || existing?.userName || 'Collaborator',
              userColor: state.user.color || existing?.userColor || '#6366f1',
              file: state.typing.file || state.activeFile || existing?.file || null,
              updatedAt: existing?.updatedAt || Date.now()
            });
          }
        });
      }

      setTypingPeers(Array.from(merged.values()));
    };

    const handleTypingStart = ({ userId, userName, userColor, file }) => {
      if (!userId || userId === currentUser?.id) return;
      socketMap.set(userId, {
        userId,
        userName: userName || 'Collaborator',
        userColor: userColor || '#6366f1',
        file: file || null,
        updatedAt: Date.now()
      });
      syncState();
    };

    const handleTypingStop = ({ userId }) => {
      if (!userId) return;
      if (socketMap.delete(userId)) {
        syncState();
      }
    };

    const handleUserLeave = ({ userId }) => {
      if (!userId) return;
      socketMap.delete(userId);
      syncState();
    };

    if (socket) {
      socket.on('typing-start', handleTypingStart);
      socket.on('typing-stop', handleTypingStop);
      socket.on('user-left', handleUserLeave);
      socket.on('user-disconnected', handleUserLeave);
    }

    if (awareness) {
      awareness.on('change', syncState);
    }

    const cleanupInterval = setInterval(syncState, 1500);
    syncState();

    return () => {
      clearInterval(cleanupInterval);
      if (socket) {
        socket.off('typing-start', handleTypingStart);
        socket.off('typing-stop', handleTypingStop);
        socket.off('user-left', handleUserLeave);
        socket.off('user-disconnected', handleUserLeave);
      }
      if (awareness) {
        awareness.off('change', syncState);
      }
    };
  }, [socket, isConnected, currentUser, awareness, ydoc]);

  return typingPeers;
};
