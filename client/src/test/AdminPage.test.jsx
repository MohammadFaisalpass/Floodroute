import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  useOptionalAuth: vi.fn(),
  maybeSingle: vi.fn(),
}));
vi.mock('../context/AuthContext.jsx', () => ({ useOptionalAuth: mocks.useOptionalAuth }));
vi.mock('../lib/supabaseClient.js', () => ({
  supabase: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.maybeSingle }) }) }) },
}));
import AdminPage from '../pages/AdminPage.jsx';

describe('Admin dashboard profile gate', () => {
  beforeEach(() => {
    mocks.useOptionalAuth.mockReturnValue({
      user: { id: 'citizen-user', email: 'citizen@example.com' },
      session: { access_token: 'test-token' },
    });
    mocks.maybeSingle.mockResolvedValue({ data: { role: 'citizen' }, error: null });
  });

  it('does not render admin controls for a signed-in Citizen', async () => {
    render(<MemoryRouter><AdminPage /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Administrator access denied' })).toBeInTheDocument();
    expect(screen.queryByText('SIMULATION CONTROL ZONE')).not.toBeInTheDocument();
    expect(screen.queryByText('User & administrator management')).not.toBeInTheDocument();
  });
});
