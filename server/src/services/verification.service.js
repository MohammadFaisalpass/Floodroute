import { getAdminClient, getUserClient } from '../lib/supabase.js';
import { AppError } from '../utils/AppError.js';
import { reliabilityTierOf } from './trust.service.js';

export function createVerificationService({
  adminClientFor = getAdminClient,
  userClientFor = getUserClient,
} = {}) {
  return {
    async submitVote({ reportId, userId, vote, accessToken }) {
      const admin = adminClientFor();
      const { data: report, error: reportError } = await admin
        .from('reports')
        .select('id, user_id, status')
        .eq('id', reportId)
        .maybeSingle();

      if (reportError) throw reportError;
      if (!report || report.status === 'rejected') {
        throw new AppError(404, 'report_not_found', 'Report not found.');
      }
      if (report.user_id && report.user_id === userId) {
        throw new AppError(
          400,
          'self_verification_not_allowed',
          'You cannot verify your own flood report.',
        );
      }

      const userClient = userClientFor(accessToken);
      const { data: inserted, error: insertError } = await userClient
        .from('report_verifications')
        .insert({ report_id: reportId, user_id: userId, vote })
        .select('id, report_id, vote, created_at')
        .single();

      if (insertError) {
        if (insertError.code === '23505') {
          throw new AppError(
            409,
            'duplicate_verification',
            'You have already verified or voted on this report.',
          );
        }
        throw insertError;
      }

      const summary = await this.getSummary({ reportId, userId });
      return {
        verification: inserted,
        ...summary,
      };
    },

    async getSummary({ reportId, userId = null }) {
      const admin = adminClientFor();
      const { data: rows, error } = await admin
        .from('report_verifications')
        .select('vote, user_id')
        .eq('report_id', reportId);

      if (error) throw error;

      const counts = { confirm: 0, cleared: 0, incorrect: 0 };
      let userVote = null;

      for (const row of rows ?? []) {
        if (row.vote in counts) counts[row.vote] += 1;
        if (userId && row.user_id === userId) userVote = row.vote;
      }

      // Public-safe reporter reliability tier (never exposes user_id, email, or raw score)
      let reporterReliability = 'new';
      try {
        const { data: rep } = await admin.from('reports').select('user_id').eq('id', reportId).maybeSingle();
        if (rep?.user_id) {
          const { data: trust } = await admin
            .from('reporter_trust')
            .select('trust_score, confirmed_outcomes, disputed_outcomes')
            .eq('user_id', rep.user_id)
            .maybeSingle();
          if (trust) {
            const totalOutcomes = (trust.confirmed_outcomes ?? 0) + (trust.disputed_outcomes ?? 0);
            reporterReliability = reliabilityTierOf(Number(trust.trust_score), totalOutcomes);
          }
        }
      } catch {
        // Non-fatal: fall back to 'new' if reporter_trust table is not yet migrated
      }

      return {
        report_id: reportId,
        counts,
        total_votes: counts.confirm + counts.cleared + counts.incorrect,
        user_vote: userVote,
        reporter_reliability: reporterReliability,
      };
    },
  };
}

export const verificationService = createVerificationService();
