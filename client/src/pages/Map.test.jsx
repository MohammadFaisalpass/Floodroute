import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// The real MapView needs WebGL. The fake reports a viewport once, lists markers, and exposes the
// current flyTarget so tests can check where the page asked the map to go.
vi.mock('../components/MapView.jsx', () => ({
  default: function FakeMapView({ reports, onBoundsChange, onSelect, flyTarget }) {
    useEffect(() => {
      onBoundsChange({ south: 22.3, west: 91.75, north: 22.4, east: 91.88 });
    }, [onBoundsChange]);
    return (
      <div
        data-testid="fake-map"
        data-fly-lat={flyTarget?.latitude ?? ''}
        data-fly-lng={flyTarget?.longitude ?? ''}
      >
        <ul>
          {reports.map((r) => (
            <li key={r.id}>
              <button onClick={() => onSelect(r.id)}>{`marker-${r.id}`}</button>
            </li>
          ))}
        </ul>
      </div>
    );
  },
}));
vi.mock('../lib/api.js', () => ({
  fetchNearbyReports: vi.fn(),
  fetchReport: vi.fn(),
  fetchReportVerifications: vi.fn(),
  submitVerification: vi.fn(),
  searchPlaces: vi.fn(),
}));
// No Supabase: the page falls back to 60 s polling, and a local client/.env cannot change the result.
vi.mock('../lib/supabaseClient.js', () => ({ supabase: null, isSupabaseConfigured: false }));

import { fetchNearbyReports, fetchReport, fetchReportVerifications } from '../lib/api.js';
import { BANGLADESH_DISTRICTS, BANGLADESH_DIVISIONS } from '../lib/bangladeshGeo.js';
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
const renderPage = (path = '/map') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <LiveMapPage />
    </MemoryRouter>,
  );

const RAIL = 'Map filters and Bangladesh location jump';
const listButton = (count) => ({ name: `List (${count})` });
const lastCall = () => fetchNearbyReports.mock.calls.at(-1)[0];

beforeEach(() => {
  fetchNearbyReports.mockReset();
  fetchReport.mockReset();
  fetchReport.mockResolvedValue({ status: 404, body: {} });
  fetchReportVerifications.mockReset();
  fetchReportVerifications.mockResolvedValue({
    counts: { confirm: 0, cleared: 0, incorrect: 0 },
    user_vote: null,
    reporter_reliability: 'new',
  });
});
afterEach(cleanup);

