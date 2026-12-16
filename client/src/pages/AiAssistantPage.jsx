import { useState, useEffect, useCallback } from 'react';
import { Sparkles, ListChecks, Lightbulb, Check, Trash2, Plus } from 'lucide-react';
import { aiService } from '../services/aiService';
import { taskService } from '../services/taskService';
import { categoryService } from '../services/categoryService';
import { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { AiModeBanner } from '../components/ai/AiModeBanner';

export const AiAssistantPage = () => {
  const toast = useToast();
  const [aiStatus, setAiStatus] = useState(null);
  const [categories, setCategories] = useState([]);
  const [tasks, setTasks] = useState([]);

  // Feature A: Description Generator
  const [descTitle, setDescTitle] = useState('');
  const [descCategory, setDescCategory] = useState('');
  const [descContext, setDescContext] = useState('');
  const [descLoading, setDescLoading] = useState(false);
  const [descError, setDescError] = useState('');
  const [descResult, setDescResult] = useState(null);
  const [editableDesc, setEditableDesc] = useState('');
  const [savingDescTask, setSavingDescTask] = useState(false);

  // Feature B: Task Breakdown Generator
  const [breakTitle, setBreakTitle] = useState('');
  const [breakDesc, setBreakDesc] = useState('');
  const [breakLoading, setBreakLoading] = useState(false);
  const [breakError, setBreakError] = useState('');
  const [breakSubtasks, setBreakSubtasks] = useState([]);
  const [targetTaskId, setTargetTaskId] = useState('');
  const [applyingSubtasks, setApplyingSubtasks] = useState(false);

  // Feature C: Productivity Suggestions
  const [focusArea, setFocusArea] = useState('');
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestError, setSuggestError] = useState('');
  const [suggestions, setSuggestions] = useState(null);

  const loadContextData = useCallback(async () => {
    try {
      const [statusData, catList, taskData] = await Promise.all([
        aiService.getStatus(),
        categoryService.getCategories(),
        taskService.getTasks({ limit: 50 }),
      ]);
      setAiStatus(statusData);
      setCategories(catList);
      setTasks(taskData.tasks || []);
    } catch (_err) {
      // ignore non-blocking context load
    }
  }, []);

  useEffect(() => {
    loadContextData();
  }, [loadContextData]);

  const handleGenerateDescription = async (e) => {
    e.preventDefault();
    if (!descTitle.trim() || descTitle.trim().length < 2) {
      setDescError('Please enter a task title (at least 2 characters).');
      return;
    }
    setDescError('');
    setDescLoading(true);
    try {
      const data = await aiService.generateDescription({
        title: descTitle.trim(),
        category: descCategory,
        context: descContext.trim(),
      });
      setDescResult(data);
      setEditableDesc(
        `${data.description}\n\nObjective: ${data.objective}\nExpected Outcome: ${data.expectedOutcome}`
      );
    } catch (err) {
      setDescError(getApiErrorMessage(err, 'Failed to generate description.'));
    } finally {
      setDescLoading(false);
    }
  };

  const handleCreateTaskFromDescription = async () => {
    if (!descTitle.trim()) return;
    setSavingDescTask(true);
    try {
      const catObj = categories.find((c) => c.name === descCategory);
      await taskService.createTask({
        title: descTitle.trim(),
        description: editableDesc.trim(),
        category: catObj?._id || null,
      });
      toast.success('New task created with AI description!');
      setDescResult(null);
      setEditableDesc('');
      setDescTitle('');
      setDescContext('');
      await loadContextData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create task.'));
    } finally {
      setSavingDescTask(false);
    }
  };

  const handleBreakdownTask = async (e) => {
    e.preventDefault();
    if (!breakTitle.trim() || breakTitle.trim().length < 2) {
      setBreakError('Please enter a task title to break down.');
      return;
    }
    setBreakError('');
    setBreakLoading(true);
    try {
      const data = await aiService.breakdownTask({
        title: breakTitle.trim(),
        description: breakDesc.trim(),
      });
      setBreakSubtasks(
        data.subtasks.map((s) => ({
          ...s,
          selected: true,
        }))
      );
    } catch (err) {
      setBreakError(getApiErrorMessage(err, 'Failed to generate task breakdown.'));
    } finally {
      setBreakLoading(false);
    }
  };

  const handleApplyBreakdown = async () => {
    const chosen = breakSubtasks
      .filter((s) => s.selected && s.title.trim())
      .map((s) => ({ title: s.title.trim(), completed: false }));

    if (chosen.length === 0) {
      toast.error('Select at least one subtask to apply.');
      return;
    }

    setApplyingSubtasks(true);
    try {
      if (targetTaskId) {
        const existing = tasks.find((t) => t._id === targetTaskId);
        const merged = [...(existing?.subtasks || []), ...chosen].slice(0, 50);
        await taskService.updateTask(targetTaskId, { subtasks: merged });
        toast.success(`Added ${chosen.length} subtasks to "${existing?.title || 'task'}".`);
      } else {
        await taskService.createTask({
          title: breakTitle.trim(),
          description: breakDesc.trim(),
          subtasks: chosen,
        });
        toast.success(`Created "${breakTitle.trim()}" with ${chosen.length} subtasks.`);
      }
      setBreakSubtasks([]);
      await loadContextData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to apply subtasks.'));
    } finally {
      setApplyingSubtasks(false);
    }
  };

  const handleGetSuggestions = async (e) => {
    e.preventDefault();
    setSuggestError('');
    setSuggestLoading(true);
    try {
      const data = await aiService.getProductivitySuggestions({ focus: focusArea.trim() });
      setSuggestions(data);
    } catch (err) {
      setSuggestError(getApiErrorMessage(err, 'Failed to generate productivity suggestions.'));
    } finally {
      setSuggestLoading(false);
    }
  };

  return (
    <>
      <AiModeBanner status={aiStatus} />

      {/* Feature A & B Grid */}
      <div className="charts-grid">
        {/* Feature A: Task Description Generator */}
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sparkles size={18} color="var(--color-primary)" />
                Task Description Generator
              </h2>
              <p className="card-subtitle">Generate an editable objective, outcome, and description.</p>
            </div>
          </div>

          {descError && <div className="alert-error">{descError}</div>}

          <form onSubmit={handleGenerateDescription} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="ai-desc-title">
                Task Title *
              </label>
              <input
                id="ai-desc-title"
                className="input"
                value={descTitle}
                onChange={(e) => setDescTitle(e.target.value)}
                placeholder="e.g., Redesign onboarding checklist"
                required
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="ai-desc-cat">
                  Category (Optional)
                </label>
                <select
                  id="ai-desc-cat"
                  className="select"
                  value={descCategory}
                  onChange={(e) => setDescCategory(e.target.value)}
                >
                  <option value="">General</option>
                  {categories.map((cat) => (
                    <option key={cat._id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="ai-desc-ctx">
                  Context (Optional)
                </label>
                <input
                  id="ai-desc-ctx"
                  className="input"
                  value={descContext}
                  onChange={(e) => setDescContext(e.target.value)}
                  placeholder="e.g., Mobile-first, due Friday"
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={descLoading}>
              <Sparkles size={16} />
              <span>{descLoading ? 'Generating description...' : 'Generate Description'}</span>
            </button>
          </form>

          {descResult && (
            <div
              style={{
                borderTop: '1px solid var(--color-border)',
                paddingTop: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <label className="form-label" htmlFor="ai-desc-editable">
                Editable Output (Review before saving)
              </label>
              <textarea
                id="ai-desc-editable"
                className="textarea"
                rows={5}
                value={editableDesc}
                onChange={(e) => setEditableDesc(e.target.value)}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setDescResult(null)}
                >
                  <Trash2 size={14} /> Discard
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleCreateTaskFromDescription}
                  disabled={savingDescTask}
                >
                  <Plus size={14} /> {savingDescTask ? 'Creating...' : 'Create Task'}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Feature B: Task Breakdown Generator */}
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ListChecks size={18} color="var(--color-primary)" />
                Task Breakdown Generator
              </h2>
              <p className="card-subtitle">Split large goals into sequential, editable subtasks.</p>
            </div>
          </div>

          {breakError && <div className="alert-error">{breakError}</div>}

          <form onSubmit={handleBreakdownTask} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="ai-break-title">
                Main Task Title *
              </label>
              <input
                id="ai-break-title"
                className="input"
                value={breakTitle}
                onChange={(e) => setBreakTitle(e.target.value)}
                placeholder="e.g., Build a personal portfolio website"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="ai-break-desc">
                Task Description (Optional)
              </label>
              <textarea
                id="ai-break-desc"
                className="textarea"
                rows={2}
                value={breakDesc}
                onChange={(e) => setBreakDesc(e.target.value)}
                placeholder="Describe deliverables or tech stack..."
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={breakLoading}>
              <ListChecks size={16} />
              <span>{breakLoading ? 'Breaking down task...' : 'Generate Subtasks'}</span>
            </button>
          </form>

          {breakSubtasks.length > 0 && (
            <div
              style={{
                borderTop: '1px solid var(--color-border)',
                paddingTop: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div className="form-label">Select & Edit Subtasks</div>
              {breakSubtasks.map((sub, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    padding: 8,
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--color-surface-muted)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input
                      type="checkbox"
                      checked={sub.selected}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setBreakSubtasks((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, selected: checked } : item))
                        );
                      }}
                    />
                    <input
                      className="input"
                      style={{ padding: '5px 8px', fontSize: '0.86rem' }}
                      value={sub.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setBreakSubtasks((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, title: val } : item))
                        );
                      }}
                    />
                  </div>
                  {sub.action && (
                    <span style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', paddingLeft: 24 }}>
                      {sub.action}
                    </span>
                  )}
                </div>
              ))}

              <div className="form-group">
                <label className="form-label" htmlFor="apply-target-task">
                  Apply Destination
                </label>
                <select
                  id="apply-target-task"
                  className="select"
                  value={targetTaskId}
                  onChange={(e) => setTargetTaskId(e.target.value)}
                >
                  <option value="">Create a new task with these subtasks</option>
                  {tasks.map((t) => (
                    <option key={t._id} value={t._id}>
                      Append to: {t.title}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setBreakSubtasks([])}
                >
                  Discard
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleApplyBreakdown}
                  disabled={applyingSubtasks}
                >
                  <Check size={14} /> {applyingSubtasks ? 'Applying...' : 'Apply Subtasks'}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Feature C: Productivity Suggestions */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Lightbulb size={18} color="var(--color-warning)" />
              Personalized Productivity Suggestions
            </h2>
            <p className="card-subtitle">
              Analyzes your actual pending, overdue, and upcoming tasks in MongoDB.
            </p>
          </div>
        </div>

        {suggestError && <div className="alert-error">{suggestError}</div>}

        <form
          onSubmit={handleGetSuggestions}
          style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: suggestions ? 16 : 0 }}
        >
          <input
            className="input"
            style={{ flex: 1, minWidth: 220 }}
            value={focusArea}
            onChange={(e) => setFocusArea(e.target.value)}
            placeholder="Optional focus area (e.g., clearing overdue work, sprint planning)..."
          />
          <button type="submit" className="btn btn-primary" disabled={suggestLoading}>
            <Lightbulb size={16} />
            <span>{suggestLoading ? 'Analyzing Tasks...' : 'Get AI Suggestions'}</span>
          </button>
        </form>

        {suggestions && (
          <div className="charts-grid" style={{ marginTop: 12 }}>
            <div style={{ padding: 14, borderRadius: 'var(--radius-md)', background: 'var(--color-surface-muted)' }}>
              <h4 style={{ margin: '0 0 8px', fontSize: '0.9rem' }}>Suggested Priorities</h4>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.86rem' }}>
                {suggestions.suggestedPriorities.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div style={{ padding: 14, borderRadius: 'var(--radius-md)', background: 'var(--color-surface-muted)' }}>
              <h4 style={{ margin: '0 0 8px', fontSize: '0.9rem' }}>Overdue Recommendations</h4>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.86rem' }}>
                {suggestions.overdueRecommendations.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div style={{ padding: 14, borderRadius: 'var(--radius-md)', background: 'var(--color-surface-muted)' }}>
              <h4 style={{ margin: '0 0 8px', fontSize: '0.9rem' }}>Upcoming Deadline Reminders</h4>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.86rem' }}>
                {suggestions.upcomingReminders.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div style={{ padding: 14, borderRadius: 'var(--radius-md)', background: 'var(--color-surface-muted)' }}>
              <h4 style={{ margin: '0 0 8px', fontSize: '0.9rem' }}>Recommended Next Actions & Tips</h4>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.86rem' }}>
                {[...suggestions.nextActions, ...suggestions.productivityTips].map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>
    </>
  );
};
