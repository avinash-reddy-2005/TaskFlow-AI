import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { ProtectedRoute } from '../components/common/ProtectedRoute';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { authService } from '../services/authService';

jest.mock('../services/authService', () => ({
  authService: {
    getMe: jest.fn(),
    login: jest.fn(),
    register: jest.fn(),
    logout: jest.fn(),
  },
}));

const renderWithProviders = (ui, { initialEntries = ['/'] } = {}) => {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <ToastProvider>
        <AuthProvider>{ui}</AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
};

describe('Authentication & Protected Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    authService.getMe.mockRejectedValue(new Error('Unauthorized'));
  });

  it('validates and submits Login form and shows server errors', async () => {
    const user = userEvent.setup();
    authService.login.mockRejectedValueOnce({
      response: { data: { message: 'Invalid email or password' } },
    });

    renderWithProviders(
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<div>Dashboard View</div>} />
      </Routes>,
      { initialEntries: ['/login'] }
    );

    await waitFor(() => expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument());

    // Invalid email validation
    await user.type(screen.getByLabelText(/email address/i), 'invalid-email');
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/valid email/i);

    // Valid credentials but rejected by API
    await user.clear(screen.getByLabelText(/email address/i));
    await user.type(screen.getByLabelText(/email address/i), 'jane@example.com');
    await user.type(screen.getByLabelText(/password/i), 'WrongPass');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(/invalid email or password/i)
    );

    // Successful login redirects
    authService.login.mockResolvedValueOnce({
      user: { _id: '1', name: 'Jane Doe', email: 'jane@example.com' },
    });
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    await waitFor(() => expect(screen.getByText('Dashboard View')).toBeInTheDocument());
  });

  it('validates password confirmation on Registration form', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/dashboard" element={<div>Dashboard View</div>} />
      </Routes>,
      { initialEntries: ['/register'] }
    );

    await waitFor(() =>
      expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument()
    );

    await user.type(screen.getByLabelText(/full name/i), 'Jane Doe');
    await user.type(screen.getByLabelText(/email address/i), 'jane@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Secret123');
    await user.type(screen.getByLabelText(/confirm password/i), 'Mismatch123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/passwords do not match/i);

    authService.register.mockResolvedValueOnce({
      user: { _id: '1', name: 'Jane Doe', email: 'jane@example.com' },
    });
    await user.clear(screen.getByLabelText(/confirm password/i));
    await user.type(screen.getByLabelText(/confirm password/i), 'Secret123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => expect(screen.getByText('Dashboard View')).toBeInTheDocument());
  });

  it('redirects unauthenticated users from ProtectedRoute to /login', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/login" element={<div>Login Screen</div>} />
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<div>Private Dashboard</div>} />
        </Route>
      </Routes>,
      { initialEntries: ['/dashboard'] }
    );

    await waitFor(() => expect(screen.getByText('Login Screen')).toBeInTheDocument());
    expect(screen.queryByText('Private Dashboard')).not.toBeInTheDocument();
  });
});
