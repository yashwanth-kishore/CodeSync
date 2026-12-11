import React, { useState, useEffect, useRef, useCallback } from 'react';
import MonacoEditor from '@monaco-editor/react';
import { MonacoBinding } from 'y-monaco';
import { useEditor } from '../../hooks/useEditor';
import { useSocket } from '../../hooks/useSocket';
import { useAuth } from '../../hooks/useAuth';
import { usePreferences } from '../../hooks/usePreferences';
import { useYjs } from '../../context/YjsContext';
import { setupMonaco, parseKeybinding } from '../../utils/monacoSetup';
import { CursorLayer } from './CursorLayer';
import './CollaborationEditor.css';

export const CollaborationEditor = ({ userRole = 'editor' }) => {
  const { files, activeFile, updateFileContent, setEditorRef, setMonacoRef, project, projectId } = useEditor();
  const { socket, isConnected } = useSocket();
  const { user } = useAuth();
  const { preferences } = usePreferences();
  const { ydoc, awareness, getYText, isYjsSynced } = useYjs();

  const [editor, setEditor] = useState(null);
  const [monaco, setMonaco] = useState(null);
  const containerRef = useRef(null);
  const [editorHeight, setEditorHeight] = useState(null);

  // Refs for managing Yjs binding lifecycle & typing/cursor telemetry
  const bindingRef = useRef(null);
  const activeFileRef = useRef(null);
  const isInitializingRef = useRef(false);
  const dbPersistTimerRef = useRef(null);
  const typingTimerRef = useRef(null);
  const isTypingRef = useRef(false);
  const lastTypingEmitRef = useRef(0);
  const lastCursorEmitRef = useRef(0);
  const cursorEmitTimerRef = useRef(null);

  const canonicalRoom = project?.roomCode || project?.id || projectId;
  const file = files[activeFile];
  const resolvedUserColor = user?.color || '#6366f1';

  const latestRef = useRef({
    socket,
    isConnected,
    canonicalRoom,
    user,
    userRole,
    resolvedUserColor,
    awareness,
    updateFileContent
  });
  latestRef.current = {
    socket,
    isConnected,
    canonicalRoom,
    user,
    userRole,
    resolvedUserColor,
    awareness,
    updateFileContent
  };

  const stopTypingIndicator = useCallback((filePath) => {
    clearTimeout(typingTimerRef.current);
    if (!isTypingRef.current) return;
    isTypingRef.current = false;

    const { awareness: curAwareness, socket: curSocket, isConnected: curConnected, canonicalRoom: curRoom, user: curUser } = latestRef.current;
    if (curAwareness) {
      curAwareness.setLocalStateField('typing', { isTyping: false, file: null });
    }
    if (curSocket && curConnected && curRoom && curUser) {
      curSocket.emit('typing-stop', {
        userId: curUser.id,
        userName: curUser.name,
        file: filePath,
        projectId: curRoom
      });
    }
  }, []);

  const emitCursorPosition = useCallback((filePath) => {
    const { socket: curSocket, isConnected: curConnected, canonicalRoom: curRoom, user: curUser, resolvedUserColor: curColor } = latestRef.current;
    if (!editor || !curSocket || !curConnected || !curRoom || !curUser || !filePath) return;
    const sel = editor.getSelection();
    const pos = editor.getPosition();
    if (!pos) return;

    curSocket.emit('cursor-move', {
      userId: curUser.id,
      userName: curUser.name,
      userColor: curColor,
      position: {
        lineNumber: pos.lineNumber,
        column: pos.column
      },
      selection: sel ? {
        startLineNumber: sel.startLineNumber,
        startColumn: sel.startColumn,
        endLineNumber: sel.endLineNumber,
        endColumn: sel.endColumn
      } : null,
      file: filePath,
      projectId: curRoom
    });
  }, [editor]);

  // Re-emit cursor once socket connects or room resolves
  useEffect(() => {
    if (editor && activeFile && isConnected && canonicalRoom) {
      emitCursorPosition(activeFile);
    }
  }, [editor, activeFile, isConnected, canonicalRoom, emitCursorPosition]);

  // Listen to Monaco content size changes to dynamically resize
  useEffect(() => {
    if (!editor) return;

    const disposable = editor.onDidContentSizeChange(() => {
      const contentHeight = editor.getContentHeight();
      const containerEl = containerRef.current;
      const parentHeight = containerEl?.parentElement?.clientHeight || window.innerHeight;
      const finalHeight = Math.max(contentHeight, parentHeight);
      setEditorHeight(finalHeight);
    });

    const contentHeight = editor.getContentHeight();
    const containerEl = containerRef.current;
    const parentHeight = containerEl?.parentElement?.clientHeight || window.innerHeight;
    setEditorHeight(Math.max(contentHeight, parentHeight));

    return () => disposable.dispose();
  }, [editor]);

  // === YJS + MONACO BINDING ===
  // This is the core of the real-time sync: whenever activeFile changes,
  // we create a new Y.Text binding for that file. Yjs + WebRTC ensures
  // every keystroke is sent to all peers instantly via CRDT.
  useEffect(() => {
    if (!editor || !monaco || !ydoc || !awareness || !activeFile || !file) return;

    // Destroy previous binding if switching files
    if (bindingRef.current) {
      bindingRef.current.destroy();
      bindingRef.current = null;
    }

    activeFileRef.current = activeFile;
    isInitializingRef.current = true;

    const ytext = getYText(activeFile);
    if (!ytext) return;

    // If the Y.Text is empty and we have local content, initialize it
    // (only the first user to open the file seeds the CRDT document)
    if (ytext.length === 0 && file.content && file.content.length > 0) {
      ydoc.transact(() => {
        ytext.insert(0, file.content);
      });
    }

    // Create the Monaco <-> Yjs binding
    // This automatically:
    // - Syncs every keystroke to all connected peers via WebRTC
    // - Shows remote cursors and selections with colored labels
    // - Handles conflict resolution via Yjs CRDT
    const model = editor.getModel();
    if (!model) return;

    // Set the model value to match Y.Text before binding
    const ytextContent = ytext.toString();
    if (model.getValue() !== ytextContent) {
      model.setValue(ytextContent);
    }

    const binding = new MonacoBinding(
      ytext,
      model,
      new Set([editor]),
      awareness
    );
    bindingRef.current = binding;

    isInitializingRef.current = false;

    if (awareness) {
      awareness.setLocalStateField('activeFile', activeFile);
      awareness.setLocalStateField('typing', { isTyping: false, file: activeFile });
    }

    // Emit initial cursor position when opening the file
    emitCursorPosition(activeFile);

    // Track cursor/selection changes and broadcast throttled updates
    const cursorDisposable = editor.onDidChangeCursorSelection(() => {
      if (isInitializingRef.current) return;
      const now = Date.now();
      const elapsed = now - lastCursorEmitRef.current;

      if (elapsed >= 75) {
        lastCursorEmitRef.current = now;
        emitCursorPosition(activeFile);
      } else {
        clearTimeout(cursorEmitTimerRef.current);
        cursorEmitTimerRef.current = setTimeout(() => {
          lastCursorEmitRef.current = Date.now();
          emitCursorPosition(activeFile);
        }, 75 - elapsed);
      }
    });

    // --- DB Persistence & Typing Attribution Layer ---
    // While Yjs handles live sync between peers, we also:
    // 1. Broadcast typing-start/typing-stop on local edits for attribution
    // 2. Periodically save to the database via Socket.IO
    const handleYTextChange = (_event, transaction) => {
      if (isInitializingRef.current) return;

      const {
        socket: curSocket,
        isConnected: curConnected,
        canonicalRoom: curRoom,
        user: curUser,
        userRole: curRole,
        resolvedUserColor: curColor,
        awareness: curAwareness,
        updateFileContent: curUpdateFileContent
      } = latestRef.current;

      // Broadcast typing attribution only for local user edits
      if (transaction?.local && curRole !== 'viewer' && curUser) {
        const now = Date.now();
        const pos = editor.getPosition();

        if (!isTypingRef.current || now - lastTypingEmitRef.current >= 1500) {
          isTypingRef.current = true;
          lastTypingEmitRef.current = now;
          if (curAwareness) {
            curAwareness.setLocalStateField('typing', { isTyping: true, file: activeFile });
          }
          if (curSocket && curConnected && curRoom) {
            curSocket.emit('typing-start', {
              userId: curUser.id,
              userName: curUser.name,
              userColor: curColor,
              file: activeFile,
              position: pos ? { lineNumber: pos.lineNumber, column: pos.column } : null,
              projectId: curRoom
            });
          }
        }

        clearTimeout(typingTimerRef.current);
        typingTimerRef.current = setTimeout(() => {
          stopTypingIndicator(activeFile);
        }, 1500);
      }

      const currentContent = ytext.toString();

      // Update local React state (debounced to avoid thrashing)
      clearTimeout(dbPersistTimerRef.current);
      dbPersistTimerRef.current = setTimeout(() => {
        const latest = latestRef.current;
        // Persist to DB via socket
        if (latest.socket && latest.isConnected && latest.canonicalRoom) {
          latest.socket.emit('file-change', {
            path: activeFile,
            content: currentContent,
            projectId: latest.canonicalRoom
          });
        }

        // Update local file state (for explorer panel display)
        curUpdateFileContent(activeFile, currentContent);
      }, 2000); // Save to DB every 2 seconds of inactivity
    };

    ytext.observe(handleYTextChange);

    return () => {
      cursorDisposable.dispose();
      clearTimeout(cursorEmitTimerRef.current);
      stopTypingIndicator(activeFile);
      ytext.unobserve(handleYTextChange);
      clearTimeout(dbPersistTimerRef.current);
      if (bindingRef.current) {
        bindingRef.current.destroy();
        bindingRef.current = null;
      }
    };
  }, [editor, monaco, ydoc, awareness, activeFile, file?.path, emitCursorPosition, stopTypingIndicator]);

  // Setup Monaco listeners on mount
  const handleEditorDidMount = (editorInstance, monacoInstance) => {
    setEditor(editorInstance);
    setMonaco(monacoInstance);
    setEditorRef(editorInstance);
    setMonacoRef(monacoInstance);

    // Setup formatters and snippets
    setupMonaco(monacoInstance);

    // Register Keybindings from preferences
    const saveBinding = preferences?.keybindings?.save
      ? parseKeybinding(preferences.keybindings.save, monacoInstance)
      : monacoInstance.KeyMod.CtrlCmd | monacoInstance.KeyCode.KeyS;

    editorInstance.addCommand(saveBinding, () => {
      console.log('Saved document');
      // Force save to DB
      if (activeFileRef.current && socket && isConnected && canonicalRoom) {
        const content = editorInstance.getValue();
        socket.emit('file-change', {
          path: activeFileRef.current,
          content,
          projectId: canonicalRoom
        });
      }
    });

    const formatBinding = preferences?.keybindings?.format
      ? parseKeybinding(preferences.keybindings.format, monacoInstance)
      : monacoInstance.KeyMod.Shift | monacoInstance.KeyMod.Alt | monacoInstance.KeyCode.KeyF;

    editorInstance.addCommand(formatBinding, () => {
      editorInstance.getAction('editor.action.formatDocument')?.run();
    });
  };

  // Listen for remote file changes from Socket.IO (for files not currently open)
  // The Yjs binding handles sync for the active file, but we still want
  // to receive changes for other open tabs via socket
  useEffect(() => {
    if (!socket || !editor) return;

    const handleRemoteChange = ({ path, content }) => {
      // Only process if it's NOT the currently Yjs-bound file
      // (Yjs handles that automatically)
      if (path === activeFileRef.current) return;

      // Update files state for other tabs
      updateFileContent(path, content);
    };

    socket.on('file-change', handleRemoteChange);

    return () => {
      socket.off('file-change', handleRemoteChange);
    };
  }, [socket, editor]);

  if (!file) {
    return (
      <div className="no-file-open font-heading">
        <h3>No File Selected</h3>
        <p>Double-click a file in the explorer side-panel to begin coding.</p>
      </div>
    );
  }

  return (
    <div className="editor-workspace-container" ref={containerRef}>
      <MonacoEditor
        height={editorHeight ? `${editorHeight}px` : '100%'}
        language={file.language}
        theme={preferences.theme}
        onMount={handleEditorDidMount}
        loading={
          <div className="editor-loading font-heading">
            <span className="spinner editor-spinner"></span>
            <p>Initializing Monaco Editor...</p>
          </div>
        }
        options={{
          readOnly: userRole === 'viewer',
          fontSize: preferences.fontSize,
          fontFamily: "'Fira Code', monospace",
          minimap: { enabled: preferences.minimap },
          wordWrap: preferences.wordWrap,
          automaticLayout: true,
          glyphMargin: true,
          scrollBeyondLastLine: false,
          scrollbar: {
            vertical: 'hidden',
            horizontal: 'visible',
            useShadows: false,
            verticalScrollbarSize: 0,
            horizontalScrollbarSize: 8,
            alwaysConsumeMouseWheel: false
          },
          lineNumbers: 'on',
          roundedSelection: true,
          cursorBlinking: 'smooth',
          cursorSmoothCaretAnimation: 'on',
          renderLineHighlight: 'all',
          padding: { top: 18, bottom: 12 }
        }}
      />
      {editor && monaco && (
        <CursorLayer
          editor={editor}
          monaco={monaco}
          activeFile={activeFile}
          awareness={awareness}
          ydoc={ydoc}
          ytext={getYText(activeFile)}
        />
      )}
    </div>
  );
};
