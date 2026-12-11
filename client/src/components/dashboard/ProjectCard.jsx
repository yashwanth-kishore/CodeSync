import React, { useState } from 'react';
import { Code, Users, ExternalLink, MoreVertical, Copy, Edit2, Trash2, History, Globe, Lock, FileText, Clock } from 'lucide-react';
import { Button } from '../ui/Button';
import './ProjectCard.css';

export const ProjectCard = ({ project, onJoin }) => {
  const [showMenu, setShowMenu] = useState(false);

  return (
    <div className="project-card glass-panel animate-fade-in">
      <div className="card-header">
        <div className="project-header-left">
          <div className="project-icon-wrapper">
            <Code size={20} className="project-icon" />
          </div>
          <div className="header-meta">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', maxWidth: '100%' }}>
              <h4 className="project-title font-heading">{project.name}</h4>
              <div style={{ flexShrink: 0 }}>
                {project.visibility === 'private' ? (
                  <span className="visibility-badge private"><Lock size={12}/> Private</span>
                ) : (
                  <span className="visibility-badge shared"><Globe size={12}/> Shared</span>
                )}
              </div>
            </div>
          </div>
        </div>
        
        <div className="project-actions-menu">
          <button className="icon-btn" onClick={() => setShowMenu(!showMenu)}>
            <MoreVertical size={16} />
          </button>
          {showMenu && (
             <div className="quick-actions-dropdown">
               <button onClick={() => onJoin(project.roomCode)}><ExternalLink size={14}/> Open</button>
               <button onClick={() => {
                 navigator.clipboard.writeText(`${window.location.origin}/?room=${encodeURIComponent(project.roomCode)}`);
                 setShowMenu(false);
               }}><Copy size={14}/> Copy Invite</button>
               <button onClick={() => onJoin(project.roomCode)}><Edit2 size={14}/> Open</button>
             </div>
          )}
        </div>
      </div>

      <p className="project-desc">{project.description}</p>
      
      <div className="project-metadata">
         <div className="meta-item"><FileText size={14}/> <span>{project.lastOpenedFile || 'No file opened'}</span></div>
         <div className="meta-item"><Clock size={14}/> <span>{project.lastUpdated || 'Recently'}</span></div>
      </div>

      <div className="card-footer">
        <div className="collaborator-badge">
          <Users size={14} />
          <span>{project.activeUsers || 1} active</span>
        </div>

        <Button
          variant="secondary"
          size="small"
          onClick={() => onJoin(project.roomCode)}
          icon={ExternalLink}
        >
          Open Editor
        </Button>
      </div>
    </div>
  );
};

export default ProjectCard;
