import React, { useEffect, useRef } from 'react';
import * as Y from 'yjs';
import { useSocket } from '../../hooks/useSocket';
import { useAuth } from '../../hooks/useAuth';

export const CursorLayer = ({ editor, monaco, activeFile, awareness, ydoc, ytext }) => {
  const { socket, isConnected } = useSocket();
  const { user: currentUser } = useAuth();

  // Persistent maps across updates within the activeFile lifecycle
  const socketPeersRef = useRef(new Map());
  const widgetsRef = useRef(new Map()); // key -> { widget, domNode, nameEl, dotsEl, position }
  const decorationsRef = useRef([]);
  const styleElementRef = useRef(null);

  useEffect(() => {
    if (!editor || !monaco || !activeFile) return;

    const socketPeers = socketPeersRef.current;
    socketPeers.clear();

    const removeWidget = (key) => {
      const existing = widgetsRef.current.get(key);
      if (existing) {
        try {
          editor.removeContentWidget(existing.widget);
        } catch {
          // Editor may already be disposed
        }
        widgetsRef.current.delete(key);
      }
    };

    const clearAllWidgets = () => {
      Array.from(widgetsRef.current.keys()).forEach(removeWidget);
    };

    const upsertWidget = (key, { name, color, position, isTyping }) => {
      if (!position || !position.lineNumber || !position.column) return;

      const model = editor.getModel();
      if (!model) return;
      const lineCount = model.getLineCount();
      const clampedLine = Math.min(Math.max(1, position.lineNumber), lineCount);
      const maxCol = model.getLineMaxColumn(clampedLine);
      const clampedCol = Math.min(Math.max(1, position.column), maxCol);
      const safePos = { lineNumber: clampedLine, column: clampedCol };

      let entry = widgetsRef.current.get(key);
      if (!entry) {
        const domNode = document.createElement('div');
        domNode.className = 'collab-cursor-widget';

        const pill = document.createElement('span');
        pill.className = 'cursor-name-pill';

        const dot = document.createElement('span');
        dot.className = 'cursor-user-dot';

        const nameEl = document.createElement('span');
        nameEl.className = 'cursor-user-name';

        const dotsEl = document.createElement('span');
        dotsEl.className = 'cursor-typing-dots';
        dotsEl.innerHTML = '<i></i><i></i><i></i>';

        pill.appendChild(dot);
        pill.appendChild(nameEl);
        pill.appendChild(dotsEl);
        domNode.appendChild(pill);

        const widgetId = `collab.cursor.widget.${key}`;
        const widget = {
          allowEditorOverflow: true,
          suppressMouseDown: true,
          getId: () => widgetId,
          getDomNode: () => domNode,
          getPosition: () => {
            const current = widgetsRef.current.get(key);
            return {
              position: current ? current.position : safePos,
              preference: [
                monaco.editor.ContentWidgetPositionPreference.ABOVE,
                monaco.editor.ContentWidgetPositionPreference.BELOW
              ]
            };
          }
        };

        entry = { widget, domNode, pill, nameEl, dotsEl, position: safePos };
        widgetsRef.current.set(key, entry);
        editor.addContentWidget(widget);
      }

      entry.position = safePos;
      entry.nameEl.textContent = name || 'Collaborator';
      entry.pill.style.backgroundColor = color || '#6366f1';
      entry.pill.classList.toggle('is-typing', Boolean(isTyping));
      entry.pill.classList.toggle('is-idle', !isTyping);
      entry.dotsEl.style.display = isTyping ? 'inline-flex' : 'none';

      editor.layoutContentWidget(entry.widget);
    };

    const renderPeers = () => {
      const model = editor.getModel();
      if (!model) return;

      const activeKeys = new Set();
      const yjsUserIds = new Set();
      const dynamicCssRules = [];
      const newSocketDecorations = [];

      // 1. Render Yjs Awareness peers in the current file (CRDT-accurate positions)
      if (awareness && ydoc && ytext) {
        awareness.getStates().forEach((state, clientID) => {
          if (clientID === ydoc.clientID || !state?.user) return;

          const peerUser = state.user;
          if (currentUser?.id && peerUser.id === currentUser.id) return;

          const sel = state.selection;
          if (!sel?.anchor || !sel?.head) return;

          const anchorAbs = Y.createAbsolutePositionFromRelativePosition(sel.anchor, ydoc);
          const headAbs = Y.createAbsolutePositionFromRelativePosition(sel.head, ydoc);

          if (!anchorAbs || !headAbs || anchorAbs.type !== ytext || headAbs.type !== ytext) {
            return;
          }

          const peerColor = peerUser.color || '#6366f1';
          const peerKey = `peer-${peerUser.id || clientID}`;
          if (peerUser.id) yjsUserIds.add(peerUser.id);

          // Style y-monaco's native selection & caret decorations with the user's color
          dynamicCssRules.push(`
            .yRemoteSelection-${clientID} {
              background-color: ${peerColor}33 !important;
            }
            .yRemoteSelectionHead-${clientID} {
              border-color: ${peerColor} !important;
              box-shadow: 0 0 6px ${peerColor}88;
            }
          `);

          const headPos = model.getPositionAt(headAbs.index);
          const socketPeer = peerUser.id ? socketPeers.get(peerUser.id) : null;
          const isTyping =
            Boolean(state.typing?.isTyping && state.typing?.file === activeFile) ||
            Boolean(socketPeer?.isTyping && socketPeer?.file === activeFile);

          // Show the floating name badge ONLY while actively typing
          if (isTyping) {
            activeKeys.add(peerKey);
            upsertWidget(peerKey, {
              name: peerUser.name || 'Collaborator',
              color: peerColor,
              position: headPos,
              isTyping: true
            });
          }
        });
      }

      // 2. Render Socket.IO peers not already represented by Yjs awareness
      socketPeers.forEach((peer, userId) => {
        if (userId === currentUser?.id) return;
        if (yjsUserIds.has(userId)) return;
        if (peer.file !== activeFile || !peer.position) return;

        const peerColor = peer.userColor || '#6366f1';
        const peerKey = `peer-${userId}`;

        const safeClassId = String(userId).replace(/[^a-zA-Z0-9_-]/g, '_');
        dynamicCssRules.push(`
          .collab-socket-cursor-${safeClassId} {
            border-left: 2px solid ${peerColor} !important;
            box-shadow: 0 0 6px ${peerColor}88;
          }
          .collab-socket-selection-${safeClassId} {
            background-color: ${peerColor}33 !important;
            border-radius: 2px;
          }
        `);

        const lineCount = model.getLineCount();
        const line = Math.min(Math.max(1, peer.position.lineNumber), lineCount);
        const col = Math.min(Math.max(1, peer.position.column), model.getLineMaxColumn(line));

        // Selection highlight if non-collapsed
        if (peer.selection) {
          const s = peer.selection;
          const sLine = Math.min(Math.max(1, s.startLineNumber), lineCount);
          const eLine = Math.min(Math.max(1, s.endLineNumber), lineCount);
          const sCol = Math.min(Math.max(1, s.startColumn), model.getLineMaxColumn(sLine));
          const eCol = Math.min(Math.max(1, s.endColumn), model.getLineMaxColumn(eLine));
          if (sLine !== eLine || sCol !== eCol) {
            newSocketDecorations.push({
              range: new monaco.Range(sLine, sCol, eLine, eCol),
              options: {
                className: `collab-socket-selection-${safeClassId}`
              }
            });
          }
        }

        // Caret decoration
        newSocketDecorations.push({
          range: new monaco.Range(line, col, line, col),
          options: {
            className: `collab-socket-cursor collab-socket-cursor-${safeClassId}`,
            stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges
          }
        });

        // Show the floating name badge ONLY while actively typing
        if (peer.isTyping) {
          activeKeys.add(peerKey);
          upsertWidget(peerKey, {
            name: peer.userName || 'Collaborator',
            color: peerColor,
            position: { lineNumber: line, column: col },
            isTyping: true
          });
        }
      });

      // Inject/update single style element for all remote peer colors
      if (!styleElementRef.current) {
        const el = document.createElement('style');
        el.id = 'collab-dynamic-cursor-styles';
        document.head.appendChild(el);
        styleElementRef.current = el;
      }
      styleElementRef.current.textContent = dynamicCssRules.join('\n');

      // Apply Socket.IO fallback decorations
      decorationsRef.current = editor.deltaDecorations(
        decorationsRef.current,
        newSocketDecorations
      );

      // Remove stale widgets for peers who left or switched files
      Array.from(widgetsRef.current.keys()).forEach((key) => {
        if (!activeKeys.has(key)) {
          removeWidget(key);
        }
      });
    };

    // Socket listeners
    const handleCursorMove = ({ userId, userName, userColor, position, selection, file }) => {
      if (!userId || userId === currentUser?.id) return;
      const existing = socketPeers.get(userId) || {};
      socketPeers.set(userId, {
        ...existing,
        userId,
        userName: userName || existing.userName || 'Collaborator',
        userColor: userColor || existing.userColor || '#6366f1',
        position,
        selection,
        file
      });
      renderPeers();
    };

    const handleTypingStart = ({ userId, userName, userColor, file, position }) => {
      if (!userId || userId === currentUser?.id) return;
      const existing = socketPeers.get(userId) || {};
      socketPeers.set(userId, {
        ...existing,
        userId,
        userName: userName || existing.userName || 'Collaborator',
        userColor: userColor || existing.userColor || '#6366f1',
        file: file || existing.file,
        position: position || existing.position,
        isTyping: true,
        lastTypedAt: Date.now()
      });
      renderPeers();
    };

    const handleTypingStop = ({ userId }) => {
      if (!userId || !socketPeers.has(userId)) return;
      const existing = socketPeers.get(userId);
      socketPeers.set(userId, { ...existing, isTyping: false });
      renderPeers();
    };

    const handleUserLeave = ({ userId }) => {
      if (!userId) return;
      socketPeers.delete(userId);
      renderPeers();
    };

    if (socket) {
      socket.on('cursor-move', handleCursorMove);
      socket.on('typing-start', handleTypingStart);
      socket.on('typing-stop', handleTypingStop);
      socket.on('user-left', handleUserLeave);
      socket.on('user-disconnected', handleUserLeave);
    }

    if (awareness) {
      awareness.on('change', renderPeers);
    }

    if (ytext) {
      ytext.observe(renderPeers);
    }

    // Safety interval to auto-clear stale typing state if typing-stop was missed
    const staleTimer = setInterval(() => {
      let changed = false;
      const now = Date.now();
      socketPeers.forEach((peer, uid) => {
        if (peer.isTyping && peer.lastTypedAt && now - peer.lastTypedAt > 4000) {
          socketPeers.set(uid, { ...peer, isTyping: false });
          changed = true;
        }
      });
      if (changed) renderPeers();
    }, 1500);

    // Initial render
    renderPeers();

    return () => {
      clearInterval(staleTimer);
      if (socket) {
        socket.off('cursor-move', handleCursorMove);
        socket.off('typing-start', handleTypingStart);
        socket.off('typing-stop', handleTypingStop);
        socket.off('user-left', handleUserLeave);
        socket.off('user-disconnected', handleUserLeave);
      }
      if (awareness) {
        awareness.off('change', renderPeers);
      }
      if (ytext) {
        ytext.unobserve(renderPeers);
      }
      clearAllWidgets();
      try {
        decorationsRef.current = editor.deltaDecorations(decorationsRef.current, []);
      } catch {
        // Editor may already be disposed
      }
      if (styleElementRef.current) {
        styleElementRef.current.remove();
        styleElementRef.current = null;
      }
    };
  }, [socket, isConnected, editor, monaco, activeFile, currentUser, awareness, ydoc, ytext]);

  return null;
};
