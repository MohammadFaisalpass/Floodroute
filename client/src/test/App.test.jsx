import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// jsdom has no WebGL, so the shared MapLibre canvas is replaced by a placeholder (MapView.test does the same).
vi.mock('../components/map/MapLibreCanvas.jsx', () => ({
  default: function FakeMapLibreCanvas({ ariaLabel }) {
    return <div role="region" aria-label={ariaLabel} data-testid="maplibre-canvas" />;
  },
  isWebGLSupported: () => false,
}));
// Always signed out and never talks to Supabase, whatever a local client/.env contains.
vi.mock('../lib/supabaseClient.js', () => ({ supabase: null, isSupabaseConfigured: false }));

import App from '../App.jsx';
import { AuthProvider } from '../context/AuthContext.jsx';
import { ThemeProvider } from '../context/ThemeContext.jsx';

const healthBody = {
  status: 'ok',
  service: 'floodroute-api',
  environment: 'test',
  supabaseConfigured: false,
};

/** /api/health succeeds (or fails to connect); every other API call answers 503 so pages show their error states. */
function stubFetch({ healthReachable = true } = {}) {
  const impl = vi.fn(async (url) => {
    if (String(url).endsWith('/api/health')) {
      if (!healthReachable) throw new TypeError('Failed to fetch');
      return new Response(JSON.stringify(healthBody), { status: 200 });
    }
    return new Response(JSON.stringify({ error: { message: 'Not available in this test.' } }), { status: 503 });
  });
  vi.stubGlobal('fetch', impl);
  return impl;
}

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ThemeProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  stubFetch();
});

afterEach(() => vi.unstubAllGlobals());

describe('routing', () => {
  it.each([
    ['/map', 'Bangladesh 3D Map'],
    ['/routes', 'Compare routes'],
    ['/places', 'Shelters & Emergency Assistance Places'],
    ['/login', 'Log in'],
    ['/admin', 'Operations & Moderation Console'],
    ['/nowhere', 'Page not found'],
  ])('renders %s', (path, heading) => {
    renderAt(path);
    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
  });

  it('keeps the public map open to signed-out visitors', () => {
    renderAt('/map');
    expect(screen.queryByRole('heading', { level: 1, name: 'Log in' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Bangladesh 3D Map' })).toBeInTheDocument();
  });

  it('sends signed-out visitors who open /report to the login page', async () => {
    renderAt('/report');
    expect(await screen.findByRole('heading', { level: 1, name: 'Log in' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1, name: 'Report flooding' })).not.toBeInTheDocument();
  });
});

describe('home page', () => {
  it('has a level-1 heading asking whether the road is under water', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { level: 1, name: /under water\?/ })).toBeInTheDocument();
  });

  it('states that FloodRoute does not guarantee a safe route', async () => {
    renderAt('/');
    expect(await screen.findByText(/does not guarantee that any road or route is safe/i)).toBeInTheDocument();
  });

  it('links to the live map and to route comparison', () => {
    renderAt('/');
    // Scoped to <main>: the sidebar has its own "Compare routes" link.
    const main = within(screen.getByRole('main'));
    expect(main.getByRole('link', { name: 'Open the live map' })).toHaveAttribute('href', '/map');
    expect(main.getByRole('link', { name: 'Compare routes' })).toHaveAttribute('href', '/routes');
  });
});

describe('server status (admin console)', () => {
  it('shows the API as healthy when the health call succeeds', async () => {
    const fetchMock = stubFetch();
    renderAt('/admin');

    expect(await screen.findByText('API Healthy')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/health$/),
      expect.objectContaining({ signal: expect.anything() }),
    );
  });

  it('shows the API as unreachable, with the reason, when the server cannot be reached', async () => {
    stubFetch({ healthReachable: false });
    renderAt('/admin');

    expect(await screen.findByText('API Unreachable')).toBeInTheDocument();
    expect(screen.getByText('Could not reach the FloodRoute server. Is it running?')).toBeInTheDocument();
  });
});

describe('navigation', () => {
  it('toggles the mobile menu with the correct aria state', () => {
    renderAt('/map');
    const toggle = screen.getByRole('button', { name: 'Open menu' });

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Close menu' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('closes the mobile menu with the Escape key', () => {
    renderAt('/map');
    fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    expect(screen.getByRole('button', { name: 'Close menu' })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByRole('button', { name: 'Open menu' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('links to every top-level page', () => {
    renderAt('/map');
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    const expected = {
      Home: '/',
      'Live map': '/map',
      'Compare routes': '/routes',
      'Report flooding': '/report',
      Dashboard: '/dashboard',
      Places: '/places',
      Admin: '/admin',
      'Log in': '/login',
    };
    for (const [name, href] of Object.entries(expected)) {
      expect(within(nav).getByRole('link', { name })).toHaveAttribute('href', href);
    }
  });

  it('marks the current page in the navigation', () => {
    renderAt('/map');
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    expect(within(nav).getByRole('link', { name: 'Live map' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current');
  });
});
