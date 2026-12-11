import React, { createContext, useState, useEffect } from 'react';
import { useSocket } from '../hooks/useSocket';

export const EditorContext = createContext(null);

export const EditorProvider = ({ children }) => {
  const [files, setFiles] = useState({});
  const [folders, setFolders] = useState(new Set()); // Track explicit/empty folders
  const [activeFile, setActiveFile] = useState(null);
  const [openTabs, setOpenTabs] = useState([]);
  const [project, setProject] = useState(null);
  const [projectId, setProjectId] = useState(null);
  const [monacoRef, setMonacoRef] = useState(null);
  const [editorRef, setEditorRef] = useState(null);
  const { socket, isConnected } = useSocket();

  const loadProject = async (newProjectId, attempt = 0) => {
    try {
      const token = localStorage.getItem('collab_editor_token');
      const res = await fetch(`/api/projects/${encodeURIComponent(newProjectId)}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (res.status === 503 && attempt < 3) {
        setTimeout(() => loadProject(newProjectId, attempt + 1), 800);
        return;
      }

      const data = await res.json();
      if (data.success && data.documents) {
        if (data.project) {
          setProject(data.project);
          const canonical = data.project.roomCode || data.project.id;
          setProjectId(canonical);
        } else {
          setProjectId(newProjectId);
        }

        const fileMap = {};
        const folderSet = new Set();
        data.documents.forEach(doc => {
          fileMap[doc.path] = {
            name: doc.name,
            path: doc.path,
            content: doc.content,
            language: doc.language
          };
          // Track all parent folders from file paths
          const parts = doc.path.split('/');
          for (let i = 1; i < parts.length; i++) {
            folderSet.add(parts.slice(0, i).join('/'));
          }
        });
        setFiles(fileMap);
        setFolders(folderSet);
        
        // Open README by default if exists
        if (fileMap['README.md']) {
          setOpenTabs(['README.md']);
          setActiveFile('README.md');
        } else if (Object.keys(fileMap).length > 0) {
          const first = Object.keys(fileMap)[0];
          setOpenTabs([first]);
          setActiveFile(first);
        }
      }
    } catch (err) {
      console.error('Failed to load project', err);
    }
  };

  // Detect file language from extension
  const getLanguageFromExtension = (filename) => {
    const ext = filename.split('.').pop().toLowerCase();
    const langMap = {
      'js': 'javascript', 'jsx': 'javascript', 'mjs': 'javascript', 'cjs': 'javascript',
      'ts': 'typescript', 'tsx': 'typescript',
      'html': 'html', 'htm': 'html',
      'css': 'css', 'scss': 'scss', 'less': 'less', 'sass': 'scss',
      'json': 'json', 'jsonc': 'json',
      'md': 'markdown', 'mdx': 'markdown',
      'py': 'python', 'pyw': 'python',
      'java': 'java',
      'c': 'c', 'h': 'c',
      'cpp': 'cpp', 'cc': 'cpp', 'cxx': 'cpp', 'hpp': 'cpp',
      'cs': 'csharp',
      'go': 'go',
      'rs': 'rust',
      'rb': 'ruby',
      'php': 'php',
      'swift': 'swift',
      'kt': 'kotlin', 'kts': 'kotlin',
      'r': 'r',
      'sql': 'sql',
      'sh': 'shell', 'bash': 'shell', 'zsh': 'shell',
      'ps1': 'powershell', 'psm1': 'powershell',
      'bat': 'bat', 'cmd': 'bat',
      'yml': 'yaml', 'yaml': 'yaml',
      'xml': 'xml', 'svg': 'xml', 'xsl': 'xml',
      'toml': 'ini',
      'ini': 'ini', 'cfg': 'ini', 'conf': 'ini',
      'dockerfile': 'dockerfile',
      'graphql': 'graphql', 'gql': 'graphql',
      'lua': 'lua',
      'perl': 'perl', 'pl': 'perl',
      'dart': 'dart',
      'vue': 'html',
      'env': 'ini',
      'gitignore': 'ini',
      'log': 'plaintext', 'txt': 'plaintext'
    };
    // Handle special filenames like Dockerfile, Makefile
    const basename = filename.split('/').pop().toLowerCase();
    if (basename === 'dockerfile') return 'dockerfile';
    if (basename === 'makefile') return 'makefile';

    return langMap[ext] || 'plaintext';
  };

  const openFile = (path) => {
    if (!files[path]) return;
    if (!openTabs.includes(path)) {
      setOpenTabs([...openTabs, path]);
    }
    setActiveFile(path);
  };

  const closeFile = (path) => {
    const nextTabs = openTabs.filter(t => t !== path);
    setOpenTabs(nextTabs);
    
    if (activeFile === path && nextTabs.length > 0) {
      setActiveFile(nextTabs[nextTabs.length - 1]);
    } else if (nextTabs.length === 0) {
      setActiveFile(null);
    }
  };

  const updateFileContent = (path, newContent) => {
    setFiles(prev => ({
      ...prev,
      [path]: {
        ...prev[path],
        content: newContent
      }
    }));
    // Note: Socket emit for DB persistence is handled by CollaborationEditor
    // Yjs handles real-time peer-to-peer sync automatically
  };

  const createFile = (filePath) => {
    if (files[filePath]) return false; // File already exists
    
    const name = filePath.split('/').pop();
    const language = getLanguageFromExtension(name);
    
    const newFile = {
      name,
      path: filePath,
      content: '',
      language
    };

    setFiles(prev => ({
      ...prev,
      [filePath]: newFile
    }));

    // Also register all parent folders
    const parts = filePath.split('/');
    if (parts.length > 1) {
      setFolders(prev => {
        const next = new Set(prev);
        for (let i = 1; i < parts.length; i++) {
          next.add(parts.slice(0, i).join('/'));
        }
        return next;
      });
    }
    
    openFile(filePath);

    if (socket && isConnected && projectId) {
      socket.emit('file-create', { path: filePath, language, projectId });
    }
    return true;
  };

  // Create an empty folder (or nested path like "src/components/ui")
  const createFolder = (folderPath) => {
    const normalized = folderPath.replace(/\/+$/, ''); // strip trailing slashes
    if (!normalized) return false;

    setFolders(prev => {
      const next = new Set(prev);
      // Register this folder and all parent segments
      const parts = normalized.split('/');
      for (let i = 1; i <= parts.length; i++) {
        next.add(parts.slice(0, i).join('/'));
      }
      return next;
    });

    if (socket && isConnected && projectId) {
      socket.emit('folder-create', { path: normalized, projectId });
    }
    return true;
  };

  // Delete a folder and all files inside it
  const deleteFolder = (folderPath) => {
    const prefix = folderPath + '/';

    // Close and remove all files inside
    const newFiles = { ...files };
    Object.keys(newFiles).forEach(fp => {
      if (fp.startsWith(prefix) || fp === folderPath) {
        closeFile(fp);
        delete newFiles[fp];
      }
    });
    setFiles(newFiles);

    // Remove this folder and all sub-folders
    setFolders(prev => {
      const next = new Set(prev);
      for (const f of prev) {
        if (f === folderPath || f.startsWith(prefix)) {
          next.delete(f);
        }
      }
      return next;
    });

    if (socket && isConnected && projectId) {
      socket.emit('folder-delete', { path: folderPath, projectId });
    }
  };

  // Rename a folder — moves all children
  const renameFolder = (oldPath, newPath) => {
    const oldPrefix = oldPath + '/';
    const newPrefix = newPath + '/';

    // Move all files
    const newFiles = { ...files };
    Object.keys(newFiles).forEach(fp => {
      if (fp.startsWith(oldPrefix)) {
        const newFp = newPrefix + fp.slice(oldPrefix.length);
        const newName = newFp.split('/').pop();
        newFiles[newFp] = { ...newFiles[fp], path: newFp, name: newName };
        delete newFiles[fp];

        // Update tabs
        setOpenTabs(prev => prev.map(t => t === fp ? newFp : t));
        if (activeFile === fp) setActiveFile(newFp);
      }
    });
    setFiles(newFiles);

    // Move all folders
    setFolders(prev => {
      const next = new Set();
      for (const f of prev) {
        if (f === oldPath) {
          next.add(newPath);
        } else if (f.startsWith(oldPrefix)) {
          next.add(newPrefix + f.slice(oldPrefix.length));
        } else {
          next.add(f);
        }
      }
      return next;
    });

    if (socket && isConnected && projectId) {
      socket.emit('folder-rename', { oldPath, newPath, projectId });
    }
    return true;
  };

  const deleteFile = (filePath) => {
    if (!files[filePath]) return;
    
    closeFile(filePath);
    
    const newFiles = { ...files };
    delete newFiles[filePath];
    setFiles(newFiles);

    if (socket && isConnected && projectId) {
      socket.emit('file-delete', { path: filePath, projectId });
    }
  };

  const renameFile = (oldPath, newPath) => {
    if (!files[oldPath] || files[newPath]) return false;
    
    const oldFile = files[oldPath];
    const newName = newPath.split('/').pop();
    const newLanguage = getLanguageFromExtension(newName);

    const renamedFile = {
      ...oldFile,
      name: newName,
      path: newPath,
      language: newLanguage
    };

    const newFiles = { ...files };
    delete newFiles[oldPath];
    newFiles[newPath] = renamedFile;
    setFiles(newFiles);

    // Update tabs
    setOpenTabs(openTabs.map(t => t === oldPath ? newPath : t));
    if (activeFile === oldPath) {
      setActiveFile(newPath);
    }

    if (socket && isConnected && projectId) {
      socket.emit('file-rename', { oldPath, newPath, name: newName, projectId });
    }
    return true;
  };

  // Sync edits from other users via socket
  useEffect(() => {
    if (!socket) return;


    // Note: file-change is handled by CollaborationEditor + Yjs binding
    // EditorContext only handles structural changes (create, delete, rename)


    socket.on('file-create', ({ path, language }) => {
      const name = path.split('/').pop();
      setFiles(prev => ({
        ...prev,
        [path]: { name, path, content: '', language }
      }));
    });

    socket.on('file-delete', ({ path }) => {
      deleteFile(path);
    });

    socket.on('file-rename', ({ oldPath, newPath, name }) => {
      renameFile(oldPath, newPath);
    });

    socket.on('folder-create', ({ path }) => {
      createFolder(path);
    });

    socket.on('folder-delete', ({ path }) => {
      deleteFolder(path);
    });

    socket.on('folder-rename', ({ oldPath, newPath }) => {
      renameFolder(oldPath, newPath);
    });

    return () => {
      socket.off('file-create');
      socket.off('file-delete');
      socket.off('file-rename');
      socket.off('folder-create');
      socket.off('folder-delete');
      socket.off('folder-rename');
    };
  }, [socket, files]);

  return (
    <EditorContext.Provider
      value={{
        files,
        folders,
        activeFile,
        openTabs,
        project,
        setProject,
        projectId,
        openFile,
        closeFile,
        updateFileContent,
        createFile,
        createFolder,
        deleteFile,
        deleteFolder,
        renameFile,
        renameFolder,
        loadProject,
        getLanguageFromExtension,
        monacoRef,
        setMonacoRef,
        editorRef,
        setEditorRef
      }}
    >
      {children}
    </EditorContext.Provider>
  );
};
