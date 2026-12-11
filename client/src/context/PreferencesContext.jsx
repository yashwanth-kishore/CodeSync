import React, { createContext, useState, useEffect } from 'react';

export const PreferencesContext = createContext(null);

export const PreferencesProvider = ({ children }) => {
  const [preferences, setPreferences] = useState({
    theme: 'vs-dark', // 'vs-dark' or 'vs-light'
    fontSize: 14,
    minimap: false,
    wordWrap: 'off',
    keybindings: {
      save: 'Ctrl+S',
      format: 'Shift+Alt+F'
    }
  });

  // Load from local storage
  useEffect(() => {
    const saved = localStorage.getItem('collab_editor_prefs');
    if (saved) {
      try {
        setPreferences(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to parse preferences');
      }
    }
  }, []);

  const updatePreference = (key, value) => {
    setPreferences(prev => {
      const updated = { ...prev, [key]: value };
      localStorage.setItem('collab_editor_prefs', JSON.stringify(updated));
      return updated;
    });
  };

  return (
    <PreferencesContext.Provider value={{ preferences, updatePreference }}>
      {children}
    </PreferencesContext.Provider>
  );
};
