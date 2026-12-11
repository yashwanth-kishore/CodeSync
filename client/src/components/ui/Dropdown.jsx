import React, { useState, useEffect, useRef } from 'react';
import './Dropdown.css';

export const Dropdown = ({
  trigger,
  items = [],
  align = 'right',
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Close dropdown on clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  return (
    <div className={`dropdown-container ${className}`} ref={dropdownRef}>
      <div className="dropdown-trigger" onClick={() => setIsOpen(!isOpen)}>
        {trigger}
      </div>

      {isOpen && (
        <div className={`dropdown-menu dropdown-align-${align} glass-panel animate-fade-in`}>
          {items.map((item, idx) => {
            if (item.divider) {
              return <div key={`div-${idx}`} className="dropdown-divider" />;
            }
            return (
              <button
                key={idx}
                type="button"
                className={`dropdown-item ${item.variant ? `variant-${item.variant}` : ''}`}
                onClick={() => {
                  if (item.onClick) item.onClick();
                  setIsOpen(false);
                }}
                disabled={item.disabled}
              >
                {item.icon && <item.icon size={16} className="dropdown-item-icon" />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
