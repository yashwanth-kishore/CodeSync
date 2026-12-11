import React from 'react';
import { Sun, Moon, Type, Columns, WrapText, Settings, Keyboard } from 'lucide-react';
import { usePreferences } from '../../hooks/usePreferences';
import { Modal } from './Modal';
import './SettingsModal.css';

export const SettingsModal = ({ isOpen, onClose }) => {
  const { preferences, updatePreference } = usePreferences();

  const themes = [
    { value: 'vs-dark', label: 'Dark', icon: Moon, preview: '#1e1e1e' },
    { value: 'vs-light', label: 'Light', icon: Sun, preview: '#ffffff' },
    { value: 'hc-black', label: 'High Contrast', icon: Moon, preview: '#000000' }
  ];

  const fontSizes = [12, 13, 14, 15, 16, 18, 20];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Editor Settings" size="medium">
      <div className="settings-content">
        {/* Theme Selection */}
        <div className="settings-section">
          <h3 className="settings-section-title font-heading">
            <Settings size={16} />
            Theme
          </h3>
          <div className="theme-grid">
            {themes.map(theme => (
              <button
                key={theme.value}
                className={`theme-card ${preferences.theme === theme.value ? 'active' : ''}`}
                onClick={() => updatePreference('theme', theme.value)}
              >
                <div
                  className="theme-preview"
                  style={{ backgroundColor: theme.preview }}
                >
                  <div className="theme-preview-lines">
                    <span style={{ width: '60%', backgroundColor: theme.value === 'vs-light' ? '#333' : '#569cd6' }}></span>
                    <span style={{ width: '80%', backgroundColor: theme.value === 'vs-light' ? '#555' : '#ce9178' }}></span>
                    <span style={{ width: '45%', backgroundColor: theme.value === 'vs-light' ? '#0070c1' : '#4ec9b0' }}></span>
                  </div>
                </div>
                <span className="theme-label">{theme.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Font Size */}
        <div className="settings-section">
          <h3 className="settings-section-title font-heading">
            <Type size={16} />
            Font Size
          </h3>
          <div className="font-size-selector">
            {fontSizes.map(size => (
              <button
                key={size}
                className={`font-size-btn ${preferences.fontSize === size ? 'active' : ''}`}
                onClick={() => updatePreference('fontSize', size)}
              >
                {size}px
              </button>
            ))}
          </div>
        </div>

        {/* Minimap Toggle */}
        <div className="settings-section">
          <h3 className="settings-section-title font-heading">
            <Columns size={16} />
            Minimap
          </h3>
          <div className="toggle-row">
            <span className="toggle-label">Show code minimap on the right side of the editor</span>
            <button
              className={`toggle-switch ${preferences.minimap ? 'on' : 'off'}`}
              onClick={() => updatePreference('minimap', !preferences.minimap)}
              role="switch"
              aria-checked={preferences.minimap}
            >
              <span className="toggle-knob"></span>
            </button>
          </div>
        </div>

        {/* Word Wrap */}
        <div className="settings-section">
          <h3 className="settings-section-title font-heading">
            <WrapText size={16} />
            Word Wrap
          </h3>
          <div className="toggle-row">
            <span className="toggle-label">Wrap long lines instead of horizontal scrolling</span>
            <button
              className={`toggle-switch ${preferences.wordWrap === 'on' ? 'on' : 'off'}`}
              onClick={() => updatePreference('wordWrap', preferences.wordWrap === 'on' ? 'off' : 'on')}
              role="switch"
              aria-checked={preferences.wordWrap === 'on'}
            >
              <span className="toggle-knob"></span>
            </button>
          </div>
        </div>

        {/* Keybindings */}
        <div className="settings-section">
          <h3 className="settings-section-title font-heading">
            <Keyboard size={16} />
            Keybindings
          </h3>
          <div className="toggle-row" style={{ marginBottom: '10px' }}>
            <span className="toggle-label">Save File</span>
            <input 
              type="text" 
              className="settings-input"
              value={preferences.keybindings?.save || 'Ctrl+S'}
              onChange={(e) => updatePreference('keybindings', { ...preferences.keybindings, save: e.target.value })}
              style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', padding: '4px 8px', borderRadius: '4px', width: '120px' }}
            />
          </div>
          <div className="toggle-row">
            <span className="toggle-label">Format Document</span>
            <input 
              type="text" 
              className="settings-input"
              value={preferences.keybindings?.format || 'Shift+Alt+F'}
              onChange={(e) => updatePreference('keybindings', { ...preferences.keybindings, format: e.target.value })}
              style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', padding: '4px 8px', borderRadius: '4px', width: '120px' }}
            />
          </div>
        </div>
      </div>
    </Modal>
  );
};
