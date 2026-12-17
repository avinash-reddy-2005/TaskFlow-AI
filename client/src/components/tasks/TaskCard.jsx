import { useState } from 'react';
import {
  Calendar,
  Edit2,
  Trash2,
  ChevronDown,
  ChevronUp,
  Plus,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  formatDate,
  isTaskOverdue,
  getPriorityBadgeClass,
  getStatusBadgeClass,
} from '../../utils/formatters';

export const TaskCard = ({
  task,
  onEdit,
  onDelete,
  onStatusChange,
  onToggleSubtask,
  onAddSubtask,
  onDeleteSubtask,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [newSubTitle, setNewSubTitle] = useState('');
  const [addingSub, setAddingSub] = useState(false);

  const overdue = isTaskOverdue(task);
  const totalSubs = task.subtasks?.length || 0;
  const completedSubs = task.subtasks?.filter((s) => s.completed).length || 0;
  const progressPct = totalSubs > 0 ? Math.round((completedSubs / totalSubs) * 100) : 0;

  const handleAddSub = async (e) => {
    e.preventDefault();
    if (!newSubTitle.trim()) return;
    setAddingSub(true);
    try {
      await onAddSubtask(task._id, newSubTitle.trim());
      setNewSubTitle('');
    } finally {
      setAddingSub(false);
    }
  };

  return (
    <article className="card card-interactive" style={{ padding: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
            <h3
              style={{
                margin: 0,
                fontSize: '1.02rem',
                fontWeight: 600,
                textDecoration: task.status === 'Completed' ? 'line-through' : 'none',
                color: task.status === 'Completed' ? 'var(--color-text-muted)' : 'var(--color-text)',
              }}
            >
              {task.title}
            </h3>

            {task.category && (
              <span
                className="badge"
                style={{
                  backgroundColor: `${task.category.color || '#6366f1'}1a`,
                  color: task.category.color || '#4f46e5',
                }}
              >
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    backgroundColor: task.category.color || '#6366f1',
                  }}
                />
                {task.category.name}
              </span>
            )}
          </div>

          {task.description && (
            <p
              style={{
                margin: '0 0 10px',
                fontSize: '0.88rem',
                color: 'var(--color-text-secondary)',
                whiteSpace: 'pre-line',
              }}
            >
              {task.description}
            </p>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className={getPriorityBadgeClass(task.priority)}>{task.priority} Priority</span>
            <span className={getStatusBadgeClass(task.status)}>{task.status}</span>

            {task.deadline && (
              <span
                className="badge"
                style={{
                  background: overdue ? 'var(--color-danger-soft)' : 'var(--color-surface-muted)',
                  color: overdue ? 'var(--color-danger)' : 'var(--color-text-secondary)',
                }}
              >
                {overdue ? <AlertCircle size={12} /> : <Calendar size={12} />}
                {overdue ? `Overdue (${formatDate(task.deadline)})` : formatDate(task.deadline)}
              </span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <select
            className="select"
            aria-label={`Change status for ${task.title}`}
            value={task.status}
            disabled={totalSubs > 0}
            title={
              totalSubs > 0
                ? 'Status is automatically synchronized with subtasks'
                : 'Change task status'
            }
            onChange={(e) => onStatusChange(task._id, e.target.value)}
            style={{
              width: 'auto',
              padding: '5px 10px',
              fontSize: '0.82rem',
              opacity: totalSubs > 0 ? 0.75 : 1,
              cursor: totalSubs > 0 ? 'not-allowed' : 'pointer',
            }}
          >
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>

          <button
            type="button"
            className="icon-btn"
            onClick={() => onEdit(task)}
            title="Edit task"
            aria-label={`Edit ${task.title}`}
          >
            <Edit2 size={16} />
          </button>

          <button
            type="button"
            className="icon-btn danger"
            onClick={() => onDelete(task)}
            title="Delete task"
            aria-label={`Delete ${task.title}`}
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {/* Subtask progress & toggle */}
      <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--color-border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1 }}>
            <CheckCircle2 size={15} color="var(--color-text-muted)" />
            <span style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', minWidth: 110 }}>
              {totalSubs > 0 ? `${completedSubs}/${totalSubs} subtasks (${progressPct}%)` : 'No subtasks'}
            </span>
            {totalSubs > 0 && (
              <div className="progress-track" style={{ maxWidth: 180 }}>
                <div className="progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
            )}
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setExpanded((prev) => !prev)}
          >
            <span>{expanded ? 'Hide Subtasks' : 'Subtasks'}</span>
            {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
        </div>

        {expanded && (
          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {task.subtasks?.map((sub) => (
              <div
                key={sub._id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '6px 10px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--color-surface-muted)',
                }}
              >
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, fontSize: '0.86rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={sub.completed}
                    onChange={(e) => onToggleSubtask(task._id, sub._id, e.target.checked)}
                  />
                  <span
                    style={{
                      textDecoration: sub.completed ? 'line-through' : 'none',
                      color: sub.completed ? 'var(--color-text-muted)' : 'var(--color-text)',
                    }}
                  >
                    {sub.title}
                  </span>
                </label>
                <button
                  type="button"
                  className="icon-btn danger"
                  style={{ width: 26, height: 26 }}
                  onClick={() => onDeleteSubtask(task._id, sub._id)}
                  aria-label={`Delete subtask ${sub.title}`}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}

            <form onSubmit={handleAddSub} style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <input
                className="input"
                style={{ padding: '6px 10px', fontSize: '0.85rem' }}
                value={newSubTitle}
                onChange={(e) => setNewSubTitle(e.target.value)}
                placeholder="Add quick subtask..."
              />
              <button type="submit" className="btn btn-secondary btn-sm" disabled={addingSub}>
                <Plus size={14} /> Add
              </button>
            </form>
          </div>
        )}
      </div>
    </article>
  );
};
