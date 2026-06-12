import React, { useEffect, useRef, useState } from 'react';
import { useChatStore } from '../stores/useChatStore';
import { useUserStore } from '../stores/useUserStore';

interface ChatPanelProps {
  onSendMessage: (content: string) => void;
}

const ChatPanel: React.FC<ChatPanelProps> = ({ onSendMessage }) => {
  const { messages } = useChatStore();
  const { userId } = useUserStore();
  const [inputValue, setInputValue] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = () => {
    const trimmed = inputValue.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setInputValue('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Messages */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '14px 14px 8px',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        {messages.length === 0 && (
          <div
            style={{
              color: 'var(--text-muted)',
              textAlign: 'center',
              padding: '32px 16px',
              fontSize: 13,
              border: '1px dashed var(--border-color)',
              borderRadius: 'var(--r-sm)',
              margin: 'auto 0',
            }}
          >
            <div style={{ fontSize: 24, marginBottom: 8, opacity: 0.4 }}>◌</div>
            还没有消息<br />
            <span style={{ color: 'var(--text-faint)', fontSize: 12 }}>
              敲下第一行字，让灯下不再寂静
            </span>
          </div>
        )}
        {messages.map((msg) => {
          const mine = msg.userId === userId;
          return (
            <div
              key={msg.id}
              className="fade-in"
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: mine ? 'flex-end' : 'flex-start',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  gap: 8,
                  marginBottom: 4,
                  flexDirection: mine ? 'row-reverse' : 'row',
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: mine ? 'var(--accent-purple-bright)' : 'var(--text-secondary)',
                  }}
                >
                  {mine ? '我' : (msg.username && msg.username !== 'unknown' ? msg.username : `用户${msg.userId.slice(0, 6)}`)}
                </span>
                <span
                  className="font-mono"
                  style={{ fontSize: 10, color: 'var(--text-faint)' }}
                >
                  {formatTime(msg.timestamp)}
                </span>
              </div>
              <div
                style={{
                  maxWidth: '82%',
                  padding: '9px 14px',
                  borderRadius: mine ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                  fontSize: 13.5,
                  lineHeight: 1.5,
                  wordBreak: 'break-word' as const,
                  background: mine
                    ? 'linear-gradient(135deg, rgba(124, 92, 231, 0.95), rgba(94, 63, 196, 0.95))'
                    : 'rgba(255, 255, 255, 0.05)',
                  border: mine
                    ? '1px solid rgba(155, 125, 255, 0.4)'
                    : '1px solid var(--border-color)',
                  color: mine ? '#fff' : 'var(--text-primary)',
                  boxShadow: mine
                    ? '0 4px 16px rgba(124, 92, 231, 0.25)'
                    : '0 2px 8px rgba(0, 0, 0, 0.2)',
                }}
              >
                {msg.content}
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Composer */}
      <div
        style={{
          padding: '12px 14px',
          borderTop: '1px solid var(--border-color)',
          background: 'rgba(11, 11, 20, 0.5)',
        }}
      >
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            className="input-field"
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="说点什么..."
            style={{ padding: '9px 14px', fontSize: 13 }}
          />
          <button
            onClick={handleSend}
            disabled={!inputValue.trim()}
            className="btn btn-primary btn-sm"
            style={{ padding: '0 16px' }}
          >
            ↗
          </button>
        </div>
        <div
          className="font-mono"
          style={{
            marginTop: 6,
            fontSize: 10,
            color: 'var(--text-faint)',
            letterSpacing: '0.1em',
          }}
        >
          <span className="kbd">Enter</span> 发送 · <span className="kbd">Shift</span>+<span className="kbd">Enter</span> 换行
        </div>
      </div>
    </div>
  );
};

export default ChatPanel;
