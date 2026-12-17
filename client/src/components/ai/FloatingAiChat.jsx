import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  X,
  Minus,
  Maximize2,
  Minimize2,
  Plus,
  ExternalLink,
} from 'lucide-react';
import { useChat } from '../../context/ChatContext';
import { ChatThread } from './ChatThread';

export const FloatingAiChat = () => {
  const navigate = useNavigate();
  const {
    aiStatus,
    activeConversation,
    widgetOpen,
    setWidgetOpen,
    widgetMinimized,
    setWidgetMinimized,
    widgetMaximized,
    setWidgetMaximized,
    startNewChat,
  } = useChat();

  if (!widgetOpen) {
    return (
      <button
        type="button"
        className="floating-ai-fab"
        onClick={() => {
          setWidgetOpen(true);
          setWidgetMinimized(false);
        }}
        aria-label="Open AI Assistant"
        title="Ask TaskFlow AI"
      >
        <Sparkles size={20} />
        <span className="floating-ai-fab-label">AI Assistant</span>
      </button>
    );
  }

  return (
    <section
      className={`floating-ai-window ${widgetMinimized ? 'minimized' : ''} ${widgetMaximized ? 'maximized' : ''}`}
      aria-label="Floating AI Assistant"
    >
      <header className="floating-ai-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span className="brand-icon" style={{ width: 26, height: 26, borderRadius: 7 }}>
            <Sparkles size={14} />
          </span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: '0.88rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {activeConversation?.title || 'TaskFlow AI'}
            </div>
            {aiStatus && (
              <div style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>
                {aiStatus.isMock ? 'Mock AI Mode' : 'Groq AI'}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <button
            type="button"
            className="icon-btn"
            style={{ width: 28, height: 28 }}
            onClick={startNewChat}
            title="New chat"
            aria-label="Start new chat"
          >
            <Plus size={15} />
          </button>

          <button
            type="button"
            className="icon-btn"
            style={{ width: 28, height: 28 }}
            onClick={() => {
              setWidgetOpen(false);
              navigate('/ai-assistant');
            }}
            title="Open full-page AI Assistant"
            aria-label="Open full-page AI Assistant"
          >
            <ExternalLink size={14} />
          </button>

          <button
            type="button"
            className="icon-btn"
            style={{ width: 28, height: 28 }}
            onClick={() => setWidgetMinimized((prev) => !prev)}
            title={widgetMinimized ? 'Restore' : 'Minimize'}
            aria-label={widgetMinimized ? 'Restore chat widget' : 'Minimize chat widget'}
          >
            <Minus size={15} />
          </button>

          {!widgetMinimized && (
            <button
              type="button"
              className="icon-btn"
              style={{ width: 28, height: 28 }}
              onClick={() => setWidgetMaximized((prev) => !prev)}
              title={widgetMaximized ? 'Exit full size' : 'Maximize'}
              aria-label={widgetMaximized ? 'Restore chat size' : 'Maximize chat widget'}
            >
              {widgetMaximized ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          )}

          <button
            type="button"
            className="icon-btn"
            style={{ width: 28, height: 28 }}
            onClick={() => setWidgetOpen(false)}
            title="Close"
            aria-label="Close AI Assistant"
          >
            <X size={15} />
          </button>
        </div>
      </header>

      {!widgetMinimized && (
        <div className="floating-ai-body">
          <ChatThread compact />
        </div>
      )}
    </section>
  );
};
