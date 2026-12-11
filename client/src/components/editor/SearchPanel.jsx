import React, { useState, useMemo } from 'react';
import { Search, X, Replace, ChevronDown, ChevronRight, FileCode } from 'lucide-react';
import { useEditor } from '../../hooks/useEditor';
import { FileIcon } from '../ui/FileIcon';
import './SearchPanel.css';

export const SearchPanel = () => {
  const { files, openFile, editorRef } = useEditor();

  const [searchQuery, setSearchQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [showReplace, setShowReplace] = useState(false);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [useRegex, setUseRegex] = useState(false);
  const [expandedFiles, setExpandedFiles] = useState({});

  // Perform search across all files
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];

    const results = [];

    Object.values(files).forEach((file) => {
      if (!file.content) return;

      const lines = file.content.split('\n');
      const matches = [];

      lines.forEach((line, index) => {
        let isMatch = false;

        if (useRegex) {
          try {
            const flags = caseSensitive ? 'g' : 'gi';
            const regex = new RegExp(searchQuery, flags);
            isMatch = regex.test(line);
          } catch {
            // Invalid regex, skip
          }
        } else {
          const haystack = caseSensitive ? line : line.toLowerCase();
          const needle = caseSensitive ? searchQuery : searchQuery.toLowerCase();
          isMatch = haystack.includes(needle);
        }

        if (isMatch) {
          matches.push({
            lineNumber: index + 1,
            lineContent: line.trim(),
            filePath: file.path
          });
        }
      });

      if (matches.length > 0) {
        results.push({
          file,
          matches
        });
      }
    });

    return results;
  }, [searchQuery, files, caseSensitive, useRegex]);

  const totalMatches = searchResults.reduce((sum, r) => sum + r.matches.length, 0);

  const toggleFileExpanded = (path) => {
    setExpandedFiles(prev => ({ ...prev, [path]: !prev[path] }));
  };

  const handleResultClick = (filePath, lineNumber) => {
    openFile(filePath);
    // Give Monaco a moment to mount/switch, then reveal the line
    setTimeout(() => {
      if (editorRef) {
        editorRef.revealLineInCenter(lineNumber);
        editorRef.setPosition({ lineNumber, column: 1 });
        editorRef.focus();
      }
    }, 100);
  };

  // Highlight the search term within a line
  const highlightMatch = (text, query) => {
    if (!query.trim()) return text;

    try {
      const flags = caseSensitive ? 'g' : 'gi';
      const escapedQuery = useRegex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(${escapedQuery})`, flags);
      const parts = text.split(regex);

      return parts.map((part, i) => {
        if (regex.test(part)) {
          // Reset lastIndex for global regex
          regex.lastIndex = 0;
          return <span key={i} className="search-highlight">{part}</span>;
        }
        return part;
      });
    } catch {
      return text;
    }
  };

  return (
    <div className="search-panel-container">
      <div className="search-panel-header">
        <h3 className="font-heading">Search</h3>
      </div>

      {/* Search Input */}
      <div className="search-input-group">
        <div className="search-input-row">
          <div className="search-input-wrapper">
            <Search size={14} className="search-input-icon" />
            <input
              type="text"
              placeholder="Search across files..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                // Auto-expand all file results
                const expanded = {};
                Object.values(files).forEach(f => { expanded[f.path] = true; });
                setExpandedFiles(expanded);
              }}
              className="search-input"
              autoFocus
            />
            {searchQuery && (
              <button className="search-clear-btn" onClick={() => setSearchQuery('')}>
                <X size={12} />
              </button>
            )}
          </div>
          <button
            className={`search-toggle-btn ${showReplace ? 'active' : ''}`}
            onClick={() => setShowReplace(!showReplace)}
            title="Toggle Replace"
          >
            <Replace size={14} />
          </button>
        </div>

        {showReplace && (
          <div className="search-input-row">
            <div className="search-input-wrapper">
              <Replace size={14} className="search-input-icon" />
              <input
                type="text"
                placeholder="Replace with..."
                value={replaceQuery}
                onChange={(e) => setReplaceQuery(e.target.value)}
                className="search-input"
              />
            </div>
          </div>
        )}

        {/* Search Options */}
        <div className="search-options">
          <button
            className={`search-option-btn ${caseSensitive ? 'active' : ''}`}
            onClick={() => setCaseSensitive(!caseSensitive)}
            title="Match Case"
          >
            Aa
          </button>
          <button
            className={`search-option-btn ${useRegex ? 'active' : ''}`}
            onClick={() => setUseRegex(!useRegex)}
            title="Use Regular Expression"
          >
            .*
          </button>
          {searchQuery && (
            <span className="search-result-count">
              {totalMatches} result{totalMatches !== 1 ? 's' : ''} in {searchResults.length} file{searchResults.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>
      </div>

      {/* Search Results */}
      <div className="search-results-container font-mono">
        {searchResults.length === 0 && searchQuery.trim() && (
          <div className="search-no-results">
            <Search size={32} strokeWidth={1} />
            <p>No results found</p>
          </div>
        )}

        {searchResults.map(({ file, matches }) => {
          const isExpanded = expandedFiles[file.path] !== false; // default expanded

          return (
            <div key={file.path} className="search-result-file">
              <div
                className="search-result-file-header"
                onClick={() => toggleFileExpanded(file.path)}
              >
                {isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                <FileIcon language={file.language} size={14} />
                <span className="search-result-filename">{file.name}</span>
                <span className="search-result-badge">{matches.length}</span>
              </div>

              {isExpanded && (
                <div className="search-result-matches">
                  {matches.map((match, idx) => (
                    <div
                      key={idx}
                      className="search-result-line"
                      onClick={() => handleResultClick(match.filePath, match.lineNumber)}
                    >
                      <span className="search-line-number">{match.lineNumber}</span>
                      <span className="search-line-content">
                        {highlightMatch(match.lineContent, searchQuery)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
