import React from 'react';
import { History, FileEdit, UserPlus, GitCommit } from 'lucide-react';
import './RecentActivity.css';

export const RecentActivity = ({ activities = [] }) => {
  const getActivityIcon = (type) => {
    switch (type) {
      case 'edit':
        return <FileEdit size={14} className="activity-icon edit-icon" />;
      case 'join':
        return <UserPlus size={14} className="activity-icon join-icon" />;
      case 'commit':
      default:
        return <GitCommit size={14} className="activity-icon commit-icon" />;
    }
  };

  return (
    <div className="recent-activity-panel glass-panel">
      <div className="panel-header">
        <History size={16} />
        <h4 className="font-heading">Recent Workspace Activity</h4>
      </div>

      <div className="activity-timeline">
        {activities.length === 0 ? (
          <p className="no-activity">No recent activities recorded.</p>
        ) : (
          activities.map((activity) => (
            <div key={activity.id} className="activity-item">
              <div className="icon-column">
                {getActivityIcon(activity.type)}
                <div className="timeline-connector"></div>
              </div>
              <div className="content-column">
                <p className="activity-text">
                  <span className="activity-user">{activity.userName}</span>{' '}
                  {activity.text}
                </p>
                <span className="activity-time">{activity.time}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default RecentActivity;
