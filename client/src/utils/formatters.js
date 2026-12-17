export const formatDate = (dateValue) => {
  if (!dateValue) return 'No deadline';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return 'Invalid date';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export const toDateInputValue = (dateValue) => {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().split('T')[0];
};

export const isTaskOverdue = (task) => {
  if (!task?.deadline || task.status === 'Completed') return false;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return new Date(task.deadline) < startOfToday;
};

export const getPriorityBadgeClass = (priority) => {
  switch (priority) {
    case 'High':
      return 'badge badge-high';
    case 'Medium':
      return 'badge badge-medium';
    default:
      return 'badge badge-low';
  }
};

export const getStatusBadgeClass = (status) => {
  switch (status) {
    case 'Completed':
      return 'badge badge-completed';
    case 'In Progress':
      return 'badge badge-progress';
    default:
      return 'badge badge-pending';
  }
};

export const getInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const deriveStatusFromSubtasks = (subtasks = [], fallbackStatus = 'Pending') => {
  if (!Array.isArray(subtasks) || subtasks.length === 0) {
    return fallbackStatus || 'Pending';
  }
  const completedCount = subtasks.filter((item) => Boolean(item && item.completed)).length;
  if (completedCount === subtasks.length) {
    return 'Completed';
  }
  if (completedCount > 0) {
    return 'In Progress';
  }
  return 'Pending';
};
