const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const VERIFICATION_VOTES = ['confirm', 'cleared', 'incorrect'];

export function validateCreateVerification(body = {}) {
  const details = [];
  const reportId = typeof body.report_id === 'string' ? body.report_id.trim() : '';
  const vote = typeof body.vote === 'string' ? body.vote.trim().toLowerCase() : '';

  if (!UUID_RE.test(reportId)) {
    details.push({ field: 'report_id', message: 'report_id must be a valid UUID.' });
  }
  if (!VERIFICATION_VOTES.includes(vote)) {
    details.push({
      field: 'vote',
      message: `vote must be one of: ${VERIFICATION_VOTES.join(', ')}.`,
    });
  }

  if (details.length > 0) {
    return { error: { code: 'validation_error', message: details[0].message, details } };
  }
  return { value: { report_id: reportId, vote } };
}

export function validateReportIdParam(reportId) {
  const clean = typeof reportId === 'string' ? reportId.trim() : '';
  if (!UUID_RE.test(clean)) {
    return {
      error: {
        code: 'validation_error',
        message: 'reportId must be a valid UUID.',
        details: [{ field: 'reportId', message: 'reportId must be a valid UUID.' }],
      },
    };
  }
  return { value: clean };
}
