import api, { getCsrfToken } from './api';
import { API_BASE_URL } from '../utils/env';

export const aiService = {
  async getStatus() {
    const { data } = await api.get('/ai/status');
    return data.data;
  },

  async generateDescription(payload) {
    const { data } = await api.post('/ai/generate-description', payload);
    return data.data;
  },

  async breakdownTask(payload) {
    const { data } = await api.post('/ai/breakdown-task', payload);
    return data.data;
  },

  async getProductivitySuggestions(payload = {}) {
    const { data } = await api.post('/ai/productivity-suggestions', payload);
    return data.data;
  },

  async getConversations(search = '') {
    const params = search.trim() ? { search: search.trim() } : undefined;
    const { data } = await api.get('/ai/conversations', { params });
    return data.data.conversations;
  },

  async createConversation(title) {
    const { data } = await api.post('/ai/conversations', title ? { title } : {});
    return data.data.conversation;
  },

  async getConversation(id) {
    const { data } = await api.get(`/ai/conversations/${id}`);
    return data.data.conversation;
  },

  async renameConversation(id, title) {
    const { data } = await api.patch(`/ai/conversations/${id}`, { title });
    return data.data.conversation;
  },

  async deleteConversation(id) {
    const { data } = await api.delete(`/ai/conversations/${id}`);
    return data;
  },

  async clearConversations() {
    const { data } = await api.delete('/ai/conversations');
    return data;
  },

  async sendChatMessage(payload, { onMeta, onDelta } = {}) {
    if (typeof fetch !== 'function' || typeof ReadableStream === 'undefined') {
      const { data } = await api.post('/ai/chat', payload);
      return data.data;
    }

    const headers = {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    };
    const csrf = getCsrfToken();
    if (csrf) {
      headers['X-CSRF-Token'] = csrf;
    }

    const response = await fetch(`${API_BASE_URL}/ai/chat?stream=true`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({ ...payload, stream: true }),
    });

    if (!response.ok) {
      let message = 'AI chat request failed';
      try {
        const errJson = await response.json();
        if (errJson?.message) message = errJson.message;
      } catch (_err) {
        // fallback message
      }
      throw new Error(message);
    }

    if (!response.body || !response.body.getReader) {
      const { data } = await api.post('/ai/chat', payload);
      return data.data;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let finalData = null;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const events = buffer.split('\n\n');
      buffer = events.pop() || '';

      for (const evt of events) {
        const lines = evt.split('\n');
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const jsonStr = line.slice(6).trim();
          if (!jsonStr) continue;
          const parsed = JSON.parse(jsonStr);

          if (parsed.type === 'meta' && typeof onMeta === 'function') {
            onMeta(parsed);
          } else if (parsed.type === 'delta' && typeof onDelta === 'function') {
            onDelta(parsed.content || '');
          } else if (parsed.type === 'error') {
            throw new Error(parsed.message || 'AI streaming failed');
          } else if (parsed.type === 'done') {
            finalData = parsed.data;
          }
        }
      }
    }

    if (!finalData) {
      throw new Error('AI stream ended before completing response');
    }

    return finalData;
  },
};
