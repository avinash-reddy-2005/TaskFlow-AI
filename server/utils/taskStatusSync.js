const calculateSubtaskProgress = (subtasks = []) => {
  const total = Array.isArray(subtasks) ? subtasks.length : 0;
  if (total === 0) {
    return { total: 0, completed: 0, percentage: 0 };
  }
  const completed = subtasks.filter((item) => Boolean(item && item.completed)).length;
  return {
    total,
    completed,
    percentage: Math.round((completed / total) * 100),
  };
};

const deriveTaskStatusFromSubtasks = (subtasks = [], currentStatus = 'Pending') => {
  if (!Array.isArray(subtasks) || subtasks.length === 0) {
    return currentStatus || 'Pending';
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

module.exports = {
  calculateSubtaskProgress,
  deriveTaskStatusFromSubtasks,
};
