import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useOptionalAuth } from '../context/AuthContext.jsx';
import { fetchReport, fetchReportVerifications, submitVerification } from '../lib/api.js';
import { SEV_STYLE, severityOf } from '../lib/severity.js';
import { CONFIDENCE_LABELS, DEPTH_META, formatAge, FRESHNESS_LABELS, STATUS_LABELS } from '../lib/depth.js';

const RELIABILITY_LABELS = {
  new: 'New reporter (no verified history yet)',
  emerging: 'Emerging history (some past reports confirmed)',
  established: 'Established history (multiple past reports confirmed; not a guarantee)',
  low_reliability: 'Lower historical accuracy (past reports were often disputed)',
};

/**
 * Details for the selected report. Shows what the map already knows straight away, then loads the
 * description, verification counts, reporter reliability tier, and a (temporary, signed) photo link.
 */
export default function ReportDetailPanel({ summary, onClose, onChanged }) {
  const headingRef = useRef(null);
  // The panel can be mounted twice at once (desktop inspector + mobile sheet), so the id must be unique per instance.
  const headingId = useId();
  const auth = useOptionalAuth();
  const accessToken = auth?.session?.access_token;

  const [detail, setDetail] = useState({ loading: true, report: null, error: '' });
  const [verifications, setVerifications] = useState({
    counts: { confirm: 0, cleared: 0, incorrect: 0 },
    user_vote: null,
    reporter_reliability: 'new',
    submitting: false,
    message: '',
  });

  useEffect(() => {
    headingRef.current?.focus(); // move focus into the panel so keyboard and screen-reader users land on it
  }, [summary.id]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setDetail({ loading: true, report: null, error: '' });
    setVerifications({
      counts: { confirm: 0, cleared: 0, incorrect: 0 },
      user_vote: null,
      reporter_reliability: 'new',
      submitting: false,
      message: '',
    });

    (async () => {
      try {
        const { status, body } = await fetchReport(summary.id, accessToken);
        if (!active) return;
        if (status === 200) setDetail({ loading: false, report: body.report, error: '' });
        else if (status === 404) setDetail({ loading: false, report: null, error: 'More details are no longer available for this report.' });
        else setDetail({ loading: false, report: null, error: body.message || 'Could not load more details.' });
      } catch {
        if (active) setDetail({ loading: false, report: null, error: 'Could not load more details. Check your connection.' });
      }
    })();

    (async () => {
      try {
        const ver = await fetchReportVerifications(summary.id, accessToken, controller.signal);
        if (!active) return;
        setVerifications((prev) => ({
          ...prev,
          counts: ver.counts ?? prev.counts,
          user_vote: ver.user_vote ?? null,
          reporter_reliability: ver.reporter_reliability ?? 'new',
        }));
      } catch {
        // Optional enhancement; do not block the detail panel if verification counts fail to load.
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [summary.id, accessToken]);

  const handleVote = async (vote) => {
    if (!accessToken) {
      setVerifications((prev) => ({ ...prev, message: 'Sign in to verify or dispute this report.' }));
      return;
    }
    setVerifications((prev) => ({ ...prev, submitting: true, message: '' }));
    try {
      const { status, body } = await submitVerification({ reportId: summary.id, vote, accessToken });
      if (status === 201) {
        setVerifications((prev) => ({
          ...prev,
          counts: body.counts ?? prev.counts,
          user_vote: body.user_vote ?? vote,
          reporter_reliability: body.reporter_reliability ?? prev.reporter_reliability,
          submitting: false,
          message: 'Thank you — your verification has been recorded.',
        }));
        onChanged?.();
      } else {
        setVerifications((prev) => ({
          ...prev,
          submitting: false,
          message: body.error?.message || body.message || 'Could not submit verification.',
        }));
      }
    } catch {
      setVerifications((prev) => ({
        ...prev,
        submitting: false,
        message: 'Network error while submitting verification.',
      }));
    }
  };

  const r = { ...summary, ...(detail.report ?? {}) };
  const depth = DEPTH_META[r.depth_category] ?? DEPTH_META.unknown;

  return (
    <section aria-labelledby={headingId} className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className={`h-1.5 ${SEV_STYLE[severityOf(r)].bar}`} aria-hidden="true" />
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <h2 id={headingId} ref={headingRef} tabIndex={-1} className="text-lg font-bold">
            {depth.label}
          </h2>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>

        {r.is_demo && (
          <p role="note" className="mt-3 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm font-bold text-amber-700 dark:text-amber-300">
            DEMO DATA: this is an example, not a real report.
          </p>
        )}

        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">Status</dt>
          <dd>{STATUS_LABELS[r.status] ?? r.status}</dd>
          <dt className="text-muted-foreground">Freshness</dt>
          <dd>{FRESHNESS_LABELS[r.freshness] ?? r.freshness}</dd>
          <dt className="text-muted-foreground">Observed</dt>
          <dd>
            <time dateTime={r.observed_at}>{new Date(r.observed_at).toLocaleString()}</time> ({formatAge(r.age_minutes)})
          </dd>
          <dt className="text-muted-foreground">Stays current until</dt>
          <dd>
            <time dateTime={r.expires_at}>{new Date(r.expires_at).toLocaleString()}</time>
          </dd>
          <dt className="text-muted-foreground">Confidence</dt>
          <dd>{CONFIDENCE_LABELS[r.confidence] ?? 'Unverified community report'}</dd>
          <dt className="text-muted-foreground">Reporter history</dt>
          <dd>{RELIABILITY_LABELS[verifications.reporter_reliability] ?? RELIABILITY_LABELS.new}</dd>
          <dt className="text-muted-foreground">Location</dt>
          <dd>
            {Number(r.latitude).toFixed(5)}, {Number(r.longitude).toFixed(5)}
          </dd>
        </dl>

        <div className="mt-4 rounded-lg border border-border bg-secondary/60/50 p-3">
          <p className="text-xs font-semibold text-foreground">Community verification</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={verifications.user_vote === 'confirm' ? 'default' : 'outline'}
              disabled={verifications.submitting || Boolean(verifications.user_vote)}
              onClick={() => handleVote('confirm')}
            >
              Confirm ({verifications.counts.confirm})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={verifications.user_vote === 'cleared' ? 'default' : 'outline'}
              disabled={verifications.submitting || Boolean(verifications.user_vote)}
              onClick={() => handleVote('cleared')}
            >
              Cleared ({verifications.counts.cleared})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={verifications.user_vote === 'incorrect' ? 'default' : 'outline'}
              disabled={verifications.submitting || Boolean(verifications.user_vote)}
              onClick={() => handleVote('incorrect')}
            >
              Incorrect ({verifications.counts.incorrect})
            </Button>
          </div>
          {verifications.message && (
            <p role="status" className="mt-2 text-xs text-muted-foreground">
              {verifications.message}
            </p>
          )}
        </div>

        {detail.loading && (
          <p role="status" className="mt-3 text-sm text-muted-foreground">
            Loading more details…
          </p>
        )}
        {detail.error && (
          <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
            {detail.error}
          </p>
        )}
        {r.description && <p className="mt-3 rounded-md bg-secondary/60 p-3 text-sm">{r.description}</p>}
        {r.photo_url && (
          <figure className="mt-3">
            <img src={r.photo_url} alt="Photo attached to this report by the person who submitted it" loading="lazy" className="max-h-72 w-full rounded-md border border-border object-contain" />
            <figcaption className="mt-1 text-xs text-muted-foreground">Photo from the reporter. Not verified.</figcaption>
          </figure>
        )}
      </div>
    </section>
  );
}
