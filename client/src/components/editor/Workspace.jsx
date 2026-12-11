import React, { useState, useRef } from 'react';
import { 
  Folder, FileCode, Plus, Trash2, Edit, MessageSquare, Search,
  ChevronRight, ChevronDown, FolderPlus, LogOut, Terminal, Settings,
  FilePlus, Upload, FolderOpen, ChevronLeft, Copy, Check, FolderGit2
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useEditor } from '../../hooks/useEditor';
import { useSocket } from '../../hooks/useSocket';
import { CollaborationEditor } from './CollaborationEditor';
import { EditorToolbar } from './EditorToolbar';
import { ActiveCollaborators } from './ActiveCollaborators';
import { ChatPanel } from '../communication/ChatPanel';
import { SearchPanel } from './SearchPanel';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { SettingsModal } from '../ui/SettingsModal';
import { FileIcon } from '../ui/FileIcon';
import { YjsProvider } from '../../context/YjsContext';
import { useTypingUsers } from '../../hooks/useTypingUsers';
import { TerminalPanel } from './TerminalPanel';
import { InlineComments } from './InlineComments';
import './Workspace.css';

const WorkspaceContent = ({ activeRoomCode, userRole = 'editor', onLeaveRoom }) => {
  const { logout, user } = useAuth();
  const { 
    files, folders, activeFile, openFile, createFile, createFolder, 
    deleteFile, deleteFolder, renameFile, renameFolder, loadProject,
    getLanguageFromExtension, updateFileContent, project, projectId
  } = useEditor();
  const { socket, isConnected } = useSocket();
  const typingPeers = useTypingUsers();

  const canonicalRoomCode = project?.roomCode || project?.id || activeRoomCode;
  const [copiedCode, setCopiedCode] = useState(false);

  const handleCopyCode = () => {
    if (!canonicalRoomCode) return;
    navigator.clipboard.writeText(canonicalRoomCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  React.useEffect(() => {
    if (activeRoomCode) {
      loadProject(activeRoomCode);
    }
  }, [activeRoomCode]);

  React.useEffect(() => {
    if (canonicalRoomCode && socket && isConnected) {
      socket.emit('join-room', canonicalRoomCode);
    }
  }, [canonicalRoomCode, socket, isConnected]);

  const [sidebarTab, setSidebarTab] = useState('files'); // 'files' | 'chat' | 'search'
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isTerminalOpen, setIsTerminalOpen] = useState(false);
  const [isTerminalExpanded, setIsTerminalExpanded] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  
  // File/Folder creation states
  const [creatingType, setCreatingType] = useState(null); // 'file' | 'folder' | null
  const [creatingParent, setCreatingParent] = useState(''); // parent folder path for context-create
  const [newItemName, setNewItemName] = useState('');
  const [renameTarget, setRenameTarget] = useState(null); // { path, type: 'file'|'folder' }
  const [renameName, setRenameName] = useState('');

  // Track folder expansion states
  const [expandedFolders, setExpandedFolders] = useState({ 'src': true });

  // Hidden file input ref for fallback local file open
  const fileInputRef = useRef(null);
  const folderInputRef = useRef(null);

  const toggleFolder = (folder) => {
    setExpandedFolders(prev => ({ ...prev, [folder]: !prev[folder] }));
  };

  // --- Create file/folder ---
  const handleStartCreate = (type, parentPath = '') => {
    setCreatingType(type);
    setCreatingParent(parentPath);
    setNewItemName('');
    // Auto-expand the parent folder
    if (parentPath) {
      setExpandedFolders(prev => ({ ...prev, [parentPath]: true }));
    }
  };

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    if (!newItemName.trim()) return;

    const fullPath = creatingParent 
      ? `${creatingParent}/${newItemName.trim()}`
      : newItemName.trim();

    if (creatingType === 'folder') {
      createFolder(fullPath);
      setExpandedFolders(prev => ({ ...prev, [fullPath]: true }));
    } else {
      createFile(fullPath);
    }

    setCreatingType(null);
    setCreatingParent('');
    setNewItemName('');
  };

  const handleCancelCreate = () => {
    setCreatingType(null);
    setCreatingParent('');
    setNewItemName('');
  };

  // --- Rename ---
  const handleRenameSubmit = (e) => {
    e.preventDefault();
    if (!renameName.trim() || !renameTarget) return;

    const { path, type } = renameTarget;
    const parts = path.split('/');
    parts[parts.length - 1] = renameName.trim();
    const newPath = parts.join('/');

    if (type === 'folder') {
      renameFolder(path, newPath);
    } else {
      renameFile(path, newPath);
    }

    setRenameTarget(null);
    setRenameName('');
  };

  // --- Open local files (File System Access API with fallback) ---
  const handleOpenLocalFiles = async () => {
    try {
      if ('showOpenFilePicker' in window) {
        const handles = await window.showOpenFilePicker({ multiple: true });
        for (const handle of handles) {
          const file = await handle.getFile();
          const content = await file.text();
          const name = file.name;
          
          // Don't overwrite existing files — prefix with "imported/" if collision
          const path = files[name] ? `imported/${name}` : name;
          createFile(path);
          // Queue content update for after React state settles
          setTimeout(() => updateFileContent(path, content), 50);
        }
      } else {
        // Fallback: use hidden input
        fileInputRef.current?.click();
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Failed to open files:', err);
      }
    }
  };

  const handleOpenLocalFolder = async () => {
    try {
      if ('showDirectoryPicker' in window) {
        const dirHandle = await window.showDirectoryPicker();
        await readDirectoryRecursive(dirHandle, dirHandle.name);
      } else {
        // Fallback: use hidden input with webkitdirectory
        folderInputRef.current?.click();
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Failed to open folder:', err);
      }
    }
  };

  // Recursive directory reader for File System Access API
  const readDirectoryRecursive = async (dirHandle, basePath) => {
    createFolder(basePath);
    setExpandedFolders(prev => ({ ...prev, [basePath]: true }));

    for await (const [name, handle] of dirHandle.entries()) {
      const entryPath = `${basePath}/${name}`;
      if (handle.kind === 'directory') {
        await readDirectoryRecursive(handle, entryPath);
      } else {
        try {
          const file = await handle.getFile();
          const content = await file.text();
          createFile(entryPath);
          setTimeout(() => updateFileContent(entryPath, content), 50);
        } catch (err) {
          console.error(`Failed to read ${entryPath}:`, err);
        }
      }
    }
  };

  // Fallback handler for <input type="file"> (no File System Access API)
  const handleFileInputChange = (e) => {
    const fileList = e.target.files;
    if (!fileList) return;

    Array.from(fileList).forEach(async (file) => {
      const content = await file.text();
      const path = file.webkitRelativePath || file.name;
      
      // Create parent folders
      const parts = path.split('/');
      for (let i = 1; i < parts.length; i++) {
        createFolder(parts.slice(0, i).join('/'));
      }
      
      createFile(path);
      setTimeout(() => updateFileContent(path, content), 50);
    });

    // Reset input
    e.target.value = '';
  };

  // --- Build deep nested file tree ---
  const buildFileTree = () => {
    const tree = { children: {}, files: [] };

    // Register all explicit folders
    const allFolders = new Set(folders);

    // Also gather folders implied by file paths
    Object.keys(files).forEach(filePath => {
      const parts = filePath.split('/');
      for (let i = 1; i < parts.length; i++) {
        allFolders.add(parts.slice(0, i).join('/'));
      }
    });

    // Insert folders into tree structure
    const sortedFolders = Array.from(allFolders).sort();
    sortedFolders.forEach(folderPath => {
      const parts = folderPath.split('/');
      let node = tree;
      parts.forEach(part => {
        if (!node.children[part]) {
          node.children[part] = { children: {}, files: [] };
        }
        node = node.children[part];
      });
    });

    // Insert files into their parent folder
    Object.keys(files).forEach(filePath => {
      const parts = filePath.split('/');
      if (parts.length === 1) {
        tree.files.push(files[filePath]);
      } else {
        let node = tree;
        for (let i = 0; i < parts.length - 1; i++) {
          if (!node.children[parts[i]]) {
            node.children[parts[i]] = { children: {}, files: [] };
          }
          node = node.children[parts[i]];
        }
        node.files.push(files[filePath]);
      }
    });

    return tree;
  };

  // --- Recursive folder renderer ---
  const renderFolderNode = (folderName, folderNode, fullPath, depth = 0) => {
    const isExpanded = expandedFolders[fullPath];
    const isRenaming = renameTarget?.path === fullPath && renameTarget?.type === 'folder';
    const isCreatingHere = (creatingType && creatingParent === fullPath);
    const subFolderNames = Object.keys(folderNode.children).sort();
    const folderFiles = [...folderNode.files].sort((a, b) => a.name.localeCompare(b.name));

    return (
      <div key={fullPath} className="tree-folder-group">
        <div 
          className="tree-node tree-folder"
          onClick={() => toggleFolder(fullPath)}
          style={{ paddingLeft: `${0.75 + depth * 0.75}rem` }}
        >
          {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <Folder size={14} className="folder-icon" />
          {isRenaming ? (
            <form 
              onSubmit={handleRenameSubmit}
              onClick={(e) => e.stopPropagation()}
              className="rename-file-form"
            >
              <input
                type="text"
                value={renameName}
                onChange={(e) => setRenameName(e.target.value)}
                className="rename-input"
                autoFocus
                onBlur={() => setRenameTarget(null)}
                onKeyDown={(e) => { if (e.key === 'Escape') setRenameTarget(null); }}
              />
            </form>
          ) : (
            <span>{folderName}</span>
          )}

          {userRole !== 'viewer' && !isRenaming && (
            <div className="file-node-actions folder-actions">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleStartCreate('file', fullPath);
                }}
                title="New File Here"
              >
                <FilePlus size={12} />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleStartCreate('folder', fullPath);
                }}
                title="New Folder Here"
              >
                <FolderPlus size={12} />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setRenameTarget({ path: fullPath, type: 'folder' });
                  setRenameName(folderName);
                }}
                title="Rename Folder"
              >
                <Edit size={12} />
              </button>
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  deleteFolder(fullPath);
                }}
                title="Delete Folder"
              >
                <Trash2 size={12} />
              </button>
            </div>
          )}
        </div>

        {isExpanded && (
          <div className="folder-contents">
            {/* Inline create input for items inside this folder */}
            {isCreatingHere && (
              <form onSubmit={handleCreateSubmit} className="create-file-form inline-create-form">
                <div className="inline-create-indicator">
                  {creatingType === 'folder' ? <FolderPlus size={12} /> : <FilePlus size={12} />}
                </div>
                <input
                  type="text"
                  placeholder={creatingType === 'folder' ? 'folder name...' : 'filename.ext...'}
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  className="create-file-input"
                  autoFocus
                  onBlur={handleCancelCreate}
                  onKeyDown={(e) => { if (e.key === 'Escape') handleCancelCreate(); }}
                />
              </form>
            )}

            {/* Render sub-folders recursively */}
            {subFolderNames.map(subName => {
              const subPath = `${fullPath}/${subName}`;
              return renderFolderNode(subName, folderNode.children[subName], subPath, depth + 1);
            })}

            {/* Render files in this folder */}
            {folderFiles.map(file => renderFileNode(file, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  // --- File node renderer ---
  const renderFileNode = (file, depth = 0) => {
    const isActive = file.path === activeFile;
    const isRenaming = renameTarget?.path === file.path && renameTarget?.type === 'file';
    const fileTypers = typingPeers.filter(p => p.file === file.path);

    return (
      <div 
        key={file.path} 
        className={`tree-node tree-file ${isActive ? 'active' : ''}`}
        onClick={() => openFile(file.path)}
        style={{ paddingLeft: `${0.75 + depth * 0.75}rem` }}
      >
        <FileIcon language={file.language} size={14} />
        {isRenaming ? (
          <form 
            onSubmit={handleRenameSubmit}
            onClick={(e) => e.stopPropagation()}
            className="rename-file-form"
          >
            <input
              type="text"
              value={renameName}
              onChange={(e) => setRenameName(e.target.value)}
              className="rename-input"
              autoFocus
              onBlur={() => setRenameTarget(null)}
              onKeyDown={(e) => { if (e.key === 'Escape') setRenameTarget(null); }}
            />
          </form>
        ) : (
          <span className="file-name-text">{file.name}</span>
        )}

        {fileTypers.length > 0 && !isRenaming && (
          <span
            className="file-editing-badge"
            title={`${fileTypers.map(p => p.userName).join(', ')} editing`}
          >
            <span
              className="file-editing-dot"
              style={{ backgroundColor: fileTypers[0].userColor || '#6366f1' }}
            />
            <span className="file-editing-name">
              {fileTypers[0].userName?.split(' ')[0] || 'Editing'}
              {fileTypers.length > 1 ? ` +${fileTypers.length - 1}` : ''}
            </span>
          </span>
        )}
        
        {userRole !== 'viewer' && !isRenaming && (
          <div className="file-node-actions">
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setRenameTarget({ path: file.path, type: 'file' });
                setRenameName(file.name);
              }}
              title="Rename File"
            >
              <Edit size={12} />
            </button>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                deleteFile(file.path);
              }}
              title="Delete File"
            >
              <Trash2 size={12} />
            </button>
          </div>
        )}
      </div>
    );
  };

  const fileTree = buildFileTree();
  const rootFolderNames = Object.keys(fileTree.children).sort();
  const rootFiles = [...fileTree.files].sort((a, b) => a.name.localeCompare(b.name));

  return (
      <div className="workspace-layout">
        {/* 1. Leftmost Mini Sidebar Toggles */}
      <div className="side-dock">
        <div className="dock-actions">
          <button 
            className={`dock-btn ${sidebarTab === 'files' ? 'active' : ''}`}
            onClick={() => setSidebarTab('files')}
            title="File Explorer"
          >
            <Folder size={20} />
          </button>
          <button 
            className={`dock-btn ${sidebarTab === 'search' ? 'active' : ''}`}
            onClick={() => setSidebarTab('search')}
            title="Search Files"
          >
            <Search size={20} />
          </button>
          <button 
            className={`dock-btn ${sidebarTab === 'chat' ? 'active' : ''}`}
            onClick={() => setSidebarTab('chat')}
            title="Chat Panel"
          >
            <MessageSquare size={20} />
          </button>
          
          <div className="dock-divider"></div>
          
          <button 
            className={`dock-btn ${isTerminalOpen ? 'active' : ''}`}
            onClick={() => setIsTerminalOpen(!isTerminalOpen)}
            title="Toggle Terminal"
          >
            <Terminal size={20} />
          </button>
          

        </div>

        <div className="dock-bottom-actions">
          <button className="dock-btn" onClick={() => setIsSettingsOpen(true)} title="Settings">
            <Settings size={20} />
          </button>
          <button className="dock-btn logout-btn" onClick={() => setIsLogoutModalOpen(true)} title="Sign Out">
            <LogOut size={20} />
          </button>
        </div>
      </div>

      {/* 2. Primary Sidebar Section */}
      <div className="workspace-sidebar">
        {sidebarTab === 'files' ? (
          <div className="file-explorer">
            <div className="sidebar-section-header">
              <span className="font-heading">Explorer</span>
              {userRole !== 'viewer' && (
                <div className="explorer-header-actions">
                  <button 
                    className="add-file-btn" 
                    onClick={() => handleStartCreate('file', '')}
                    title="New File"
                  >
                    <FilePlus size={15} />
                  </button>
                  <button 
                    className="add-file-btn" 
                    onClick={() => handleStartCreate('folder', '')}
                    title="New Folder"
                  >
                    <FolderPlus size={15} />
                  </button>
                  <button 
                    className="add-file-btn" 
                    onClick={handleOpenLocalFiles}
                    title="Open File from Computer"
                  >
                    <Upload size={15} />
                  </button>
                  <button 
                    className="add-file-btn" 
                    onClick={handleOpenLocalFolder}
                    title="Open Folder from Computer"
                  >
                    <FolderOpen size={15} />
                  </button>
                </div>
              )}
            </div>

            {/* Root-level create input */}
            {creatingType && creatingParent === '' && (
              <form onSubmit={handleCreateSubmit} className="create-file-form">
                <div className="create-form-row">
                  <div className="inline-create-indicator">
                    {creatingType === 'folder' ? <FolderPlus size={13} /> : <FilePlus size={13} />}
                  </div>
                  <input
                    type="text"
                    placeholder={creatingType === 'folder' ? 'folder name...' : 'filename.ext...'}
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                    className="create-file-input"
                    autoFocus
                    onBlur={handleCancelCreate}
                    onKeyDown={(e) => { if (e.key === 'Escape') handleCancelCreate(); }}
                  />
                </div>
              </form>
            )}

            {/* Render Folders & Files */}
            <div className="file-tree-container font-mono">
              {/* Render Folder Nodes (recursively) */}
              {rootFolderNames.map(folderName => 
                renderFolderNode(folderName, fileTree.children[folderName], folderName, 0)
              )}

              {/* Render Root Files */}
              {rootFiles.map(file => renderFileNode(file, 0))}

              {/* Empty state */}
              {rootFolderNames.length === 0 && rootFiles.length === 0 && !creatingType && (
                <div className="empty-explorer">
                  <Folder size={32} />
                  <p>No files yet</p>
                  <span>Create a file or open from your computer</span>
                </div>
              )}
            </div>
          </div>
        ) : sidebarTab === 'search' ? (
          <SearchPanel />
        ) : (
          <ChatPanel />
        )}
      </div>

      {/* 3. Main Editor Body */}
      <div className="workspace-editor-panel">
        {/* Editor Main Header Bar */}
        <header className="workspace-header">
          <div className="header-meta">
            {onLeaveRoom && (
              <button className="dashboard-back-btn" onClick={onLeaveRoom} title="Back to Dashboard">
                <ChevronLeft size={16} />
                <span>Dashboard</span>
              </button>
            )}
            <div className="header-divider" />
            <div className="room-title-badge">
              <FolderGit2 size={18} className="room-icon" />
              <span className="room-display-name">{project?.name || activeRoomCode || 'Workspace'}</span>
            </div>
            <button className="room-code-tag" onClick={handleCopyCode} title="Click to copy Room Code">
              <span className="code-label">Room:</span>
              <span className="code-val">{canonicalRoomCode}</span>
              {copiedCode ? <Check size={13} className="code-copied-icon" /> : <Copy size={13} />}
            </button>
          </div>
          <ActiveCollaborators
            activeFile={activeFile}
            roomCode={canonicalRoomCode}
            typingPeers={typingPeers}
          />
        </header>

        {/* Editor tabs toolbar and Monaco Container */}
        <EditorToolbar typingPeers={typingPeers} />
        <div className="editor-view-frame" style={{ display: 'flex', flexDirection: 'column', height: '100%', position: 'relative' }}>
          <div style={{ flex: 1, minHeight: 0 }}>
            <CollaborationEditor userRole={userRole} />
          </div>
          <InlineComments projectId={canonicalRoomCode} />
          {isTerminalOpen && (
            <TerminalPanel 
              onClose={() => setIsTerminalOpen(false)} 
              isExpanded={isTerminalExpanded}
              onToggleExpand={() => setIsTerminalExpanded(!isTerminalExpanded)}
            />
          )}
        </div>
      </div>

      {/* Hidden file inputs for fallback local open */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        style={{ display: 'none' }}
        onChange={handleFileInputChange}
      />
      <input
        ref={folderInputRef}
        type="file"
        webkitdirectory=""
        directory=""
        multiple
        style={{ display: 'none' }}
        onChange={handleFileInputChange}
      />

      {/* 5. Settings Modal */}
      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />

      {/* 6. Logout Confirmation Modal */}
      <Modal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        title="Confirm Sign Out"
        size="small"
      >
        <div style={{ padding: '1rem 0' }}>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem', fontSize: '0.95rem' }}>
            Are you sure you want to sign out of your account?
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
            <Button variant="secondary" onClick={() => setIsLogoutModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={logout} style={{ backgroundColor: 'var(--danger)' }}>
              Sign Out
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export const Workspace = ({ activeRoomCode, userRole = 'editor', onLeaveRoom }) => {
  return (
    <YjsProvider roomCode={activeRoomCode}>
      <WorkspaceContent
        activeRoomCode={activeRoomCode}
        userRole={userRole}
        onLeaveRoom={onLeaveRoom}
      />
    </YjsProvider>
  );
};

export default Workspace;
