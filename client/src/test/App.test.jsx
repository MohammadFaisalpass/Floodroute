import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';

const healthBody = {
  status: 'ok',
  service: 'floodroute-api',
  environment: 'test',
  supabaseConfigured: false,
};

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(healthBody), { status: 200 })),
  );
});

afterEach(() => vi.unstubAllGlobals());

describe('routing', () => {
  it.each([
    ['/map', 'Map'],
    ['/report', 'Report a condition'],
    ['/routes', 'Routes'],
    ['/places', 'Shelters and hospitals'],
    ['/login', 'Log in'],
    ['/admin', 'Admin'],
    ['/nowhere', 'Page not found'],
  ])('renders %s', (path, heading) => {
    renderAt(path);
    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
  });
});

describe('home page', () => {
  it('states that FloodRoute does not guarantee a safe route', async () => {
    renderAt('/');
    expect(await screen.findByText(/does not guarantee that any road or route is safe/i)).toBeInTheDocument();
  });

  it('shows the server as reachable when the health call succeeds', async () => {
    renderAt('/');
    expect(await screen.findByText('Server is reachable')).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/health$/),
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('shows an error with a retry button when the server is unreachable', async () => {
    fetch.mockRejectedValue(new TypeError('Failed to fetch'));
    renderAt('/');

    expect(await screen.findByRole('alert')).toHaveTextContent(/can't reach the floodroute server/i);

    fetch.mockResolvedValue(new Response(JSON.stringify(healthBody), { status: 200 }));
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByText('Server is reachable')).toBeInTheDocument());
  });
});

describe('navigation', () => {
  it('toggles the mobile menu with the correct aria state', () => {
    renderAt('/map');
    const toggle = screen.getByRole('button', { name: 'Menu' });

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Close menu' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('links to every top-level page', () => {
    renderAt('/map');
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    for (const name of ['Home', 'Map', 'Report', 'Routes', 'Places', 'Login', 'Admin']) {
      expect(nav).toHaveTextContent(name);
    }
  });
});