describe('Live map page', () => {
  it('has one level-1 heading and a labelled map region', async () => {
    fetchNearbyReports.mockResolvedValue(page([]));
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Bangladesh 3D Map' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Interactive 3D flood map of Bangladesh/ })).toBeInTheDocument();
    await screen.findByText('No reports in view');
  });

  it('asks for the viewport with every depth and active reports by default', async () => {
    fetchNearbyReports.mockResolvedValue(page([report('a')]));
    renderPage();
    await screen.findByRole('button', listButton(1));
    const [args] = fetchNearbyReports.mock.calls[0];
    expect(args.bounds).toEqual({ south: 22.3, west: 91.75, north: 22.4, east: 91.88 });
    expect(args.depths).toEqual(['ankle', 'knee', 'waist', 'unknown']);
    expect(args.statuses).toEqual(['active']);
    expect(args.demo).toBe('include');
    expect(args.limit).toBe(100);
  });

  it('shows the last-updated time and the polling status instead of a live connection', async () => {
    fetchNearbyReports.mockResolvedValue(page([report('a')]));
    renderPage();
    await screen.findByRole('button', listButton(1));
    expect(screen.getByText('60s poll')).toBeInTheDocument();
    const updated = new Date('2026-11-14T12:00:00Z').toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    expect(screen.getByText(updated)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Refresh map reports' })).toBeInTheDocument();
  });

  it('refetches when the refresh button is pressed', async () => {
    fetchNearbyReports.mockResolvedValue(page([report('a')]));
    renderPage();
    await screen.findByRole('button', listButton(1));
    const before = fetchNearbyReports.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Refresh map reports' }));
    await waitFor(() => expect(fetchNearbyReports.mock.calls.length).toBe(before + 1));
  });

  it('keeps the legend collapsed until it is expanded, and can collapse it again', async () => {
    fetchNearbyReports.mockResolvedValue(page([report('a')]));
    renderPage();
    await screen.findByRole('button', listButton(1));
    expect(screen.queryByRole('heading', { name: 'Map legend' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Show map legend' }));
    expect(screen.getByRole('heading', { name: 'Map legend' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Hide map legend' }));
    expect(screen.queryByRole('heading', { name: 'Map legend' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show map legend' })).toBeInTheDocument();
  });

  it('shows an empty state that does not claim the roads are dry', async () => {
    fetchNearbyReports.mockResolvedValue(page([]));
    renderPage();
    expect(await screen.findByText('No reports in view')).toBeInTheDocument();
    expect(screen.getByText(/not that roads are dry/)).toBeInTheDocument();
  });

  it('does not show the empty state while the first load is still pending', async () => {
    let resolve;
    fetchNearbyReports.mockReturnValue(new Promise((r) => { resolve = r; }));
    renderPage();
    await waitFor(() => expect(fetchNearbyReports).toHaveBeenCalled());
    expect(screen.queryByText('No reports in view')).not.toBeInTheDocument();
    expect(screen.getByRole('button', listButton(0))).toBeInTheDocument();

    resolve(page([]));
    expect(await screen.findByText('No reports in view')).toBeInTheDocument();
  });

  it('shows an error with a retry that works', async () => {
    fetchNearbyReports.mockRejectedValueOnce(new Error('Server unavailable'));
    renderPage();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not load reports');
    expect(alert).toHaveTextContent('Server unavailable');

    fetchNearbyReports.mockResolvedValue(page([report('a')]));
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', listButton(1))).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('can hide demo reports, and "Reset all filters" brings them back', async () => {
    fetchNearbyReports.mockResolvedValue(page([report('a', { is_demo: true })]));
    renderPage();
    await screen.findByRole('button', listButton(1));
    expect(lastCall().demo).toBe('include');
    expect(screen.queryByRole('button', { name: 'Reset all filters' })).not.toBeInTheDocument();

    fetchNearbyReports.mockResolvedValue(page([]));
    fireEvent.change(screen.getByLabelText('Demo data'), { target: { value: 'exclude' } });
    await waitFor(() => expect(lastCall().demo).toBe('exclude'));
    await screen.findByRole('button', listButton(0));

    fetchNearbyReports.mockResolvedValue(page([report('a', { is_demo: true })]));
    fireEvent.click(screen.getByRole('button', { name: 'Reset all filters' }));
    await waitFor(() => expect(lastCall().demo).toBe('include'));
    expect(await screen.findByRole('button', listButton(1))).toBeInTheDocument();
  });

  it('refetches with fewer depths when a depth is unchecked, and never queries with none', async () => {
    fetchNearbyReports.mockResolvedValue(page([report('a')]));
    renderPage();
    await screen.findByRole('button', listButton(1));

    fireEvent.click(screen.getByLabelText('Waist deep'));
    await waitFor(() => expect(lastCall().depths).toEqual(['ankle', 'knee', 'unknown']));

    for (const name of ['Ankle deep', 'Knee deep', 'Depth not sure']) fireEvent.click(screen.getByLabelText(name));
    // With no depth selected nothing is listed and no request is made.
    expect(await screen.findByRole('button', listButton(0))).toBeInTheDocument();
    expect(screen.queryByText('No reports in view')).not.toBeInTheDocument();
    const callsBefore = fetchNearbyReports.mock.calls.length;
    await new Promise((r) => setTimeout(r, 450));
    expect(fetchNearbyReports.mock.calls.length).toBe(callsBefore);
  });

  it('can include expired and cleared history', async () => {
    fetchNearbyReports.mockResolvedValue(page([]));
    renderPage();
    await screen.findByText('No reports in view');
    fireEvent.change(screen.getByLabelText('Show'), { target: { value: 'history' } });
    await waitFor(() => expect(lastCall().statuses).toEqual(['active', 'expired', 'cleared']));
  });

  it('lets the user load more reports when another page is available', async () => {
    fetchNearbyReports
      .mockResolvedValueOnce(page([report('a')], { has_more: true }))
      .mockResolvedValueOnce(page([report('a'), report('b')], { limit: 200, returned: 2, has_more: false }));

    renderPage();
    await screen.findByRole('button', listButton(1));
    fireEvent.click(screen.getByRole('button', listButton(1)));
    fireEvent.click(await screen.findByRole('button', { name: 'Load more reports' }));

    await waitFor(() => expect(lastCall().limit).toBe(200));
    expect(await screen.findByText('Reports in current map view (2)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more reports' })).not.toBeInTheDocument();
  });

  it('asks the user to select a water depth when every depth is unchecked', async () => {
    fetchNearbyReports.mockResolvedValue(page([]));
    renderPage();
    await screen.findByRole('checkbox', { name: /ankle/i });

    for (const checkbox of screen.getAllByRole('checkbox')) {
      fireEvent.click(checkbox);
    }

    expect(await screen.findByText('Select a water depth')).toBeInTheDocument();
    expect(screen.getByText(/Choose at least one depth above/i)).toBeInTheDocument();
    expect(fetchNearbyReports.mock.calls.every(([args]) => args.depths.length > 0)).toBe(true);
  });

  it('filters the list by observation time without refetching', async () => {
    fetchNearbyReports.mockResolvedValue(page([report('a', { age_minutes: 10 }), report('b', { age_minutes: 45 })]));
    renderPage();
    await screen.findByRole('button', listButton(2));
    expect(screen.getByRole('button', { name: 'All live (3 h)' })).toHaveAttribute('aria-pressed', 'true');
    const callsBefore = fetchNearbyReports.mock.calls.length;

    fireEvent.click(screen.getByRole('button', { name: 'Last 30 min' }));
    expect(screen.getByRole('button', listButton(1))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Last 30 min' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: 'marker-b' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Last 90 min' }));
    expect(screen.getByRole('button', listButton(2))).toBeInTheDocument();
    expect(fetchNearbyReports.mock.calls.length).toBe(callsBefore);
  });

  it('opens the detail panel from a marker and closes it again', async () => {
    fetchNearbyReports.mockResolvedValue(page([report('a', { depth_category: 'waist' })]));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'marker-a' }));

    // The desktop inspector and the mobile bottom sheet both mount; jsdom applies no breakpoint CSS.
    expect(screen.getByRole('complementary', { name: 'Selected report details', hidden: true })).toBeInTheDocument();
    const sheet = await screen.findByRole('dialog', { name: 'Flood report details' });
    expect(await within(sheet).findByRole('heading', { name: 'Waist deep', level: 2 })).toBeInTheDocument();

    fireEvent.click(within(sheet).getAllByRole('button', { name: 'Close' })[0]);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByRole('complementary', { name: 'Selected report details', hidden: true })).not.toBeInTheDocument();
  });

  it('opens the detail panel from the text list and flies the map to the report', async () => {
    fetchNearbyReports.mockResolvedValue(page([report('a', { depth_category: 'waist' })]));
    renderPage();
    fireEvent.click(await screen.findByRole('button', listButton(1)));

    const list = await screen.findByRole('dialog', { name: 'Reports in current map view (1)' });
    fireEvent.click(within(list).getByText(/List of reports in this view/));
    fireEvent.click(within(list).getByRole('button', { name: 'Waist deep, observed 10 min ago' }));

    const sheet = await screen.findByRole('dialog', { name: 'Flood report details' });
    expect(await within(sheet).findByRole('heading', { name: 'Waist deep', level: 2 })).toBeInTheDocument();
    expect(screen.getByTestId('fake-map')).toHaveAttribute('data-fly-lat', '22.33');
    expect(screen.getByTestId('fake-map')).toHaveAttribute('data-fly-lng', '91.81');
  });

  it('marks demo reports in the text list', async () => {
    fetchNearbyReports.mockResolvedValue(page([report('d', { is_demo: true })]));
    renderPage();
    fireEvent.click(await screen.findByRole('button', listButton(1)));
    const list = await screen.findByRole('dialog', { name: 'Reports in current map view (1)' });
    fireEvent.click(within(list).getByText(/List of reports in this view/));
    expect(within(list).getByRole('button', { name: 'Knee deep, demo data, observed 10 min ago' })).toBeInTheDocument();
  });

  it('collapses and reopens the Filters rail', async () => {
    fetchNearbyReports.mockResolvedValue(page([]));
    renderPage();
    expect(screen.getByRole('complementary', { name: RAIL })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Collapse filters' }));
    expect(screen.queryByRole('complementary', { name: RAIL })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    expect(screen.getByRole('complementary', { name: RAIL })).toBeInTheDocument();
    await screen.findByText('No reports in view');
  });

  it('offers a jump to every division and every district of Bangladesh', async () => {
    fetchNearbyReports.mockResolvedValue(page([]));
    renderPage();
    const rail = screen.getByRole('complementary', { name: RAIL });
    const map = screen.getByTestId('fake-map');

    expect(BANGLADESH_DIVISIONS).toHaveLength(8);
    expect(BANGLADESH_DISTRICTS).toHaveLength(64);
    expect(within(rail).getByRole('button', { name: 'All Bangladesh' })).toBeInTheDocument();
    for (const division of BANGLADESH_DIVISIONS) {
      expect(within(rail).getByRole('button', { name: division.name })).toBeInTheDocument();
    }

    fireEvent.click(within(rail).getByRole('button', { name: 'Sylhet' }));
    expect(map).toHaveAttribute('data-fly-lat', '24.8949');
    expect(map).toHaveAttribute('data-fly-lng', '91.8687');

    const select = within(rail).getByLabelText('Jump to any of 64 districts:');
    expect(within(select).getAllByRole('option')).toHaveLength(BANGLADESH_DISTRICTS.length + 1);
    fireEvent.change(select, { target: { value: 'faridpur' } });
    expect(map).toHaveAttribute('data-fly-lat', '23.607');
    expect(map).toHaveAttribute('data-fly-lng', '89.8429');
    await screen.findByText('No reports in view');
  });

  it('flies to the place named in the URL', async () => {
    fetchNearbyReports.mockResolvedValue(page([]));
    renderPage('/map?lat=22.35&lng=91.8&zoom=14&label=Agrabad');
    await waitFor(() => expect(screen.getByTestId('fake-map')).toHaveAttribute('data-fly-lat', '22.35'));
    expect(screen.getByTestId('fake-map')).toHaveAttribute('data-fly-lng', '91.8');
    await screen.findByText('No reports in view');
  });
});
