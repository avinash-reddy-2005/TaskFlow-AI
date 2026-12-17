import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { aiService } from '../services/aiService';
import { taskService } from '../services/taskService';
import { categoryService } from '../services/categoryService';
import { getApiErrorMessage } from '../services/api';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const ChatContext = createContext(null);

export const ChatProvider = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const toast = useToast();

  const [aiStatus, setAiStatus] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [activeConversation, setActiveConversation] = useState(null);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingConversation, setLoadingConversation] = useState(false);

  const [sending, setSending] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [chatError, setChatError] = useState('');
  const [lastFailedPrompt, setLastFailedPrompt] = useState('');

  // Floating widget state preserved across navigation and minimize/close
  const [widgetOpen, setWidgetOpen] = useState(false);
  const [widgetMinimized, setWidgetMinimized] = useState(false);
  const [widgetMaximized, setWidgetMaximized] = useState(false);

  const searchQueryRef = useRef('');

  const loadConversations = useCallback(async (search = searchQueryRef.current) => {
    if (!isAuthenticated) return;
    searchQueryRef.current = search;
    setLoadingList(true);
    try {
      const list = await aiService.getConversations(search);
      setConversations(list);
    } catch (_err) {
      // ignore background list load errors
    } finally {
      setLoadingList(false);
    }
  }, [isAuthenticated]);

  const loadAiStatus = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const status = await aiService.getStatus();
      setAiStatus(status);
    } catch (_err) {
      // ignore
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      loadAiStatus();
      loadConversations('');
    } else {
      setConversations([]);
      setActiveConversationId(null);
      setActiveConversation(null);
      setWidgetOpen(false);
      setChatError('');
      setStreamingContent('');
    }
  }, [isAuthenticated, loadAiStatus, loadConversations]);

  const selectConversation = useCallback(async (conversationId) => {
    if (!conversationId) {
      setActiveConversationId(null);
      setActiveConversation(null);
      setChatError('');
      return;
    }

    setActiveConversationId(conversationId);
    setLoadingConversation(true);
    setChatError('');
    try {
      const conv = await aiService.getConversation(conversationId);
      setActiveConversation(conv);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load conversation.'));
    } finally {
      setLoadingConversation(false);
    }
  }, [toast]);

  const startNewChat = useCallback(() => {
    setActiveConversationId(null);
    setActiveConversation(null);
    setChatError('');
    setLastFailedPrompt('');
    setStreamingContent('');
  }, []);

  const renameConversation = useCallback(async (id, newTitle) => {
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    try {
      const updated = await aiService.renameConversation(id, trimmed);
      setConversations((prev) =>
        prev.map((c) => (c._id === id ? { ...c, title: updated.title } : c))
      );
      setActiveConversation((prev) =>
        prev && prev._id === id ? { ...prev, title: updated.title } : prev
      );
      toast.success('Conversation renamed.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to rename conversation.'));
    }
  }, [toast]);

  const deleteConversation = useCallback(async (id) => {
    try {
      await aiService.deleteConversation(id);
      setConversations((prev) => prev.filter((c) => c._id !== id));
      if (activeConversationId === id) {
        setActiveConversationId(null);
        setActiveConversation(null);
      }
      toast.info('Conversation deleted.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete conversation.'));
    }
  }, [activeConversationId, toast]);

  const clearAllConversations = useCallback(async () => {
    try {
      await aiService.clearConversations();
      setConversations([]);
      setActiveConversationId(null);
      setActiveConversation(null);
      toast.info('Conversation history cleared.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to clear conversations.'));
    }
  }, [toast]);

  const sendMessage = useCallback(async (rawText) => {
    const text = rawText.trim();
    if (!text || sending) return false;

    setChatError('');
    setLastFailedPrompt('');
    setSending(true);
    setStreamingContent('');

    const optimisticUserMsg = {
      _id: `temp_user_${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };

    const previousConv = activeConversation;

    setActiveConversation((prev) => ({
      _id: prev?._id || 'pending',
      title: prev?.title || text.slice(0, 52),
      messages: [...(prev?.messages || []), optimisticUserMsg],
    }));

    try {
      const result = await aiService.sendChatMessage(
        {
          conversationId: activeConversationId || undefined,
          message: text,
        },
        {
          onMeta: (meta) => {
            if (meta.conversationId && !activeConversationId) {
              setActiveConversationId(meta.conversationId);
            }
          },
          onDelta: (delta) => {
            setStreamingContent((prev) => prev + delta);
          },
        }
      );

      setActiveConversationId(result.conversation._id);
      setActiveConversation(result.conversation);
      setStreamingContent('');
      await loadConversations();
      return true;
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to get AI response.');
      setChatError(msg);
      setLastFailedPrompt(text);
      setStreamingContent('');
      setActiveConversation(previousConv);
      return false;
    } finally {
      setSending(false);
    }
  }, [sending, activeConversation, activeConversationId, loadConversations]);

  const regenerateLastResponse = useCallback(async () => {
    if (!activeConversationId || sending) return;
    setChatError('');
    setSending(true);
    setStreamingContent('');

    try {
      const result = await aiService.sendChatMessage(
        {
          conversationId: activeConversationId,
          regenerate: true,
        },
        {
          onDelta: (delta) => {
            setStreamingContent((prev) => prev + delta);
          },
        }
      );
      setActiveConversation(result.conversation);
      setStreamingContent('');
      await loadConversations();
    } catch (err) {
      setChatError(getApiErrorMessage(err, 'Failed to regenerate response.'));
      setStreamingContent('');
    } finally {
      setSending(false);
    }
  }, [activeConversationId, sending, loadConversations]);

  const retryLastMessage = useCallback(async () => {
    if (!lastFailedPrompt) return;
    await sendMessage(lastFailedPrompt);
  }, [lastFailedPrompt, sendMessage]);

  const addSuggestedTask = useCallback(async (suggestion) => {
    try {
      const categories = await categoryService.getCategories();
      const matchedCat = categories.find(
        (c) =>
          suggestion.categoryName &&
          c.name.toLowerCase() === suggestion.categoryName.trim().toLowerCase()
      );

      const created = await taskService.createTask({
        title: suggestion.title,
        description: suggestion.description || '',
        priority: suggestion.priority || 'Medium',
        category: matchedCat?._id || null,
        subtasks: Array.isArray(suggestion.subtasks)
          ? suggestion.subtasks.map((s) => ({
              title: typeof s === 'string' ? s : s.title,
              completed: false,
            }))
          : [],
      });

      window.dispatchEvent(new Event('tasks:updated'));
      window.dispatchEvent(new Event('categories:updated'));
      toast.success(`Added task "${created.title}"!`);
      return created;
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to add suggested task.'));
      return null;
    }
  }, [toast]);

  const value = {
    aiStatus,
    conversations,
    activeConversationId,
    activeConversation,
    loadingList,
    loadingConversation,
    sending,
    streamingContent,
    chatError,
    lastFailedPrompt,
    widgetOpen,
    setWidgetOpen,
    widgetMinimized,
    setWidgetMinimized,
    widgetMaximized,
    setWidgetMaximized,
    loadConversations,
    selectConversation,
    startNewChat,
    renameConversation,
    deleteConversation,
    clearAllConversations,
    sendMessage,
    regenerateLastResponse,
    retryLastMessage,
    addSuggestedTask,
  };

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
};

export const useChat = () => {
  const ctx = useContext(ChatContext);
  if (!ctx) {
    throw new Error('useChat must be used within ChatProvider');
  }
  return ctx;
};
