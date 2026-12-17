import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  ListTodo,
  Plus,
  Sparkles,
  Calendar,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { taskService } from '../services/taskService';
import { categoryService } from '../services/categoryService';
import { aiService } from '../services/aiService';
import { getApiErrorMessage } from '../services/api';
import { formatDate, getPriorityBadgeClass, getStatusBadgeClass } from '../utils/formatters';
import { DashboardCharts } from '../components/dashboard/DashboardCharts';
import { TaskFormModal } from '../components/tasks/TaskFormModal';
import { CardSkeleton } from '../components/common/Skeleton';
import { EmptyState } from '../components/common/EmptyState';

export const DashboardPage = () => {
  const { user } = useAuth();
  const toast = useToast();

  const [stats, setStats] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [suggestions, setSuggestions] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [creatingTask, setCreatingTask] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statsData, catData] = await Promise.all([
        taskService.getStats(),
        categoryService.getCategories(),
      ]);
      setStats(statsData);
      setCategories(catData);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load dashboard data.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    const handler = () => loadDashboard();
    window.addEventListener('tasks:updated', handler);
    return () => window.removeEventListener('tasks:updated', handler);
  }, [loadDashboard]);

  const handleGenerateSuggestions = async () => {
    setAiLoading(true);
    try {
      const data = await aiService.getProductivitySuggestions();
      setSuggestions(data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to load AI productivity suggestions.'));
    } finally {
      setAiLoading(false);
    }
  };

  const handleCreateTask = async (payload) => {
    setCreatingTask(true);
    try {
      await taskService.createTask(payload);
      toast.success('Task created!');
      setTaskModalOpen(false);
      window.dispatchEvent(new Event('categories:updated'));
      await loadDashboard();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create task.'));
    } finally {
      setCreatingTask(false);
    }
  };

  const summary = stats?.summary || {
    totalTasks: 0,
    completedTasks: 0,
    pendingTasks: 0,
    inProgressTasks: 0,
    overdueTasks: 0,
    completionPercentage: 0,
  };

  return (
    <>
      {/* Welcome Banner */}
      <div
        className="card"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: '1.25rem' }}>
            Welcome back, {user?.name?.split(' ')[0] || 'there'}
          </h2>
          <p style={{ margin: '4px 0 0', color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
            {summary.totalTasks === 0
              ? 'Get started by creating your first task or asking AI to break down a goal.'
              : `You have completed ${summary.completionPercentage}% of your ${summary.totalTasks} total tasks.`}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/ai-assistant" className="btn btn-secondary">
            <Sparkles size={16} />
            <span>AI Assistant</span>
          </Link>
          <button type="button" className="btn btn-primary" onClick={() => setTaskModalOpen(true)}>
            <Plus size={16} />
            <span>Quick Task</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="alert-error" role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadDashboard}>
            Retry
          </button>
        </div>
      )}

      {/* Overview Statistics */}
      {loading ? (
        <div className="stats-grid">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : (
        <div className="stats-grid">
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--color-text-muted)', fontSize: '0.84rem', fontWeight: 500 }}>
                Total Tasks
              </span>
              <ListTodo size={18} color="var(--color-primary)" />
            </div>
            <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: 8 }}>{summary.totalTasks}</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: 4 }}>
              {summary.inProgressTasks} in progress · {summary.pendingTasks} pending
            </div>
          </div>

          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--color-text-muted)', fontSize: '0.84rem', fontWeight: 500 }}>
                Completed
              </span>
              <CheckCircle2 size={18} color="var(--color-success)" />
            </div>
            <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: 8 }}>
              {summary.completedTasks}
            </div>
            <div className="progress-track" style={{ marginTop: 8 }}>
              <div
                className="progress-fill"
                style={{ width: `${summary.completionPercentage}%`, background: 'var(--color-success)' }}
              />
            </div>
          </div>

          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--color-text-muted)', fontSize: '0.84rem', fontWeight: 500 }}>
                Completion Rate
              </span>
              <Clock size={18} color="var(--color-info)" />
            </div>
            <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: 8 }}>
              {summary.completionPercentage}%
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: 4 }}>
              Calculated from live tasks
            </div>
          </div>

          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--color-text-muted)', fontSize: '0.84rem', fontWeight: 500 }}>
                Overdue Tasks
              </span>
              <AlertTriangle
                size={18}
                color={summary.overdueTasks > 0 ? 'var(--color-danger)' : 'var(--color-text-muted)'}
              />
            </div>
            <div
              style={{
                fontSize: '1.75rem',
                fontWeight: 700,
                marginTop: 8,
                color: summary.overdueTasks > 0 ? 'var(--color-danger)' : 'var(--color-text)',
              }}
            >
              {summary.overdueTasks}
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: 4 }}>
              {summary.overdueTasks > 0 ? 'Needs immediate attention' : 'All deadlines on track'}
            </div>
          </div>
        </div>
      )}

      {/* Charts */}
      {!loading && stats && <DashboardCharts stats={stats} />}

      {/* Recent Tasks + Upcoming Deadlines */}
      {!loading && stats && (
        <div className="dashboard-split">
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Recent Tasks</h3>
                <p className="card-subtitle">Your latest created tasks</p>
              </div>
              <Link to="/tasks" className="btn btn-ghost btn-sm">
                View all <ArrowRight size={14} />
              </Link>
            </div>

            {stats.recentTasks.length === 0 ? (
              <EmptyState
                icon={ListTodo}
                title="No tasks created yet"
                message="Create your first task to start tracking progress here."
                action={
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setTaskModalOpen(true)}>
                    <Plus size={14} /> Create Task
                  </button>
                }
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {stats.recentTasks.map((task) => (
                  <div
                    key={task._id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--color-surface-muted)',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {task.title}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: 2 }}>
                        {task.category?.name || 'Uncategorized'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                      <span className={getPriorityBadgeClass(task.priority)}>{task.priority}</span>
                      <span className={getStatusBadgeClass(task.status)}>{task.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Upcoming Deadlines</h3>
                <p className="card-subtitle">Active tasks due soon</p>
              </div>
            </div>

            {stats.upcomingDeadlines.length === 0 ? (
              <EmptyState
                icon={Calendar}
                title="No upcoming deadlines"
                message="Tasks with future due dates will appear here automatically."
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {stats.upcomingDeadlines.map((task) => (
                  <div
                    key={task._id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--color-surface-muted)',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{task.title}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: 2 }}>
                        Due {formatDate(task.deadline)}
                      </div>
                    </div>
                    <span className={getPriorityBadgeClass(task.priority)}>{task.priority}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* AI Productivity Suggestions */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={18} color="var(--color-primary)" />
              AI Productivity Suggestions
            </h3>
            <p className="card-subtitle">
              Personalized recommendations generated from your real task statistics
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleGenerateSuggestions}
            disabled={aiLoading}
          >
            <RefreshCw size={14} />
            <span>{aiLoading ? 'Analyzing...' : suggestions ? 'Refresh Insights' : 'Generate Suggestions'}</span>
          </button>
        </div>

        {!suggestions && !aiLoading && (
          <EmptyState
            icon={Sparkles}
            title="No AI suggestions generated yet"
            message="Click Generate Suggestions to analyze your priorities, deadlines, and overdue tasks."
          />
        )}

        {aiLoading && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="skeleton" style={{ height: 18, width: '70%' }} />
            <div className="skeleton" style={{ height: 18, width: '85%' }} />
            <div className="skeleton" style={{ height: 18, width: '60%' }} />
          </div>
        )}

        {suggestions && !aiLoading && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {suggestions.meta?.isMock && (
              <div className="alert-warning" style={{ fontSize: '0.82rem' }}>
                Mock AI Mode active ({suggestions.meta.model}) — deterministic suggestions based on your actual task records.
              </div>
            )}
            <div className="charts-grid">
              <div>
                <h4 style={{ margin: '0 0 6px', fontSize: '0.88rem' }}>Suggested Priorities</h4>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.86rem', color: 'var(--color-text-secondary)' }}>
                  {suggestions.suggestedPriorities.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 style={{ margin: '0 0 6px', fontSize: '0.88rem' }}>Recommended Next Actions</h4>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.86rem', color: 'var(--color-text-secondary)' }}>
                  {suggestions.nextActions.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 style={{ margin: '0 0 6px', fontSize: '0.88rem' }}>Overdue & Deadline Focus</h4>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.86rem', color: 'var(--color-text-secondary)' }}>
                  {[...suggestions.overdueRecommendations, ...suggestions.upcomingReminders].map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 style={{ margin: '0 0 6px', fontSize: '0.88rem' }}>Productivity Tips</h4>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.86rem', color: 'var(--color-text-secondary)' }}>
                  {suggestions.productivityTips.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>

      <TaskFormModal
        isOpen={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        onSubmit={handleCreateTask}
        categories={categories}
        submitting={creatingTask}
      />
    </>
  );
};
