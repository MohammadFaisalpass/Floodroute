import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('../lib/api.js', () => ({ fetchReport: vi.fn() }));
import { fetchReport } from '../lib/api.js';
import ReportDetailPanel from './ReportDetailPanel.jsx';

const summary = {
  id: 'r1', latitude: 22.33, longitude: 91.81, depth_category: 'waist', observed_at: '2026-11-14T11:48:00Z',
  expires_at: '2026-11-14T14:48:00Z', status: 'active', is_demo: false, has_photo: true, age_minutes: 12,
  freshness: 'fresh', confidence: 'photo_supported',
};

beforeEach(() => fetchReport.mockReset());
afterEach(cleanup);

describe('ReportDetailPanel', () => {
  it('shows what the map already knows, then the description and photo', async () => {
    fetchReport.mockResolvedValue({
      status: 200,
      body: { report: { ...summary, description: 'Road blocked near the bus stop', photo_url: 'https://signed.example/p.jpg' } },
    });
    render(<ReportDetailPanel summary={summary} onClose={() => {}} />);

    expect(screen.getByRole('heading', { name: 'Waist deep' })).toBeInTheDocument();
    expect(screen.getByText('Fresh (under 30 min old)')).toBeInTheDocument();
    expect(screen.getByText('Photo attached, not verified')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading more details');

    expect(await screen.findByText('Road blocked near the bus stop')).toBeInTheDocument();
    expect(screen.getByAltText(/Photo attached to this report/)).toHaveAttribute('src', 'https://signed.example/p.jpg');
    expect(fetchReport).toHaveBeenCalledWith('r1');
  });

  it('shows a clear DEMO banner for demo reports', async () => {
    fetchReport.mockResolvedValue({ status: 200, body: { report: { ...summary, is_demo: true } } });
    render(<ReportDetailPanel summary={{ ...summary, is_demo: true }} onClose={() => {}} />);
    expect(screen.getByRole('note')).toHaveTextContent('DEMO DATA');
    await waitFor(() => expect(fetchReport).toHaveBeenCalled());
  });

  it('degrades gracefully when details are gone (404) or the network fails', async () => {
    fetchReport.mockResolvedValueOnce({ status: 404, body: {} });
    const { unmount } = render(<ReportDetailPanel summary={summary} onClose={() => {}} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('no longer available');
    expect(screen.getByRole('heading', { name: 'Waist deep' })).toBeInTheDocument();
    unmount();

    fetchReport.mockRejectedValueOnce(new Error('offline'));
    render(<ReportDetailPanel summary={summary} onClose={() => {}} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Check your connection');
  });

  it('moves focus to the heading and calls onClose', async () => {
    fetchReport.mockResolvedValue({ status: 200, body: { report: summary } });
    const onClose = vi.fn();
    render(<ReportDetailPanel summary={summary} onClose={onClose} />);
    expect(screen.getByRole('heading', { name: 'Waist deep' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
    await waitFor(() => expect(fetchReport).toHaveBeenCalled());
  });
});
