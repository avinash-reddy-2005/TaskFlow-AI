import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext';
import { AiAssistantPage } from '../pages/AiAssistantPage';
import { aiService } from '../services/aiService';
import { categoryService } from '../services/categoryService';
import { taskService } from '../services/taskService';

jest.mock('../services/aiService', () => ({
  aiService: {
    getStatus: jest.fn(),
    generateDescription: jest.fn(),
    breakdownTask: jest.fn(),
    getProductivitySuggestions: jest.fn(),
  },
}));

jest.mock('../services/categoryService', () => ({
  categoryService: { getCategories: jest.fn() },
}));

jest.mock('../services/taskService', () => ({
  taskService: {
    getTasks: jest.fn(),
    createTask: jest.fn(),
    updateTask: jest.fn(),
  },
}));

describe('AiAssistantPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    aiService.getStatus.mockResolvedValue({
      mode: 'mock',
      isMock: true,
      model: 'deterministic-mock-v1',
      provider: 'Mock AI Fallback',
    });
    categoryService.getCategories.mockResolvedValue([]);
    taskService.getTasks.mockResolvedValue({ tasks: [] });
  });

  it('displays mock AI banner and runs description, breakdown, and suggestion generators', async () => {
    const user = userEvent.setup();
    aiService.generateDescription.mockResolvedValueOnce({
      description: 'Plan and launch portfolio.',
      objective: 'Showcase projects.',
      expectedOutcome: 'Live site.',
      meta: { isMock: true },
    });
    aiService.breakdownTask.mockResolvedValueOnce({
      subtasks: [
        { order: 1, title: 'Wireframe layout', action: 'Sketch homepage sections' },
        { order: 2, title: 'Deploy site', action: 'Publish to Vercel' },
      ],
      meta: { isMock: true },
    });
    aiService.getProductivitySuggestions.mockResolvedValueOnce({
      suggestedPriorities: ['Focus on portfolio launch'],
      overdueRecommendations: ['No overdue tasks'],
      upcomingReminders: ['Portfolio due Friday'],
      productivityTips: ['Keep batches small'],
      nextActions: ['Start with wireframe'],
      meta: { isMock: true },
    });

    render(
      <MemoryRouter>
        <ToastProvider>
          <AiAssistantPage />
        </ToastProvider>
      </MemoryRouter>
    );

    await waitFor(() => expect(screen.getByText(/mock ai mode active/i)).toBeInTheDocument());

    // Description generator
    await user.type(screen.getByLabelText(/^task title \*$/i), 'Build portfolio');
    await user.click(screen.getByRole('button', { name: /generate description/i }));
    await waitFor(() =>
      expect(screen.getByLabelText(/editable output/i)).toHaveValue(
        'Plan and launch portfolio.\n\nObjective: Showcase projects.\nExpected Outcome: Live site.'
      )
    );

    // Breakdown generator
    await user.type(screen.getByLabelText(/^main task title \*$/i), 'Build portfolio');
    await user.click(screen.getByRole('button', { name: /generate subtasks/i }));
    await waitFor(() => expect(screen.getByDisplayValue('Wireframe layout')).toBeInTheDocument());

    // Productivity suggestions
    await user.click(screen.getByRole('button', { name: /get ai suggestions/i }));
    await waitFor(() =>
      expect(screen.getByText('Focus on portfolio launch')).toBeInTheDocument()
    );
  });
});
