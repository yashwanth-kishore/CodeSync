import React from 'react';
import { FileCode, FileText, FileJson, File, FileType } from 'lucide-react';

const iconColors = {
  javascript: '#f7df1e',
  typescript: '#3178c6',
  python: '#3776ab',
  html: '#e44d26',
  css: '#264de4',
  scss: '#cf649a',
  less: '#1d365d',
  json: '#a8b653',
  markdown: '#ffffff',
  java: '#ed8b00',
  c: '#555555',
  cpp: '#00599c',
  csharp: '#239120',
  go: '#00add8',
  rust: '#dea584',
  ruby: '#cc342d',
  php: '#777bb3',
  swift: '#fa7343',
  kotlin: '#7f52ff',
  sql: '#e38c00',
  shell: '#4eaa25',
  yaml: '#cb171e',
  xml: '#f26522',
  dockerfile: '#2496ed',
  graphql: '#e535ab',
  lua: '#000080',
  dart: '#0175c2',
  powershell: '#012456',
  plaintext: '#888888'
};

export const FileIcon = ({ language = 'plaintext', size = 14 }) => {
  const color = iconColors[language] || iconColors.plaintext;
  
  // Use different icon shapes based on language type
  switch (language) {
    case 'json':
      return <FileJson size={size} style={{ color, flexShrink: 0 }} />;
    case 'markdown':
    case 'plaintext':
      return <FileText size={size} style={{ color, flexShrink: 0 }} />;
    case 'html':
    case 'xml':
      return <FileType size={size} style={{ color, flexShrink: 0 }} />;
    default:
      return <FileCode size={size} style={{ color, flexShrink: 0 }} />;
  }
};
