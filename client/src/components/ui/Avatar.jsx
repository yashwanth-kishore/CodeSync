import React from 'react';
import './Avatar.css';

export const Avatar = ({
  src,
  name = '?',
  size = 'medium',
  borderColor,
  isTyping = false,
  status,
  className = '',
  ...props
}) => {
  const getInitials = (n) => {
    return n.split(' ').map(part => part[0]).join('').toUpperCase().substring(0, 2);
  };

  const ringStyle = borderColor ? { borderColor: borderColor } : {};

  return (
    <div 
      className={`avatar-container avatar-${size} ${isTyping ? 'avatar-typing' : ''} ${className}`}
      style={ringStyle}
      title={name}
      {...props}
    >
      {src ? (
        <img src={src} alt={name} className="avatar-img" />
      ) : (
        <span className="avatar-fallback font-heading">{getInitials(name)}</span>
      )}
      
      {status && (
        <span className={`avatar-status-badge badge-${status}`}></span>
      )}

      {isTyping && (
        <div className="typing-indicator-dots">
          <span></span>
          <span></span>
          <span></span>
        </div>
      )}
    </div>
  );
};

export const AvatarGroup = ({ children, max = 4, className = '' }) => {
  const childrenArray = React.Children.toArray(children);
  const visibleAvatars = childrenArray.slice(0, max);
  const extraCount = childrenArray.length - max;

  return (
    <div className={`avatar-group-container ${className}`}>
      {visibleAvatars.map((avatar, idx) => (
        <div key={idx} className="avatar-group-item">
          {avatar}
        </div>
      ))}
      {extraCount > 0 && (
        <div className="avatar-container avatar-medium avatar-group-extra font-heading">
          +{extraCount}
        </div>
      )}
    </div>
  );
};
