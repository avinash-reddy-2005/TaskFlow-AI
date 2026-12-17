import { useState, useEffect, useRef } from "react";
import { Bot, Send, X, Plus, RotateCcw, Sparkles } from "lucide-react";
import { aiService } from "../../services/aiService";
import { taskService } from "../../services/taskService";
import { useToast } from "../../context/ToastContext";
import { getApiErrorMessage } from "../../services/api";

const STARTER_PROMPTS = [
  "What should I work on first today?",
  "Help me break down my overdue tasks",
  "Create a 2-hour deep work schedule for me",
];

export const AiChatModal = ({
  initialPrompt = "",
  categories = [],
  onClose,
  onTasksChanged,
}) => {
  const toast = useToast();
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hi! I can see your current tasks and deadlines. Ask me anything about what to prioritize, how to plan your schedule, or how to get unstuck.",
      suggestedTasks: [],
    },
  ]);
  const [input, setInput] = useState(initialPrompt);
  const [streaming, setStreaming] = useState(false);
  const [addingTaskKey, setAddingTaskKey] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming]);

  const handleSend = async (textToSend) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || streaming) return;

    const userMsgId = `user-${Date.now()}`;
    const assistantMsgId = `assistant-${Date.now()}`;

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: "user", content: trimmed },
      {
        id: assistantMsgId,
        role: "assistant",
        content: "",
        suggestedTasks: [],
      },
    ]);
    setInput("");
    setStreaming(true);

    try {
      const result = await aiService.sendChatMessage(
        {
          conversationId,
          message: trimmed,
        },
        {
          onMeta: (meta) => {
            if (meta?.conversationId) {
              setConversationId(meta.conversationId);
            }
          },
          onDelta: (delta) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, content: (m.content || "") + delta }
                  : m,
              ),
            );
          },
        },
      );

      if (result?.conversation?._id) {
        setConversationId(result.conversation._id);
      }

      if (result?.assistantMessage) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  content: result.assistantMessage.content,
                  suggestedTasks: result.assistantMessage.suggestedTasks || [],
                }
              : m,
          ),
        );
      }
    } catch (err) {
      const errMsg = getApiErrorMessage(
        err,
        "Unable to reach your AI assistant right now.",
      );
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? { ...m, content: errMsg, isError: true }
            : m,
        ),
      );
    } finally {
      setStreaming(false);
    }
  };

  const handleAddSuggestedTask = async (taskItem, key) => {
    setAddingTaskKey(key);
    try {
      const isObj = typeof taskItem === 'object' && taskItem !== null;
      const title = isObj ? taskItem.title : String(taskItem);
      const description = isObj && taskItem.description ? taskItem.description.trim() : '';
      const priority = isObj && taskItem.priority ? taskItem.priority : 'Medium';

      let categoryId = null;
      if (isObj && taskItem.category) {
        const matchedCat = categories.find(
          (c) => c.name.toLowerCase() === String(taskItem.category).trim().toLowerCase()
        );
        if (matchedCat) {
          categoryId = matchedCat._id;
        }
      }

      await taskService.createTask({
        title,
        description,
        priority,
        category: categoryId,
      });

      toast.success(`Added "${title}" to My Tasks!`);
      onTasksChanged?.();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not add task.'));
    } finally {
      setAddingTaskKey(null);
    }
  };


  const handleNewChat = () => {
    setConversationId(null);
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        role: "assistant",
        content: "Started a fresh chat! How can I help with your tasks today?",
        suggestedTasks: [],
      },
    ]);
  };

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-chat-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-card"
        style={{
          maxWidth: 680,
          width: "100%",
          height: "82vh",
          maxHeight: 720,
          display: "flex",
          flexDirection: "column",
          padding: 22,
          gap: 14,
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid var(--color-border)",
            paddingBottom: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div className="user-avatar" style={{ width: 36, height: 36 }}>
              <Bot size={18} />
            </div>
            <div>
              <h2
                id="ai-chat-modal-title"
                className="modal-title"
                style={{ fontSize: "1.05rem" }}
              >
                Chat with TaskFlow AI
              </h2>
              <p
                style={{
                  margin: 0,
                  fontSize: "0.78rem",
                  color: "var(--color-text-muted)",
                }}
              >
                Personalized to your tasks, priorities, and upcoming deadlines
              </p>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleNewChat}
              disabled={streaming}
              title="Start a new conversation"
            >
              <RotateCcw size={14} />
              <span>New Chat</span>
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="Close chat"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Recessed Chat Messages Area */}
        <div
          style={{
            flex: 1,
            overflowY: "auto",
            padding: 16,
            borderRadius: "var(--radius-lg)",
            background: "var(--color-surface)",
            boxShadow: "var(--shadow-inset)",
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          {messages.map((msg) => {
            const isUser = msg.role === "user";
            return (
              <div
                key={msg.id}
                style={{
                  display: "flex",
                  justifyContent: isUser ? "flex-end" : "flex-start",
                  gap: 10,
                }}
              >
                {!isUser && (
                  <div
                    className="user-avatar"
                    style={{
                      width: 30,
                      height: 30,
                      flexShrink: 0,
                      marginTop: 2,
                    }}
                  >
                    <Sparkles size={14} />
                  </div>
                )}

                <div
                  style={{
                    maxWidth: isUser ? "78%" : "86%",
                    padding: "11px 15px",
                    borderRadius: isUser
                      ? "18px 18px 4px 18px"
                      : "18px 18px 18px 4px",
                    background: isUser
                      ? "linear-gradient(135deg, #132E35, #2D4A53)"
                      : "var(--color-surface)",
                    color: isUser
                      ? "#FFFFFF"
                      : msg.isError
                        ? "var(--color-danger)"
                        : "var(--color-text)",
                    boxShadow: isUser
                      ? "4px 4px 10px rgba(13, 31, 35, 0.22), -2px -2px 6px #FFFFFF"
                      : "var(--shadow-sm)",
                    border: isUser ? "none" : "1px solid var(--color-border)",
                    fontSize: "0.9rem",
                    lineHeight: 1.55,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {msg.content || (streaming && !isUser ? "Thinking..." : "")}

                  {msg.suggestedTasks?.length > 0 && (
                    <div
                      style={{
                        marginTop: 12,
                        paddingTop: 10,
                        borderTop: "1px solid var(--color-border)",
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      <span
                        style={{
                          fontSize: "0.78rem",
                          fontWeight: 700,
                          color: "var(--color-text-secondary)",
                        }}
                      >
                        Suggested Tasks to Add:
                      </span>
                      {msg.suggestedTasks.map((t, idx) => {
                        const key = `${msg.id}-task-${idx}`;
                        const title = typeof t === "string" ? t : t.title;
                        return (
                          <div
                            key={key}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 8,
                              padding: "7px 10px",
                              borderRadius: "var(--radius-md)",
                              background: "var(--color-surface)",
                              boxShadow: "var(--shadow-inset-sm)",
                            }}
                          >
                            <span
                              style={{ fontSize: "0.84rem", fontWeight: 500 }}
                            >
                              {title}
                            </span>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={addingTaskKey === key}
                              onClick={() => handleAddSuggestedTask(t, key)}
                            >
                              <Plus size={13} />
                              <span>
                                {addingTaskKey === key ? "Adding..." : "Add"}
                              </span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        {/* Starter Prompt Chips */}
        {messages.length <= 2 && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="btn btn-secondary btn-sm"
                style={{
                  borderRadius: "var(--radius-full)",
                  fontSize: "0.78rem",
                }}
                disabled={streaming}
                onClick={() => handleSend(prompt)}
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          style={{ display: "flex", gap: 10 }}
        >
          <input
            className="input"
            style={{ flex: 1 }}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a follow-up question or ask for advice..."
            disabled={streaming}
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={streaming || !input.trim()}
          >
            <Send size={16} />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
};
