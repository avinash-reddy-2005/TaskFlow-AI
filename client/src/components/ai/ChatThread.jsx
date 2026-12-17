import { useState, useRef, useEffect } from 'react';
import {
  Send,
  Sparkles,
  Copy,
  Check,
  RefreshCw,
  Plus,
  AlertCircle,
  Loader2,
  Bot,
  User as UserIcon,
} from 'lucide-react';
import { useChat } from '../../context/ChatContext';
import { MarkdownRenderer } from './MarkdownRenderer';
import { getPriorityBadgeClass } from '../../utils/formatters';

const SUGGESTED_PROMPTS = [
  'Break down my project into smaller tasks.',
  'Help me prioritize my pending tasks.',
  'Create a task for preparing my interview.',
  'Summarize my current productivity.',
  'Suggest what I should work on today.',
];

export const ChatThread = ({ compact = false }) => {
  const {
    activeConversation,
    loadingConversation,
    sending,
    streamingContent,
    chatError,
    sendMessage,
    regenerateLastResponse,
    retryLastMessage,
    addSuggestedTask,
  } = useChat();

  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const [addedTasksMap, setAddedTasksMap] = useState({});
  const [addingTaskKey, setAddingTaskKey] = useState('');
  const bottomRef = useRef(null);

  const messages = activeConversation?.messages || [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, streamingContent, sending]);

  const handleSend = async (e) => {
    e?.preventDefault();
    if (!input.trim() || sending) return;
    const text = input;
    setInput('');
    const ok = await sendMessage(text);
    if (!ok) {
      setInput(text);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleCopyMessage = async (msgId, content) => {
    try {
      await navigator.clipboard?.writeText(content);
      setCopiedId(msgId);
      setTimeout(() => setCopiedId(''), 1800);
    } catch (_err) {
      // ignore clipboard restriction
    }
  };

  const handleAddSuggestion = async (key, suggestion) => {
    setAddingTaskKey(key);
    try {
      const created = await addSuggestedTask(suggestion);
      if (created) {
        setAddedTasksMap((prev) => ({ ...prev, [key]: true }));
      }
    } finally {
      setAddingTaskKey('');
    }
  };

  const lastAssistantIndex = [...messages]
    .map((m, idx) => (m.role === 'assistant' ? idx : -1))
    .filter((idx) => idx !== -1)
    .pop();

  return (
    <div className="chat-thread-root">
      <div className={`chat-messages ${compact ? 'compact' : ''}`}>
        {loadingConversation ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 8 }}>
            <div className="skeleton" style={{ height: 48, width: '65%', alignSelf: 'flex-end' }} />
            <div className="skeleton" style={{ height: 84, width: '80%' }} />
          </div>
        ) : messages.length === 0 && !sending ? (
          <div className="chat-welcome">
            <div className="chat-welcome-icon">
              <Sparkles size={compact ? 22 : 28} />
            </div>
            <h3>Ask TaskFlow AI anything about your work</h3>
            <p>
              Plan projects, prioritize deadlines, summarize productivity, or generate actionable
              tasks with your approval.
            </p>
            <div className="chat-suggestions-grid">
              {SUGGESTED_PROMPTS.slice(0, compact ? 3 : 5).map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className="chat-prompt-chip"
                  onClick={() => sendMessage(prompt)}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              const msgKey = msg._id || `msg_${idx}`;
              const isLatestAssistant = !isUser && idx === lastAssistantIndex;

              return (
                <div key={msgKey} className={`chat-bubble-row ${isUser ? 'user' : 'assistant'}`}>
                  <div className={`chat-avatar ${isUser ? 'user' : 'assistant'}`}>
                    {isUser ? <UserIcon size={15} /> : <Bot size={15} />}
                  </div>

                  <div className={`chat-bubble ${isUser ? 'user' : 'assistant'}`}>
                    {isUser ? (
                      <div style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</div>
                    ) : (
                      <>
                        <MarkdownRenderer content={msg.content} />

                        {Array.isArray(msg.suggestedTasks) && msg.suggestedTasks.length > 0 && (
                          <div className="chat-suggested-tasks">
                            <div className="chat-suggested-label">
                              Suggested Tasks (Review before adding)
                            </div>
                            {msg.suggestedTasks.map((sug, sIdx) => {
                              const sugKey = `${msgKey}_sug_${sIdx}`;
                              const isAdded = Boolean(addedTasksMap[sugKey]);
                              const isAdding = addingTaskKey === sugKey;

                              return (
                                <div key={sugKey} className="chat-suggested-card">
                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                      <strong style={{ fontSize: '0.88rem' }}>{sug.title}</strong>
                                      <span className={getPriorityBadgeClass(sug.priority)}>
                                        {sug.priority}
                                      </span>
                                      {sug.categoryName && (
                                        <span className="badge badge-pending">{sug.categoryName}</span>
                                      )}
                                    </div>
                                    {sug.description && (
                                      <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                                        {sug.description}
                                      </p>
                                    )}
                                    {Array.isArray(sug.subtasks) && sug.subtasks.length > 0 && (
                                      <div style={{ marginTop: 4, fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                                        Includes {sug.subtasks.length} subtasks
                                      </div>
                                    )}
                                  </div>

                                  <button
                                    type="button"
                                    className={`btn btn-sm ${isAdded ? 'btn-secondary' : 'btn-primary'}`}
                                    disabled={isAdded || isAdding}
                                    onClick={() => handleAddSuggestion(sugKey, sug)}
                                  >
                                    {isAdded ? (
                                      <>
                                        <Check size={13} /> Added
                                      </>
                                    ) : isAdding ? (
                                      'Adding...'
                                    ) : (
                                      <>
                                        <Plus size={13} /> Add to Tasks
                                      </>
                                    )}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <div className="chat-msg-actions">
                          <button
                            type="button"
                            className="chat-action-btn"
                            onClick={() => handleCopyMessage(msgKey, msg.content)}
                            aria-label="Copy response"
                          >
                            {copiedId === msgKey ? <Check size={13} /> : <Copy size={13} />}
                            <span>{copiedId === msgKey ? 'Copied' : 'Copy'}</span>
                          </button>

                          {isLatestAssistant && (
                            <button
                              type="button"
                              className="chat-action-btn"
                              onClick={regenerateLastResponse}
                              disabled={sending}
                              aria-label="Regenerate response"
                            >
                              <RefreshCw size={13} />
                              <span>Regenerate</span>
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="chat-bubble-row assistant">
                <div className="chat-avatar assistant">
                  <Bot size={15} />
                </div>
                <div className="chat-bubble assistant">
                  {streamingContent ? (
                    <MarkdownRenderer content={streamingContent} />
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-text-muted)', fontSize: '0.88rem' }}>
                      <Loader2 size={15} className="spin" />
                      <span>Thinking...</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {chatError && (
          <div className="alert-error" role="alert" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertCircle size={16} />
              {chatError}
            </span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={retryLastMessage}>
              Retry
            </button>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      <form className="chat-input-bar" onSubmit={handleSend}>
        <textarea
          className="chat-textarea"
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Message TaskFlow AI... (Enter to send, Shift+Enter for new line)"
          aria-label="Chat message input"
          disabled={sending}
        />
        <button
          type="submit"
          className="btn btn-primary"
          style={{ padding: '9px 14px' }}
          disabled={sending || !input.trim()}
          aria-label="Send message"
        >
          {sending ? <Loader2 size={16} className="spin" /> : <Send size={16} />}
        </button>
      </form>
    </div>
  );
};
