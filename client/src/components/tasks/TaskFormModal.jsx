import { useState, useEffect } from 'react';
import { Sparkles, Plus, Trash2, Check, Loader2 } from 'lucide-react';
import { Modal } from '../common/Modal';
import { aiService } from '../../services/aiService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { toDateInputValue, deriveStatusFromSubtasks } from '../../utils/formatters';
import { SearchableCategorySelect } from '../categories/SearchableCategorySelect';

export const TaskFormModal = ({
  isOpen,
  onClose,
  onSubmit,
  initialTask = null,
  categories = [],
  submitting = false,
}) => {
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [status, setStatus] = useState('Pending');
  const [deadline, setDeadline] = useState('');
  const [subtasks, setSubtasks] = useState([]);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [error, setError] = useState('');

  // AI helper state
  const [aiDescLoading, setAiDescLoading] = useState(false);
  const [aiSubtaskLoading, setAiSubtaskLoading] = useState(false);
  const [aiDraftDescription, setAiDraftDescription] = useState(null);
  const [aiDraftSubtasks, setAiDraftSubtasks] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialTask) {
      setTitle(initialTask.title || '');
      setDescription(initialTask.description || '');
      setCategory(initialTask.category?._id || initialTask.category || '');
      setPriority(initialTask.priority || 'Medium');
      setStatus(initialTask.status || 'Pending');
      setDeadline(toDateInputValue(initialTask.deadline));
      setSubtasks(
        Array.isArray(initialTask.subtasks)
          ? initialTask.subtasks.map((s) => ({
              _id: s._id,
              title: s.title,
              completed: Boolean(s.completed),
            }))
          : []
      );
    } else {
      setTitle('');
      setDescription('');
      setCategory('');
      setPriority('Medium');
      setStatus('Pending');
      setDeadline('');
      setSubtasks([]);
    }
    setNewSubtaskTitle('');
    setError('');
    setAiDraftDescription(null);
    setAiDraftSubtasks(null);
  }, [isOpen, initialTask]);

  const syncSubtasksState = (updater) => {
    setSubtasks((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      if (next.length > 0) {
        setStatus(deriveStatusFromSubtasks(next));
      }
      return next;
    });
  };

  const handleAddSubtask = () => {
    const trimmed = newSubtaskTitle.trim();
    if (!trimmed) return;
    syncSubtasksState((prev) => [...prev, { title: trimmed, completed: false }]);
    setNewSubtaskTitle('');
  };

  const handleGenerateDescription = async () => {
    if (!title.trim() || title.trim().length < 2) {
      setError('Enter a task title (at least 2 characters) before generating a description.');
      return;
    }
    setError('');
    setAiDescLoading(true);
    try {
      const catName = categories.find((c) => c._id === category)?.name || '';
      const result = await aiService.generateDescription({
        title: title.trim(),
        context: description.trim(),
        category: catName,
      });
      setAiDraftDescription(result);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to generate AI description.'));
    } finally {
      setAiDescLoading(false);
    }
  };

  const handleApplyAiDescription = () => {
    if (!aiDraftDescription) return;
    const formatted = [
      aiDraftDescription.description,
      `Objective: ${aiDraftDescription.objective}`,
      `Expected Outcome: ${aiDraftDescription.expectedOutcome}`,
    ].join('\n\n');
    setDescription(formatted);
    setAiDraftDescription(null);
    toast.success('AI description applied — feel free to edit before saving.');
  };

  const handleGenerateSubtasks = async () => {
    if (!title.trim() || title.trim().length < 2) {
      setError('Enter a task title (at least 2 characters) before breaking it down.');
      return;
    }
    setError('');
    setAiSubtaskLoading(true);
    try {
      const result = await aiService.breakdownTask({
        title: title.trim(),
        description: description.trim(),
      });
      setAiDraftSubtasks({
        meta: result.meta,
        items: result.subtasks.map((s) => ({
          ...s,
          selected: true,
        })),
      });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to generate AI subtasks.'));
    } finally {
      setAiSubtaskLoading(false);
    }
  };

  const handleApplyAiSubtasks = () => {
    if (!aiDraftSubtasks) return;
    const selected = aiDraftSubtasks.items
      .filter((item) => item.selected && item.title.trim())
      .map((item) => ({ title: item.title.trim(), completed: false }));
    if (selected.length === 0) {
      toast.error('Select at least one generated subtask to add.');
      return;
    }
    syncSubtasksState((prev) => [...prev, ...selected].slice(0, 50));
    setAiDraftSubtasks(null);
    toast.success(`Added ${selected.length} AI subtask(s).`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Task title is required.');
      return;
    }
    setError('');

    await onSubmit({
      title: title.trim(),
      description: description.trim(),
      category: category || null,
      priority,
      status,
      deadline: deadline || null,
      subtasks,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialTask ? 'Edit Task' : 'Create New Task'}
      maxWidth={660}
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {error && <div className="alert-error">{error}</div>}

        <div className="form-group">
          <label className="form-label" htmlFor="task-title">
            Task Title *
          </label>
          <input
            id="task-title"
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Build user authentication API"
            maxLength={160}
            required
          />
        </div>

        <div className="form-group">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <label className="form-label" htmlFor="task-description">
              Description
            </label>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleGenerateDescription}
              disabled={aiDescLoading}
            >
              {aiDescLoading ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
              <span>{aiDescLoading ? 'Generating...' : 'AI Generate Description'}</span>
            </button>
          </div>
          <textarea
            id="task-description"
            className="textarea"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add context, acceptance criteria, or notes..."
            maxLength={3000}
          />
        </div>

        {aiDraftDescription && (
          <div
            className="card"
            style={{
              background: 'var(--color-primary-soft)',
              borderColor: '#c7d2fe',
              padding: 14,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong style={{ fontSize: '0.86rem', color: 'var(--color-primary-text)' }}>
                AI Suggested Description ({aiDraftDescription.meta?.isMock ? 'Mock AI' : 'Groq AI'})
              </strong>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setAiDraftDescription(null)}
                >
                  Discard
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleApplyAiDescription}
                >
                  <Check size={14} /> Apply
                </button>
              </div>
            </div>
            <p style={{ margin: '0 0 6px', fontSize: '0.85rem' }}>{aiDraftDescription.description}</p>
            <p style={{ margin: '0 0 4px', fontSize: '0.82rem', color: 'var(--color-text-secondary)' }}>
              <strong>Objective:</strong> {aiDraftDescription.objective}
            </p>
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--color-text-secondary)' }}>
              <strong>Outcome:</strong> {aiDraftDescription.expectedOutcome}
            </p>
          </div>
        )}

        <div className="form-row">
          <div className="form-group">
            <label className="form-label" htmlFor="task-category">
              Category
            </label>
            <SearchableCategorySelect
              id="task-category"
              value={category}
              onChange={setCategory}
              categories={categories}
              placeholder="Uncategorized"
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="task-deadline">
              Deadline
            </label>
            <input
              id="task-deadline"
              type="date"
              className="input"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label" htmlFor="task-priority">
              Priority
            </label>
            <select
              id="task-priority"
              className="select"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="task-status">
              Status {subtasks.length > 0 && <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: 400 }}>(Auto-synced from subtasks)</span>}
            </label>
            <select
              id="task-status"
              className="select"
              value={subtasks.length > 0 ? deriveStatusFromSubtasks(subtasks, status) : status}
              disabled={subtasks.length > 0}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
        </div>

        {/* Subtasks Section */}
        <div className="form-group">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <label className="form-label">Subtasks ({subtasks.length})</label>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleGenerateSubtasks}
              disabled={aiSubtaskLoading}
            >
              {aiSubtaskLoading ? <Loader2 size={14} /> : <Sparkles size={14} />}
              <span>{aiSubtaskLoading ? 'Breaking down...' : 'AI Breakdown Subtasks'}</span>
            </button>
          </div>

          {aiDraftSubtasks && (
            <div
              className="card"
              style={{
                background: 'var(--color-primary-soft)',
                borderColor: '#c7d2fe',
                padding: 14,
                marginBottom: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <strong style={{ fontSize: '0.86rem', color: 'var(--color-primary-text)' }}>
                  Review AI Subtasks ({aiDraftSubtasks.meta?.isMock ? 'Mock AI' : 'Groq AI'})
                </strong>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setAiDraftSubtasks(null)}
                  >
                    Discard
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={handleApplyAiSubtasks}
                  >
                    Add Selected
                  </button>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {aiDraftSubtasks.items.map((item, idx) => (
                  <label
                    key={idx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: '0.85rem',
                      background: '#ffffff',
                      padding: '6px 10px',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={item.selected}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setAiDraftSubtasks((prev) => ({
                          ...prev,
                          items: prev.items.map((it, i) =>
                            i === idx ? { ...it, selected: checked } : it
                          ),
                        }));
                      }}
                    />
                    <input
                      className="input"
                      style={{ padding: '4px 8px', fontSize: '0.84rem' }}
                      value={item.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAiDraftSubtasks((prev) => ({
                          ...prev,
                          items: prev.items.map((it, i) =>
                            i === idx ? { ...it, title: val } : it
                          ),
                        }));
                      }}
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="input"
              value={newSubtaskTitle}
              onChange={(e) => setNewSubtaskTitle(e.target.value)}
              placeholder="Add a subtask step..."
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSubtask();
                }
              }}
            />
            <button type="button" className="btn btn-secondary" onClick={handleAddSubtask}>
              <Plus size={16} /> Add
            </button>
          </div>

          {subtasks.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
              {subtasks.map((sub, idx) => (
                <div
                  key={sub._id || idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '6px 10px',
                    background: 'var(--color-surface-muted)',
                    borderRadius: 'var(--radius-sm)',
                  }}
                >
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, fontSize: '0.88rem' }}>
                    <input
                      type="checkbox"
                      checked={sub.completed}
                      onChange={(e) =>
                        syncSubtasksState((prev) =>
                          prev.map((s, i) => (i === idx ? { ...s, completed: e.target.checked } : s))
                        )
                      }
                    />
                    <span style={{ textDecoration: sub.completed ? 'line-through' : 'none' }}>
                      {sub.title}
                    </span>
                  </label>
                  <button
                    type="button"
                    className="icon-btn danger"
                    style={{ width: 28, height: 28 }}
                    onClick={() => syncSubtasksState((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Remove subtask"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Saving...' : initialTask ? 'Save Changes' : 'Create Task'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
