import React from 'react';
import { Code } from 'lucide-react';
import { ProjectCard } from './ProjectCard';
import './CollaborativeProjects.css';

export const CollaborativeProjects = ({ projects = [], onJoinProject, isLoading }) => {
  if (isLoading) {
    return (
      <div className="collaborative-projects-container">
        <div className="projects-grid">
          {[1, 2, 3].map(i => (
             <div key={i} className="project-card skeleton-card glass-panel">
               <div className="skeleton-line title" />
               <div className="skeleton-line desc" />
               <div className="skeleton-line desc short" />
             </div>
          ))}
        </div>
      </div>
    );
  }

  if (projects.length === 0) {
    return (
      <div className="empty-workspaces glass-panel">
        <div className="empty-icon"><Code size={32} /></div>
        <p>No workspaces found. Create or join one to get started!</p>
      </div>
    );
  }

  return (
    <div className="collaborative-projects-container">
      <div className="projects-grid">
        {projects.map((project) => (
          <ProjectCard
            key={project.id}
            project={project}
            onJoin={onJoinProject}
          />
        ))}
      </div>
    </div>
  );
};

export default CollaborativeProjects;
