import React, { useState, useEffect, useCallback } from 'react';
import { MessageSquare, Send, X, Check, Trash2 } from 'lucide-react';
import { useEditor } from '../../hooks/useEditor';
import { useAuth } from '../../hooks/useAuth';
import './InlineComments.css';

export const InlineComments = ({ projectId }) => {
  const { activeFile, editorRef, monacoRef } = useEditor();
  const { user } = useAuth();

  const [comments, setComments] = useState([]);
  const [activeLineComment, setActiveLineComment] = useState(null); // line number with open popover
  const [newCommentText, setNewCommentText] = useState('');
  const [decorationIds, setDecorationIds] = useState([]);

  const token = localStorage.getItem('collab_editor_token');

  // Fetch comments for the active file
  const fetchComments = useCallback(async () => {
    if (!projectId || !activeFile) return;

    try {
      const res = await fetch(
        `/api/projects/${projectId}/comments?filePath=${encodeURIComponent(activeFile)}`,
        { headers: { 'Authorization': `Bearer ${token}` } }
      );
      const data = await res.json();
      if (data.success) {
        setComments(data.comments);
      }
    } catch (err) {
      console.error('Failed to fetch comments:', err);
    }
  }, [projectId, activeFile, token]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  // Apply glyph margin decorations to lines with comments
  useEffect(() => {
    if (!editorRef || !monacoRef || !activeFile) return;

    const linesWithComments = [...new Set(
      comments
        .filter(c => !c.resolved)
        .map(c => c.lineNumber)
    )];

    const newDecorations = linesWithComments.map(lineNumber => ({
      range: new monacoRef.Range(lineNumber, 1, lineNumber, 1),
      options: {
        glyphMarginClassName: 'comment-glyph-icon',
        glyphMarginHoverMessage: { value: `💬 ${comments.filter(c => c.lineNumber === lineNumber && !c.resolved).length} comment(s) — click margin to view` }
      }
    }));

    const ids = editorRef.deltaDecorations(decorationIds, newDecorations);
    setDecorationIds(ids);

    return () => {
      // Clean up on unmount / re-run
    };
  }, [comments, editorRef, monacoRef, activeFile]);

  // Listen for glyph margin clicks
  useEffect(() => {
    if (!editorRef) return;

    const disposable = editorRef.onMouseDown((e) => {
      if (
        e.target.type === monacoRef?.editor?.MouseTargetType?.GUTTER_GLYPH_MARGIN ||
        e.target.type === 2 // fallback numeric value for glyph margin
      ) {
        const lineNumber = e.target.position?.lineNumber;
        if (lineNumber) {
          setActiveLineComment(prev => prev === lineNumber ? null : lineNumber);
          setNewCommentText('');
        }
      }
    });

    return () => disposable.dispose();
  }, [editorRef, monacoRef]);

  const handleAddComment = async () => {
    if (!newCommentText.trim() || !activeLineComment) return;

    try {
      const res = await fetch(`/api/projects/${projectId}/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          filePath: activeFile,
          lineNumber: activeLineComment,
          content: newCommentText.trim(),
          authorName: user?.name || 'Anonymous'
        })
      });

      const data = await res.json();
      if (data.success) {
        setComments(prev => [...prev, data.comment]);
        setNewCommentText('');
      }
    } catch (err) {
      console.error('Failed to add comment:', err);
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      const res = await fetch(`/api/projects/${projectId}/comments/${commentId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      const data = await res.json();
      if (data.success) {
        setComments(prev => prev.filter(c => c.id !== commentId));
      }
    } catch (err) {
      console.error('Failed to delete comment:', err);
    }
  };

  const handleResolveComment = async (commentId) => {
    try {
      const res = await fetch(`/api/projects/${projectId}/comments/${commentId}/resolve`, {
        method: 'PATCH',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      const data = await res.json();
      if (data.success) {
        setComments(prev => prev.map(c => c.id === commentId ? data.comment : c));
      }
    } catch (err) {
      console.error('Failed to resolve comment:', err);
    }
  };

  // Get comments for the currently active popover line
  const lineComments = comments.filter(
    c => c.lineNumber === activeLineComment && !c.resolved
  );

  if (!activeLineComment) return null;

  // Calculate popover position based on the line
  const getPopoverStyle = () => {
    if (!editorRef) return {};
    const topPos = editorRef.getTopForLineNumber(activeLineComment);
    const scrollTop = editorRef.getScrollTop();
    const top = topPos - scrollTop + 20;
    return { top: `${Math.max(top, 40)}px` };
  };

  return (
    <div className="inline-comment-popover" style={getPopoverStyle()}>
      <div className="comment-popover-header">
        <div className="comment-popover-title">
          <MessageSquare size={14} />
          <span className="font-heading">Line {activeLineComment}</span>
          <span className="comment-count-badge">{lineComments.length}</span>
        </div>
        <button
          className="comment-close-btn"
          onClick={() => setActiveLineComment(null)}
        >
          <X size={14} />
        </button>
      </div>

      <div className="comment-list">
        {lineComments.length === 0 && (
          <p className="comment-empty">No comments on this line yet.</p>
        )}
        {lineComments.map((comment) => (
          <div key={comment.id} className="comment-item">
            <div className="comment-item-header">
              <span className="comment-author">{comment.authorName}</span>
              <span className="comment-time">
                {new Date(comment.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
            <p className="comment-text">{comment.content}</p>
            <div className="comment-item-actions">
              <button
                className="comment-action-btn resolve"
                onClick={() => handleResolveComment(comment.id)}
                title="Resolve"
              >
                <Check size={12} />
              </button>
              {comment.authorId === user?.id && (
                <button
                  className="comment-action-btn delete"
                  onClick={() => handleDeleteComment(comment.id)}
                  title="Delete"
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="comment-input-area">
        <input
          type="text"
          placeholder="Add a comment..."
          value={newCommentText}
          onChange={(e) => setNewCommentText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAddComment()}
          className="comment-input"
          autoFocus
        />
        <button
          className="comment-send-btn"
          onClick={handleAddComment}
          disabled={!newCommentText.trim()}
        >
          <Send size={14} />
        </button>
      </div>
    </div>
  );
};
