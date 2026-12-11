import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  maybeSingle: vi.fn(),
}));
vi.mock('../context/AuthContext.jsx', () => ({ useAuth: mocks.useAuth }));
vi.mock('../lib/supabaseClient.js', () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.maybeSingle }) }) }),
    auth: { getUser: vi.fn(), signOut: vi.fn() },
  },
}));
import Login from '../pages/Login.jsx';

describe('administrator login role gate', () => {
  beforeEach(() => {
    mocks.useAuth.mockReturnValue({
      user: { id: 'citizen-user', email: 'citizen@example.com' },
      loading: false,
      signIn: vi.fn(),
      isConfigured: true,
    });
    mocks.maybeSingle.mockResolvedValue({ data: { role: 'citizen' }, error: null });
  });

  it('does not redirect an already signed-in Citizen to the admin dashboard', async () => {
    render(<MemoryRouter initialEntries={['/admin/login']}><Login adminMode /></MemoryRouter>);
    expect(await screen.findByText('This signed-in account does not have administrator access.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Administrator sign in' })).toBeInTheDocument();
  });
});
