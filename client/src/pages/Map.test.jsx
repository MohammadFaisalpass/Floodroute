import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../components/MapView.jsx', () => ({
  default: function FakeMapView({ reports, onBoundsChange, onSelect }) {
    useEffect(() => {
      onBoundsChange({ south: 22.3, west: 91.75, north: 22.4, east: 91.88 });
    }, [onBoundsChange]);
    return (
      <ul data-testid="fake-map">
        {reports.map((r) => (
          <li key={r.id}>
            <button onClick={() => onSelect(r.id)}>{`marker-${r.id}`}</button>
          </li>
        ))}
      </ul>
    );
  },
}));
vi.mock('../lib/api.js', () => ({ fetchNearbyReports: vi.fn(), fetchReport: vi.fn() }));

import { fetchNearbyReports, fetchReport } from '../lib/api.js';
import LiveMapPage from './Map.jsx';

const report = (id, over = {}) => ({
  id, latitude: 22.33, longitude: 91.81, depth_category: 'knee', observed_at: '2026-11-14T11:50:00Z',
  status: 'active', expires_at: '2026-11-14T14:50:00Z', is_demo: false, has_photo: false, age_minutes: 10,
  freshness: 'fresh', confidence: 'unverified', ...over,
});
const page = (reports, extra = {}) => ({
  reports,
  pagination: { page: 1, limit: 100, returned: reports.length, has_more: false, ...extra },
  generated_at: '2026-11-14T12:00:00Z',
  live_window_hours: 3,
});
const renderPage = () => render(<MemoryRouter><LiveMapPage /></MemoryRouter>);

beforeEach(() => {
  fetchNearbyReports.mockReset();
  fetchReport.mockReset();
  fetchReport.mockResolvedValue({ status: 404, body: {} });
});
afterEach(cleanup);

describe('Live map page', () => {
  it('asks for the viewport with every depth and active reports by default', async () => {
    fetchNearbyReports.mockResolvedValue(page([report('a')]));
    renderPage();
    await screen.findByText('1 report in this view.');
    const [args] = fetchNearbyReports.mock.calls[0];
    expect(args.bounds).toEqual({ south: 22.3, west: 91.75, north: 22.4, east: 91.88 });
    expect(args.depths).toEqual(['ankle', 'knee', 'waist', 'unknown']);
    expect(args.statuses).toEqual(['active']);
    expect(args.demo).toBe('include');
  });

  it('shows the last-updated time, the legend and the live-update status', async () => {
    fetchNearbyReports.mockResolvedValue(page([report('a')]));
    renderPage();
    expect(await screen.findByText(/Last updated/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Map legend' })).toBeInTheDocument();
    expect(screen.getByText(/refreshes every 60 seconds/)).toBeInTheDocument();
  });

  it('shows an empty state that does not claim the roads are dry', async () => {
    fetchNearbyReports.mockResolvedValue(page([]));
    renderPage();
    expect(await screen.findByText(/No active reports in this area right now/)).toBeInTheDocument();
    expect(screen.getByText(/does not mean the roads are dry/)).toBeInTheDocument();
  });

  it('shows a loading message first', async () => {
    let resolve;
    fetchNearbyReports.mockReturnValue(new Promise((r) => { resolve = r; }));
    renderPage();
    expect(await screen.findByText('Loading reports…')).toBeInTheDocument();
    resolve(page([]));
    await screen.findByText(/No active reports/);
  });

  it('shows an error with a retry that works', async () => {
    fetchNearbyReports.mockRejectedValueOnce(new Error('Server unavailable'));
    renderPage();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Server unavailable');
    fetchNearbyReports.mockResolvedValue(page([report('a')]));
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('1 report in this view.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('warns when demo markers are visible, and can request that they be hidden', async () => {
    fetchNearbyReports.mockResolvedValue(page([report('a', { is_demo: true })]));
    renderPage();
    expect(await screen.findByText(/Some markers are DEMO data/)).toBeInTheDocument();
    fetchNearbyReports.mockResolvedValue(page([]));
    fireEvent.change(screen.getByLabelText('Demo data'), { target: { value: 'exclude' } });
    await waitFor(() => expect(fetchNearbyReports.mock.calls.at(-1)[0].demo).toBe('exclude'));
    await waitFor(() => expect(screen.queryByText(/Some markers are DEMO data/)).not.toBeInTheDocument());
  });

  it('refetches with fewer depths when a depth is unchecked, and never queries with none', async () => {
    fetchNearbyReports.mockResolvedValue(page([report('a')]));
    renderPage();
    await screen.findByText('1 report in this view.');

    fireEvent.click(screen.getByLabelText('Waist deep'));
    await waitFor(() => expect(fetchNearbyReports.mock.calls.at(-1)[0].depths).toEqual(['ankle', 'knee', 'unknown']));

    for (const name of ['Ankle deep', 'Knee deep', 'Depth not sure']) fireEvent.click(screen.getByLabelText(name));
    expect(await screen.findByText('Select at least one water depth to see reports.')).toBeInTheDocument();
    const callsBefore = fetchNearbyReports.mock.calls.length;
    await new Promise((r) => setTimeout(r, 450));
    expect(fetchNearbyReports.mock.calls.length).toBe(callsBefore);
  });

  it('can include expired and cleared history', async () => {
    fetchNearbyReports.mockResolvedValue(page([]));
    renderPage();
    await screen.findByText(/No active reports/);
    fireEvent.change(screen.getByLabelText('Show'), { target: { value: 'history' } });
    await waitFor(() => expect(fetchNearbyReports.mock.calls.at(-1)[0].statuses).toEqual(['active', 'expired', 'cleared']));
  });

  it('lets the user load more when more reports exist', async () => {
    fetchNearbyReports.mockResolvedValue(page([report('a')], { has_more: true }));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Show more' }));
    await waitFor(() => expect(fetchNearbyReports.mock.calls.at(-1)[0].limit).toBe(200));
  });

  it('opens the detail panel from a marker and from the text list', async () => {
    fetchNearbyReports.mockResolvedValue(page([report('a', { depth_category: 'waist' })]));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'marker-a' }));
    expect(await screen.findByRole('heading', { name: 'Waist deep', level: 2 })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('region', { name: 'Waist deep' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByText(/List of reports in this view/));
    fireEvent.click(screen.getByRole('button', { name: 'Waist deep, observed 10 min ago' }));
    expect(await screen.findByRole('heading', { name: 'Waist deep', level: 2 })).toBeInTheDocument();
  });

  it('offers quick jumps to the four Chattogram areas', async () => {
    fetchNearbyReports.mockResolvedValue(page([]));
    renderPage();
    for (const name of ['Agrabad', 'Chawkbazar', 'Halishahar', '2 No. Gate']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
    await screen.findByText(/No active reports/);
  });
});
