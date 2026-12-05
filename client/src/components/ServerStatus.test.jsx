import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ServerStatus from './ServerStatus.jsx';

const healthBody = {
  status: 'ok',
  service: 'floodroute-api',
  environment: 'test',
  supabaseConfigured: false,
};
const ok = () => new Response(JSON.stringify(healthBody), { status: 200 });

afterEach(() => vi.unstubAllGlobals());

describe('ServerStatus', () => {
  it('shows the server as reachable when the health call succeeds', async () => {
    const fetchMock = vi.fn(async () => ok());
    vi.stubGlobal('fetch', fetchMock);
    render(<ServerStatus />);

    expect(await screen.findByText('Server is reachable')).toBeInTheDocument();
    expect(screen.getByText('floodroute-api')).toBeInTheDocument();
    expect(screen.getByText('test')).toBeInTheDocument();
    expect(screen.getByText('Not configured yet')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/health$/),
      expect.objectContaining({ signal: expect.anything() }),
    );
  });

  it('shows an error with a retry button when the server is unreachable', async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetchMock);
    render(<ServerStatus />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Server not reachable');
    expect(alert).toHaveTextContent(/could not reach the floodroute server/i);

    fetchMock.mockImplementation(async () => ok());
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Server is reachable')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows the message from the server when it answers with an error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ error: { message: 'Database down' } }), { status: 500 })),
    );
    render(<ServerStatus />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Database down');
  });
});
