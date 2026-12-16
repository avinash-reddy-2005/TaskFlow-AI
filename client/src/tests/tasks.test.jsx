import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext';
import { TasksPage } from '../pages/TasksPage';
import { TaskCard } from '../components/tasks/TaskCard';
import { taskService } from '../services/taskService';
import { categoryService } from '../services/categoryService';
import { aiService } from '../services/aiService';

jest.mock('../services/taskService', () => ({
  taskService: {
    getTasks: jest.fn(),
    createTask: jest.fn(),
    updateTask: jest.fn(),
    updateStatus: jest.fn(),
    deleteTask: jest.fn(),
    addSubtask: jest.fn(),
    updateSubtask: jest.fn(),
    deleteSubtask: jest.fn(),
  },
}));

jest.mock('../services/categoryService', () => ({
  categoryService: {
    getCategories: jest.fn(),
  },
}));

jest.mock('../services/aiService', () => ({
  aiService: {
    generateDescription: jest.fn(),
    breakdownTask: jest.fn(),
  },
}));

const sampleTasks = [
  {
    _id: 't1',
    title: 'Implement REST API',
    description: 'Build Express routes and controllers',
    priority: 'High',
    status: 'In Progress',
    category: { _id: 'c1', name: 'Backend', color: '#4f46e5' },
    subtasks: [
      { _id: 's1', title: 'Setup Express', completed: true },
      { _id: 's2', title: 'Add validation', completed: false },
    ],
  },
];

describe('TasksPage & TaskCard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    categoryService.getCategories.mockResolvedValue([
      { _id: 'c1', name: 'Backend', color: '#4f46e5' },
    ]);
  });

  it('displays tasks, handles search & filter calls, and renders error state on failure', async () => {
    const user = userEvent.setup();
    taskService.getTasks.mockResolvedValue({
      tasks: sampleTasks,
      pagination: { total: 1, page: 1, limit: 8, totalPages: 1, hasNextPage: false, hasPrevPage: false },
    });

    render(
      <MemoryRouter>
        <ToastProvider>
          <TasksPage />
        </ToastProvider>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText('Implement REST API')).toBeInTheDocument());
    expect(screen.getByText('1/2 subtasks (50%)')).toBeInTheDocument();

    // Filter by priority
    await user.selectOptions(screen.getByLabelText(/filter by priority/i), 'High');
    await waitFor(() =>
      expect(taskService.getTasks).toHaveBeenCalledWith(
        expect.objectContaining({ priority: 'High' })
      )
    );

    // Search
    await user.type(screen.getByLabelText(/search tasks/i), 'Express');
    await waitFor(
      () =>
        expect(taskService.getTasks).toHaveBeenCalledWith(
          expect.objectContaining({ search: 'Express' })
        ),
      { timeout: 1500 }
    );

    // Error state
    taskService.getTasks.mockRejectedValueOnce({
      response: { data: { message: 'Database unavailable' } },
    });
    await user.selectOptions(screen.getByLabelText(/filter by status/i), 'Completed');
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(/database unavailable/i)
    );
  });

  it('allows creating a task with AI generated description inside TaskFormModal', async () => {
    const user = userEvent.setup();
    taskService.getTasks.mockResolvedValue({
      tasks: [],
      pagination: { total: 0, page: 1, limit: 8, totalPages: 1, hasNextPage: false, hasPrevPage: false },
    });
    aiService.generateDescription.mockResolvedValueOnce({
      description: 'AI generated overview.',
      objective: 'Deliver cleanly.',
      expectedOutcome: 'Zero bugs.',
      meta: { isMock: true },
    });
    taskService.createTask.mockResolvedValueOnce({ _id: 't2', title: 'New AI Task' });

    render(
      <MemoryRouter>
        <ToastProvider>
          <TasksPage />
        </ToastProvider>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText(/no tasks yet/i)).toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: /create first task/i }));
    await user.type(screen.getByLabelText(/task title/i), 'New AI Task');
    await user.click(screen.getByRole('button', { name: /ai generate description/i }));

    await waitFor(() => expect(screen.getByText(/ai generated overview/i)).toBeInTheDocument());
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /apply/i }));
    await user.click(within(dialog).getByRole('button', { name: /create task/i }));

    await waitFor(() => expect(taskService.createTask).toHaveBeenCalled());
  });

  it('toggles subtasks on TaskCard', async () => {
    const user = userEvent.setup();
    const onToggleSubtask = jest.fn();

    render(
      <TaskCard
        task={sampleTasks[0]}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
        onStatusChange={jest.fn()}
        onToggleSubtask={onToggleSubtask}
        onAddSubtask={jest.fn()}
        onDeleteSubtask={jest.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /subtasks/i }));
    const checkbox = screen.getByRole('checkbox', { name: /add validation/i });
    await user.click(checkbox);

    expect(onToggleSubtask).toHaveBeenCalledWith('t1', 's2', true);
  });
});
