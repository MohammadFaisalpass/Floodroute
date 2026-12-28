import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('../lib/api.js', () => ({
  fetchReport: vi.fn(),
  fetchReportVerifications: vi.fn(),
  submitVerification: vi.fn(),
}));
vi.mock('../context/AuthContext.jsx', () => ({ useOptionalAuth: vi.fn() }));
import { fetchReport, fetchReportVerifications, submitVerification } from '../lib/api.js';
import { useOptionalAuth } from '../context/AuthContext.jsx';
import ReportDetailPanel from './ReportDetailPanel.jsx';

const summary = {
  id: 'r1', latitude: 22.33, longitude: 91.81, depth_category: 'waist', observed_at: '2026-11-14T11:48:00Z',
  expires_at: '2026-11-14T14:48:00Z', status: 'active', is_demo: false, has_photo: true, age_minutes: 12,
  freshness: 'fresh', confidence: 'photo_supported',
};

beforeEach(() => {
  fetchReport.mockReset();
  fetchReportVerifications.mockReset();
  fetchReportVerifications.mockResolvedValue({
    counts: { confirm: 0, cleared: 0, incorrect: 0 },
    user_vote: null,
    reporter_reliability: 'new',
  });
  useOptionalAuth.mockReset();
  useOptionalAuth.mockReturnValue(null); // signed out: no AuthProvider session
});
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
    // The component always passes the (optional) access token as the second argument; signed out it is undefined.
    expect(fetchReport).toHaveBeenCalledWith('r1', undefined);
  });

  it('sends the access token so owners can see their own non-public reports', async () => {
    useOptionalAuth.mockReturnValue({ session: { access_token: 'tok-123' } });
    fetchReport.mockResolvedValue({ status: 200, body: { report: summary } });
    render(<ReportDetailPanel summary={summary} onClose={() => {}} />);
    await waitFor(() => expect(fetchReport).toHaveBeenCalledWith('r1', 'tok-123'));
    expect(fetchReportVerifications).toHaveBeenCalledWith('r1', 'tok-123', expect.anything());
  });

  it('gives every mounted panel its own heading id', async () => {
    fetchReport.mockResolvedValue({ status: 200, body: { report: summary } });
    render(
      <>
        <ReportDetailPanel summary={summary} onClose={() => {}} />
        <ReportDetailPanel summary={summary} onClose={() => {}} />
      </>,
    );
    const headings = screen.getAllByRole('heading', { name: 'Waist deep' });
    expect(headings).toHaveLength(2);
    expect(headings[0].id).not.toBe(headings[1].id);
    await waitFor(() => expect(fetchReport).toHaveBeenCalledTimes(2));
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


  it('records a verification and refreshes the parent dashboard', async () => {
    useOptionalAuth.mockReturnValue({ session: { access_token: 'tok-123' } });
    fetchReport.mockResolvedValue({ status: 200, body: { report: summary } });
    submitVerification.mockResolvedValue({ status: 201, body: { counts: { confirm: 1, cleared: 0, incorrect: 0 }, user_vote: 'confirm' } });
    const onChanged = vi.fn();
    render(<ReportDetailPanel summary={summary} onClose={() => {}} onChanged={onChanged} />);
    fireEvent.click(screen.getByRole('button', { name: /Confirm \(0\)/i }));
    await waitFor(() => expect(submitVerification).toHaveBeenCalledWith({ reportId: 'r1', vote: 'confirm', accessToken: 'tok-123' }));
    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/verification has been recorded/i)).toBeInTheDocument();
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
