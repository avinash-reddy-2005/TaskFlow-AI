import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, FilterX, CheckSquare, ChevronLeft, ChevronRight } from 'lucide-react';
import { taskService } from '../services/taskService';
import { categoryService } from '../services/categoryService';
import { getApiErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { TaskCard } from '../components/tasks/TaskCard';
import { TaskFormModal } from '../components/tasks/TaskFormModal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { ListSkeleton } from '../components/common/Skeleton';
import { EmptyState } from '../components/common/EmptyState';

export const TasksPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  const [tasks, setTasks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 8,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState(searchParams.get('category') || '');
  const [deadlineFilter, setDeadlineFilter] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [order, setOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [formModalOpen, setFormModalOpen] = useState(searchParams.get('new') === '1');
  const [editingTask, setEditingTask] = useState(null);
  const [saving, setSaving] = useState(false);

  const [deletingTask, setDeletingTask] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const paramCat = searchParams.get('category') || '';
    setCategoryFilter(paramCat);
    setPage(1);
    if (searchParams.get('new') === '1') {
      setEditingTask(null);
      setFormModalOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const loadCategories = useCallback(async () => {
    try {
      const list = await categoryService.getCategories();
      setCategories(list);
    } catch (_err) {
      // ignore secondary error
    }
  }, []);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await taskService.getTasks({
        search: debouncedSearch,
        status: statusFilter,
        priority: priorityFilter,
        category: categoryFilter,
        deadline: deadlineFilter,
        sortBy,
        order,
        page,
        limit: 8,
      });
      setTasks(data.tasks);
      setPagination(data.pagination);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load tasks.'));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, priorityFilter, categoryFilter, deadlineFilter, sortBy, order, page]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const handleClearFilters = () => {
    setSearch('');
    setStatusFilter('');
    setPriorityFilter('');
    setCategoryFilter('');
    setDeadlineFilter('');
    setSortBy('createdAt');
    setOrder('desc');
    setPage(1);
    if (searchParams.get('category')) {
      setSearchParams({}, { replace: true });
    }
  };

  const handleSaveTask = async (payload) => {
    setSaving(true);
    try {
      if (editingTask) {
        await taskService.updateTask(editingTask._id, payload);
        toast.success('Task updated successfully.');
      } else {
        await taskService.createTask(payload);
        toast.success('Task created successfully.');
      }
      setFormModalOpen(false);
      setEditingTask(null);
      window.dispatchEvent(new Event('categories:updated'));
      await loadTasks();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save task.'));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (taskId, newStatus) => {
    try {
      const updated = await taskService.updateStatus(taskId, newStatus);
      setTasks((prev) => prev.map((t) => (t._id === taskId ? updated : t)));
      toast.success(`Status updated to ${newStatus}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update status.'));
    }
  };

  const handleToggleSubtask = async (taskId, subtaskId, completed) => {
    try {
      const updated = await taskService.updateSubtask(taskId, subtaskId, { completed });
      setTasks((prev) => prev.map((t) => (t._id === taskId ? updated : t)));
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update subtask.'));
    }
  };

  const handleAddSubtask = async (taskId, title) => {
    try {
      const updated = await taskService.addSubtask(taskId, { title });
      setTasks((prev) => prev.map((t) => (t._id === taskId ? updated : t)));
      toast.success('Subtask added.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to add subtask.'));
    }
  };

  const handleDeleteSubtask = async (taskId, subtaskId) => {
    try {
      const updated = await taskService.deleteSubtask(taskId, subtaskId);
      setTasks((prev) => prev.map((t) => (t._id === taskId ? updated : t)));
      toast.info('Subtask removed.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete subtask.'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTask) return;
    setDeleting(true);
    try {
      await taskService.deleteTask(deletingTask._id);
      toast.success('Task deleted.');
      setDeletingTask(null);
      window.dispatchEvent(new Event('categories:updated'));
      await loadTasks();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete task.'));
    } finally {
      setDeleting(false);
    }
  };

  const hasActiveFilters =
    Boolean(search || statusFilter || priorityFilter || categoryFilter || deadlineFilter);

  return (
    <>
      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Task Workspace</h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.84rem', color: 'var(--color-text-muted)' }}>
              {pagination.total} task{pagination.total === 1 ? '' : 's'} found
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingTask(null);
              setFormModalOpen(true);
            }}
          >
            <Plus size={16} />
            <span>Create Task</span>
          </button>
        </div>

        {/* Search & Filter Controls */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 10,
          }}
        >
          <div style={{ position: 'relative' }}>
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: 11,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--color-text-muted)',
              }}
            />
            <input
              type="search"
              className="input"
              style={{ paddingLeft: 32 }}
              placeholder="Search tasks..."
              aria-label="Search tasks"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <select
            className="select"
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>

          <select
            className="select"
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <select
            className="select"
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Categories</option>
            <option value="unassigned">Uncategorized</option>
            {categories.map((cat) => (
              <option key={cat._id} value={cat._id}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            className="select"
            aria-label="Filter by deadline"
            value={deadlineFilter}
            onChange={(e) => {
              setDeadlineFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Any Deadline</option>
            <option value="overdue">Overdue</option>
            <option value="today">Due Today</option>
            <option value="upcoming">Next 7 Days</option>
            <option value="none">No Deadline</option>
          </select>

          <select
            className="select"
            aria-label="Sort tasks"
            value={`${sortBy}:${order}`}
            onChange={(e) => {
              const [field, dir] = e.target.value.split(':');
              setSortBy(field);
              setOrder(dir);
              setPage(1);
            }}
          >
            <option value="createdAt:desc">Newest First</option>
            <option value="createdAt:asc">Oldest First</option>
            <option value="deadline:asc">Deadline (Earliest)</option>
            <option value="deadline:desc">Deadline (Latest)</option>
            <option value="priority:desc">Priority (High → Low)</option>
            <option value="priority:asc">Priority (Low → High)</option>
          </select>
        </div>

        {hasActiveFilters && (
          <div style={{ marginTop: 10 }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleClearFilters}>
              <FilterX size={14} /> Clear filters
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="alert-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <ListSkeleton rows={4} />
      ) : tasks.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={CheckSquare}
            title={hasActiveFilters ? 'No matching tasks' : 'No tasks yet'}
            message={
              hasActiveFilters
                ? 'Try adjusting your search or filter criteria.'
                : 'Create your first task to organize your day.'
            }
            action={
              hasActiveFilters ? (
                <button type="button" className="btn btn-secondary" onClick={handleClearFilters}>
                  Reset Filters
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setEditingTask(null);
                    setFormModalOpen(true);
                  }}
                >
                  <Plus size={16} /> Create First Task
                </button>
              )
            }
          />
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {tasks.map((task) => (
            <TaskCard
              key={task._id}
              task={task}
              onEdit={(t) => {
                setEditingTask(t);
                setFormModalOpen(true);
              }}
              onDelete={(t) => setDeletingTask(t)}
              onStatusChange={handleStatusChange}
              onToggleSubtask={handleToggleSubtask}
              onAddSubtask={handleAddSubtask}
              onDeleteSubtask={handleDeleteSubtask}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {!loading && pagination.totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={!pagination.hasPrevPage}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft size={16} /> Previous
          </button>
          <span style={{ fontSize: '0.86rem', color: 'var(--color-text-secondary)' }}>
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={!pagination.hasNextPage}
            onClick={() => setPage((p) => p + 1)}
          >
            Next <ChevronRight size={16} />
          </button>
        </div>
      )}

      <TaskFormModal
        isOpen={formModalOpen}
        onClose={() => {
          setFormModalOpen(false);
          setEditingTask(null);
        }}
        onSubmit={handleSaveTask}
        initialTask={editingTask}
        categories={categories}
        submitting={saving}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingTask)}
        onClose={() => setDeletingTask(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Task"
        message={`Are you sure you want to delete "${deletingTask?.title}"? This action cannot be undone.`}
        loading={deleting}
      />
    </>
  );
};
