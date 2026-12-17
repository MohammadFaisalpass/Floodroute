import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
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
vi.mock('../lib/api.js', () => ({ fetchNearbyReports: vi.fn(), fetchReport: vi.fn(), fetchAreaForecast: vi.fn() }));
vi.mock('sonner', () => ({ toast: { warning: vi.fn() }, Toaster: () => null }));

import { toast } from 'sonner';
import { fetchAreaForecast, fetchNearbyReports, fetchReport } from '../lib/api.js';
import { useNewDeepReportToasts } from '../components/dashboard/Attention.jsx';
import Dashboard from './Dashboard.jsx';

const report = (id, over = {}) => ({
  id, latitude: 22.3569, longitude: 91.8123, depth_category: 'knee', observed_at: '2026-11-14T11:50:00Z',
  status: 'active', expires_at: '2026-11-14T14:50:00Z', is_demo: false, has_photo: false, age_minutes: 10,
  freshness: 'fresh', confidence: 'unverified', ...over,
});
const page = (reports) => ({
  reports,
  pagination: { page: 1, limit: 100, returned: reports.length, has_more: false },
  generated_at: '2026-11-14T12:00:00Z',
  live_window_hours: 3,
});
const renderPage = () => render(<MemoryRouter><Dashboard /></MemoryRouter>);

beforeEach(() => {
  fetchNearbyReports.mockReset();
  fetchReport.mockReset();
  fetchReport.mockResolvedValue({ status: 404, body: {} });
  fetchAreaForecast.mockResolvedValue({ area: { name: 'Chattogram' }, weather: { available: false } });
  toast.warning.mockReset();
});
afterEach(cleanup);

describe('Dashboard page', () => {
  it('has one level-1 heading and states that reports are not official', async () => {
    fetchNearbyReports.mockResolvedValue(page([report('a')]));
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: /flood dashboard/i })).toBeInTheDocument();
    expect(screen.getByText(/not official warnings/i)).toBeInTheDocument();
    await screen.findByText(/1 active report in this map view/i);
  });

  it('asks the API for the viewport with every depth, active reports and demo data included', async () => {
    fetchNearbyReports.mockResolvedValue(page([report('a')]));
    renderPage();
    await screen.findByText(/1 active report in this map view/i);
    const [args] = fetchNearbyReports.mock.calls[0];
    expect(args.bounds).toEqual({ south: 22.3, west: 91.75, north: 22.4, east: 91.88 });
    expect(args.depths).toEqual(['ankle', 'knee', 'waist', 'unknown']);
    expect(args.statuses).toEqual(['active']);
    expect(args.demo).toBe('include');
  });

  it('counts reports by depth and calls out waist-deep ones', async () => {
    fetchNearbyReports.mockResolvedValue(
      page([report('a', { depth_category: 'waist' }), report('b', { depth_category: 'waist' }), report('c', { depth_category: 'ankle' })]),
    );
    renderPage();
    await screen.findByText(/3 active reports in this map view/i);
    expect(screen.getByText('2 reported waist deep.', { exact: false })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /2 waist deep, 0 knee deep, 1 ankle deep/i })).toBeInTheDocument();
  });

  it('lists reports in a table with the nearest area and an honest empty state', async () => {
    fetchNearbyReports.mockResolvedValue(page([report('a', { depth_category: 'waist' })]));
    renderPage();
    const table = await screen.findByRole('table');
    await waitFor(() => expect(within(table).getByText(/Waist deep/)).toBeInTheDocument());
    expect(within(table).getAllByRole('row')).toHaveLength(2); // header + one report
    expect(within(table).getByText(/(Near|km from) /)).toBeInTheDocument();
  });


  it('opens the report detail panel when a dashboard marker is selected', async () => {
    fetchNearbyReports.mockResolvedValue(page([report('selected-report', { depth_category: 'knee' })]));
    fetchReport.mockResolvedValue({ status: 404, body: {} });
    renderPage();
    await screen.findByText(/1 active report in this map view/i);
    fireEvent.click(screen.getByRole('button', { name: 'marker-selected-report' }));
    expect(await screen.findByRole('heading', { name: 'Knee deep' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Confirm \(0\)/i })).toBeInTheDocument();
  });

  it('explains that the public dashboard hides observations older than 24 hours', async () => {
    fetchNearbyReports.mockResolvedValue(page([]));
    renderPage();
    expect(await screen.findByText(/last 24 hours of observations/i)).toBeInTheDocument();
  });

  it('marks demo reports clearly', async () => {
    fetchNearbyReports.mockResolvedValue(page([report('a', { is_demo: true })]));
    renderPage();
    expect(await screen.findByText(/Some markers are DEMO data/i)).toBeInTheDocument();
  });

  it('asks for expired and cleared reports too when the History tab is chosen', async () => {
    fetchNearbyReports.mockResolvedValue(page([report('a')]));
    renderPage();
    await screen.findByText(/1 active report in this map view/i);
    fireEvent.mouseDown(screen.getByRole('tab', { name: /history/i }), { button: 0 });
    await waitFor(() => {
      const last = fetchNearbyReports.mock.calls.at(-1)[0];
      expect(last.statuses).toEqual(['active', 'expired', 'cleared']);
    });
  });

  it('shows an alert with a retry button when loading fails', async () => {
    fetchNearbyReports.mockRejectedValue(new Error('Network down'));
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not load reports/i);
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });
});

describe('new waist-deep report toasts', () => {
  const deep = (id, over = {}) => report(id, { depth_category: 'waist', ...over });

  it('does not toast for reports that were already there, only for new fresh real ones', () => {
    const { rerender } = renderHook(({ reports, ready }) => useNewDeepReportToasts(reports, ready), {
      initialProps: { reports: [deep('old', { age_minutes: 2 })], ready: true },
    });
    expect(toast.warning).not.toHaveBeenCalled();

    rerender({ reports: [deep('old', { age_minutes: 2 }), deep('new', { age_minutes: 1 })], ready: true });
    expect(toast.warning).toHaveBeenCalledTimes(1);

    // an old report scrolling into view, and a demo report, never raise an alert
    rerender({ reports: [deep('new', { age_minutes: 1 }), deep('older', { age_minutes: 200 }), deep('demo', { age_minutes: 1, is_demo: true })], ready: true });
    expect(toast.warning).toHaveBeenCalledTimes(1);
  });

  it('waits until the first load has finished', () => {
    const { rerender } = renderHook(({ reports, ready }) => useNewDeepReportToasts(reports, ready), {
      initialProps: { reports: [], ready: false },
    });
    rerender({ reports: [deep('a', { age_minutes: 1 })], ready: true });
    expect(toast.warning).not.toHaveBeenCalled();
  });
});
