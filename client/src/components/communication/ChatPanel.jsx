import React, { useState, useEffect, useRef } from 'react';
import { Send, MessageSquare } from 'lucide-react';
import { useSocket } from '../../hooks/useSocket';
import { useAuth } from '../../hooks/useAuth';
import { Button } from '../ui/Button';
import './ChatPanel.css';

export const ChatPanel = () => {
  const { socket, isConnected } = useSocket();
  const { user } = useAuth();
  const [messages, setMessages] = useState([
    { id: '1', system: true, text: 'Welcome to the room chat channel!' }
  ]);
  const [inputVal, setInputVal] = useState('');
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (!socket || !isConnected) return;

    const handleNewMessage = (msg) => {
      setMessages(prev => [...prev, msg]);
    };

    const handleUserJoin = ({ userName }) => {
      setMessages(prev => [
        ...prev,
        { id: Math.random().toString(), system: true, text: `${userName} joined the workspace` }
      ]);
    };

    const handleUserLeave = ({ userName }) => {
      setMessages(prev => [
        ...prev,
        { id: Math.random().toString(), system: true, text: `${userName} left the workspace` }
      ]);
    };

    socket.on('chat-message', handleNewMessage);
    socket.on('user-joined', handleUserJoin);
    socket.on('user-disconnected', handleUserLeave);

    return () => {
      socket.off('chat-message', handleNewMessage);
      socket.off('user-joined', handleUserJoin);
      socket.off('user-disconnected', handleUserLeave);
    };
  }, [socket, isConnected]);

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!inputVal.trim() || !user) return;

    const newMsg = {
      id: 'msg_' + Math.random().toString(36).substr(2, 9),
      userId: user.id,
      userName: user.name,
      userColor: user.color,
      userAvatar: user.avatar,
      text: inputVal.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, newMsg]);
    setInputVal('');

    if (socket && isConnected) {
      socket.emit('chat-message', newMsg);
    } else {
      // Simulate simple bot response when offline
      setTimeout(() => {
        setMessages(prev => [
          ...prev,
          {
            id: 'bot_' + Math.random(),
            userId: 'bot',
            userName: 'Local Bot',
            userColor: '#9c27b0',
            text: `You said: "${newMsg.text}". (Note: Sync is currently offline. Connect socket server for peer chat)`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }
        ]);
      }, 1000);
    }
  };

  return (
    <div className="chat-panel-container">
      <div className="chat-header">
        <MessageSquare size={16} />
        <h3 className="font-heading">Workspace Chat</h3>
      </div>

      <div className="chat-messages-container">
        {messages.map((msg) => {
          if (msg.system) {
            return (
              <div key={msg.id} className="chat-system-message">
                <span>{msg.text}</span>
              </div>
            );
          }

          const isMe = msg.userId === user?.id;

          return (
            <div key={msg.id} className={`chat-message-bubble ${isMe ? 'message-me' : 'message-them'}`}>
              {!isMe && (
                <span className="message-author" style={{ color: msg.userColor }}>
                  {msg.userName}
                </span>
              )}
              <div className="message-content-bubble" style={!isMe ? { borderLeft: `3px solid ${msg.userColor}` } : {}}>
                <p className="message-text">{msg.text}</p>
                <span className="message-time">{msg.timestamp}</span>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={handleSendMessage} className="chat-input-form">
        <input
          type="text"
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          placeholder="Send a message..."
          className="chat-input"
        />
        <button type="submit" className="chat-send-btn" disabled={!inputVal.trim()}>
          <Send size={16} />
        </button>
      </form>
    </div>
  );
};
