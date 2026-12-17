import { useState, useEffect, useCallback } from "react";
import {
  Sparkles,
  ListChecks,
  Lightbulb,
  Check,
  Trash2,
  Plus,
  Clock,
  AlertCircle,
  Target,
  MessageSquare,
} from "lucide-react";
import { aiService } from "../services/aiService";
import { taskService } from "../services/taskService";
import { categoryService } from "../services/categoryService";
import { getApiErrorMessage } from "../services/api";
import { useToast } from "../context/ToastContext";
import { SoftSelect } from "../components/common/SoftSelect";
import { AiChatModal } from "../components/ai/AiChatModal";

export const AiAssistantPage = () => {
  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [tasks, setTasks] = useState([]);

  // Feature A: Description Generator
  const [descTitle, setDescTitle] = useState("");
  const [descCategory, setDescCategory] = useState("");
  const [descContext, setDescContext] = useState("");
  const [descLoading, setDescLoading] = useState(false);
  const [descError, setDescError] = useState("");
  const [descResult, setDescResult] = useState(null);
  const [editableDesc, setEditableDesc] = useState("");
  const [savingDescTask, setSavingDescTask] = useState(false);

  // Feature B: Task Breakdown Generator
  const [breakTitle, setBreakTitle] = useState("");
  const [breakDesc, setBreakDesc] = useState("");
  const [breakCategory, setBreakCategory] = useState("");
  const [breakLoading, setBreakLoading] = useState(false);
  const [breakError, setBreakError] = useState("");
  const [breakSubtasks, setBreakSubtasks] = useState([]);
  const [targetTaskId, setTargetTaskId] = useState("");
  const [applyingSubtasks, setApplyingSubtasks] = useState(false);

  // Feature C: Productivity Suggestions + Chat Modal
  const [focusArea, setFocusArea] = useState("");
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestError, setSuggestError] = useState("");
  const [suggestions, setSuggestions] = useState(null);
  const [addingActionIdx, setAddingActionIdx] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);

  const loadContextData = useCallback(async () => {
    try {
      const [catList, taskData] = await Promise.all([
        categoryService.getCategories(),
        taskService.getTasks({ limit: 50 }),
      ]);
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
      setDescError("Please enter a task title (at least 2 characters).");
      return;
    }
    setDescError("");
    setDescLoading(true);
    try {
      const data = await aiService.generateDescription({
        title: descTitle.trim(),
        category: descCategory,
        context: descContext.trim(),
      });
      setDescResult(data);
      setEditableDesc(
        `${data.description}\n\nGoal: ${data.objective}\nExpected Result: ${data.expectedOutcome}`,
      );
    } catch (err) {
      setDescError(getApiErrorMessage(err, "Failed to write description."));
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
      toast.success("New task added to your list!");
      setDescResult(null);
      setEditableDesc("");
      setDescTitle("");
      setDescContext("");
      await loadContextData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to create task."));
    } finally {
      setSavingDescTask(false);
    }
  };

  const handleBreakdownTask = async (e) => {
    e.preventDefault();
    if (!breakTitle.trim() || breakTitle.trim().length < 2) {
      setBreakError("Please enter a goal or task title to break down.");
      return;
    }
    setBreakError("");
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
        })),
      );
    } catch (err) {
      setBreakError(getApiErrorMessage(err, "Failed to break down task."));
    } finally {
      setBreakLoading(false);
    }
  };

      const handleApplyBreakdown = async () => {
    const selectedItems = breakSubtasks.filter((s) => s.selected && s.title.trim());

    if (selectedItems.length === 0) {
      toast.error('Select at least one step to save.');
      return;
    }

    const chosen = selectedItems.map((s) => ({
      title: s.title.trim(),
      completed: false,
    }));

    setApplyingSubtasks(true);
    try {
      const catObj = categories.find((c) => c.name === breakCategory);

      if (targetTaskId) {
        const existing = tasks.find((t) => t._id === targetTaskId);
        const merged = [...(existing?.subtasks || []), ...chosen].slice(0, 50);
        await taskService.updateTask(targetTaskId, {
          subtasks: merged,
          ...(catObj ? { category: catObj._id } : {}),
        });
        toast.success(`Added ${chosen.length} steps to "${existing?.title || 'task'}".`);
      } else {
        const shortSummary = `Action plan with ${selectedItems.length} steps: ${selectedItems
          .map((s) => s.title.trim())
          .join(', ')}.`;

        await taskService.createTask({
          title: breakTitle.trim(),
          description: breakDesc.trim() || shortSummary,
          category: catObj?._id || null,
          subtasks: chosen,
        });
        toast.success(`Created "${breakTitle.trim()}" with ${chosen.length} steps.`);
      }

      setBreakSubtasks([]);
      setBreakTitle('');
      setBreakDesc('');
      setBreakCategory('');
      window.dispatchEvent(new Event('categories:updated'));
      window.dispatchEvent(new Event('tasks:updated'));
      await loadContextData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save steps.'));
    } finally {
      setApplyingSubtasks(false);
    }
  };



  const handleGetSuggestions = async (e) => {
    e.preventDefault();
    setSuggestError("");
    setSuggestLoading(true);
    try {
      const data = await aiService.getProductivitySuggestions({
        focus: focusArea.trim(),
      });
      setSuggestions(data);
    } catch (err) {
      setSuggestError(
        getApiErrorMessage(err, "Unable to load your daily plan right now."),
      );
    } finally {
      setSuggestLoading(false);
    }
  };

  const handleQuickAddAction = async (actionTitle, idx) => {
    setAddingActionIdx(idx);
    try {
      await taskService.createTask({ title: actionTitle });
      toast.success("Added to My Tasks!");
      await loadContextData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not add task."));
    } finally {
      setAddingActionIdx(null);
    }
  };
  return (
    <>
      <div className="charts-grid">
        {/* Feature A: Smart Task Writer */}
        <section
          className="card"
          style={{ display: "flex", flexDirection: "column", gap: 14 }}
        >
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h2
                className="card-title"
                style={{ display: "flex", alignItems: "center", gap: 8 }}
              >
                <Sparkles size={18} color="var(--color-primary)" />
                Smart Task Writer
              </h2>
              <p className="card-subtitle">
                Turn a short title into a clear goal and action plan.
              </p>
            </div>
          </div>

          {descError && <div className="alert-error">{descError}</div>}

          <form
            onSubmit={handleGenerateDescription}
            style={{ display: "flex", flexDirection: "column", gap: 12 }}
          >
            <div className="form-group">
              <label className="form-label" htmlFor="ai-desc-title">
                What do you need to get done? *
              </label>
              <input
                id="ai-desc-title"
                className="input"
                value={descTitle}
                onChange={(e) => setDescTitle(e.target.value)}
                placeholder="e.g., Plan weekend family trip"
                required
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Category (Optional)</label>
                <SoftSelect
                  value={descCategory}
                  onChange={setDescCategory}
                  ariaLabel="Select category"
                  placeholder="General"
                  options={[
                    { value: "", label: "General" },
                    ...categories.map((cat) => ({
                      value: cat.name,
                      label: cat.name,
                      color: cat.color || "#2D4A53",
                    })),
                  ]}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="ai-desc-ctx">
                  Extra Details (Optional)
                </label>
                <input
                  id="ai-desc-ctx"
                  className="input"
                  value={descContext}
                  onChange={(e) => setDescContext(e.target.value)}
                  placeholder="e.g., Budget-friendly, by Friday"
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={descLoading}
            >
              <Sparkles size={16} />
              <span>
                {descLoading ? "Writing details..." : "Write Task Details"}
              </span>
            </button>
          </form>

          {descResult && (
            <div
              style={{
                borderTop: "1px solid var(--color-border)",
                paddingTop: 14,
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              <label className="form-label" htmlFor="ai-desc-editable">
                Review &amp; Edit Before Saving
              </label>
              <textarea
                id="ai-desc-editable"
                className="textarea"
                rows={5}
                value={editableDesc}
                onChange={(e) => setEditableDesc(e.target.value)}
              />
              <div
                style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}
              >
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
                  <Plus size={14} />{" "}
                  {savingDescTask ? "Saving..." : "Save to My Tasks"}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Feature B: Step-by-Step Planner */}
        <section
          className="card"
          style={{ display: "flex", flexDirection: "column", gap: 14 }}
        >
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h2
                className="card-title"
                style={{ display: "flex", alignItems: "center", gap: 8 }}
              >
                <ListChecks size={18} color="var(--color-primary)" />
                Step-by-Step Planner
              </h2>
              <p className="card-subtitle">
                Break a big goal down into simple, manageable steps.
              </p>
            </div>
          </div>

          {breakError && <div className="alert-error">{breakError}</div>}

          <form
            onSubmit={handleBreakdownTask}
            style={{ display: "flex", flexDirection: "column", gap: 12 }}
          >
            <div className="form-group">
              <label className="form-label" htmlFor="ai-break-title">
                Your Goal or Big Task *
              </label>
              <input
                id="ai-break-title"
                className="input"
                value={breakTitle}
                onChange={(e) => setBreakTitle(e.target.value)}
                placeholder="e.g., Prepare for job interview"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="ai-break-desc">
                Notes or Specifics (Optional)
              </label>
              <textarea
                id="ai-break-desc"
                className="textarea"
                rows={2}
                value={breakDesc}
                onChange={(e) => setBreakDesc(e.target.value)}
                placeholder="Add any helpful details or deadlines..."
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={breakLoading}
            >
              <ListChecks size={16} />
              <span>
                {breakLoading ? "Creating steps..." : "Break Into Steps"}
              </span>
            </button>
          </form>

          {breakSubtasks.length > 0 && (
            <div
              style={{
                borderTop: "1px solid var(--color-border)",
                paddingTop: 14,
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              <div className="form-label">Select &amp; Customize Steps</div>
              {breakSubtasks.map((sub, idx) => (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 4,
                    padding: 10,
                    borderRadius: "var(--radius-md)",
                    background: "var(--color-surface)",
                    boxShadow: "var(--shadow-inset-sm)",
                  }}
                >
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <input
                      type="checkbox"
                      checked={sub.selected}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setBreakSubtasks((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, selected: checked } : item,
                          ),
                        );
                      }}
                    />
                    <input
                      className="input"
                      style={{ padding: "6px 10px", fontSize: "0.86rem" }}
                      value={sub.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setBreakSubtasks((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, title: val } : item,
                          ),
                        );
                      }}
                    />
                  </div>
                  {sub.action && (
                    <span
                      style={{
                        fontSize: "0.78rem",
                        color: "var(--color-text-muted)",
                        paddingLeft: 24,
                      }}
                    >
                      {sub.action}
                    </span>
                  )}
                </div>
              ))}

              <div className="form-group">
                <label className="form-label">
                  Where should these steps go?
                </label>
                <SoftSelect
                  value={targetTaskId}
                  onChange={setTargetTaskId}
                  ariaLabel="Select destination task"
                  placeholder="Create a new task with these steps"
                  options={[
                    { value: "", label: "Create a new task with these steps" },
                    ...tasks.map((t) => ({
                      value: t._id,
                      label: `Add to existing: ${t.title}`,
                    })),
                  ]}
                />
              </div>

              <div
                style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}
              >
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
                  <Check size={14} />{" "}
                  {applyingSubtasks ? "Saving..." : "Save Steps"}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Feature C: Daily Focus & Action Plan + Chat with AI Button */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2
              className="card-title"
              style={{ display: "flex", alignItems: "center", gap: 8 }}
            >
              <Lightbulb size={18} color="var(--color-warning)" />
              Daily Focus &amp; Action Plan
            </h2>
            <p className="card-subtitle">
              Get personalized advice on what to tackle next based on your
              current tasks and deadlines.
            </p>
          </div>
        </div>

        {suggestError && <div className="alert-error">{suggestError}</div>}

        <form
          onSubmit={handleGetSuggestions}
          style={{
            display: "flex",
            gap: 10,
            flexWrap: "wrap",
            marginBottom: suggestions ? 20 : 0,
          }}
        >
          <input
            className="input"
            style={{ flex: 1, minWidth: 220 }}
            value={focusArea}
            onChange={(e) => setFocusArea(e.target.value)}
            placeholder="What do you want to focus on today? (e.g., finishing urgent tasks)..."
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={suggestLoading}
          >
            <Lightbulb size={16} />
            <span>
              {suggestLoading ? "Reviewing your tasks..." : "Plan My Day"}
            </span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setChatOpen(true)}
          >
            <MessageSquare size={16} />
            <span>Chat with AI</span>
          </button>
        </form>

        {suggestions && (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                gap: 16,
              }}
            >
              <div
                style={{
                  padding: 16,
                  borderRadius: "var(--radius-md)",
                  background: "var(--color-surface)",
                  boxShadow: "var(--shadow-inset-sm)",
                }}
              >
                <h4
                  style={{
                    margin: "0 0 10px",
                    fontSize: "0.92rem",
                    display: "flex",
                    alignItems: "center",
                    gap: 7,
                    color: "var(--color-primary)",
                  }}
                >
                  <Target size={16} /> Top Priorities
                </h4>
                {suggestions.suggestedPriorities?.length > 0 ? (
                  <ul
                    style={{
                      margin: 0,
                      paddingLeft: 18,
                      fontSize: "0.86rem",
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                    }}
                  >
                    {suggestions.suggestedPriorities.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p
                    style={{
                      margin: 0,
                      fontSize: "0.84rem",
                      color: "var(--color-text-muted)",
                    }}
                  >
                    No urgent priorities right now.
                  </p>
                )}
              </div>

              <div
                style={{
                  padding: 16,
                  borderRadius: "var(--radius-md)",
                  background: "var(--color-surface)",
                  boxShadow: "var(--shadow-inset-sm)",
                }}
              >
                <h4
                  style={{
                    margin: "0 0 10px",
                    fontSize: "0.92rem",
                    display: "flex",
                    alignItems: "center",
                    gap: 7,
                    color: "var(--color-danger)",
                  }}
                >
                  <AlertCircle size={16} /> Needs Attention
                </h4>
                {suggestions.overdueRecommendations?.length > 0 ? (
                  <ul
                    style={{
                      margin: 0,
                      paddingLeft: 18,
                      fontSize: "0.86rem",
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                    }}
                  >
                    {suggestions.overdueRecommendations.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p
                    style={{
                      margin: 0,
                      fontSize: "0.84rem",
                      color: "var(--color-text-muted)",
                    }}
                  >
                    All caught up — no overdue tasks right now.
                  </p>
                )}
              </div>

              <div
                style={{
                  padding: 16,
                  borderRadius: "var(--radius-md)",
                  background: "var(--color-surface)",
                  boxShadow: "var(--shadow-inset-sm)",
                }}
              >
                <h4
                  style={{
                    margin: "0 0 10px",
                    fontSize: "0.92rem",
                    display: "flex",
                    alignItems: "center",
                    gap: 7,
                    color: "var(--color-warning)",
                  }}
                >
                  <Clock size={16} /> Coming Up Soon
                </h4>
                {suggestions.upcomingReminders?.length > 0 ? (
                  <ul
                    style={{
                      margin: 0,
                      paddingLeft: 18,
                      fontSize: "0.86rem",
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                    }}
                  >
                    {suggestions.upcomingReminders.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p
                    style={{
                      margin: 0,
                      fontSize: "0.84rem",
                      color: "var(--color-text-muted)",
                    }}
                  >
                    No immediate deadlines coming up.
                  </p>
                )}
              </div>
            </div>

            {suggestions.nextActions?.length > 0 && (
              <div
                style={{
                  padding: 16,
                  borderRadius: "var(--radius-md)",
                  background: "var(--color-surface)",
                  border: "1px solid var(--color-border)",
                  boxShadow: "var(--shadow-xs)",
                }}
              >
                <h4 style={{ margin: "0 0 12px", fontSize: "0.95rem" }}>
                  Quick Actions You Can Take Now
                </h4>
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 10 }}
                >
                  {suggestions.nextActions.map((action, i) => (
                    <div
                      key={i}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 12,
                        padding: "10px 14px",
                        borderRadius: "var(--radius-md)",
                        background: "var(--color-surface)",
                        boxShadow: "var(--shadow-inset-sm)",
                        flexWrap: "wrap",
                      }}
                    >
                      <span style={{ fontSize: "0.88rem", fontWeight: 500 }}>
                        {action}
                      </span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={addingActionIdx === i}
                        onClick={() => handleQuickAddAction(action, i)}
                      >
                        <Plus size={14} />
                        <span>
                          {addingActionIdx === i ? "Adding..." : "Add to Tasks"}
                        </span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {chatOpen && (
        <AiChatModal
          initialPrompt={focusArea}
          categories={categories}
          onClose={() => setChatOpen(false)}
          onTasksChanged={loadContextData}
        />
      )}
    </>
  );
};
