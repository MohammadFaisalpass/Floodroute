import { randomUUID } from 'node:crypto';
import { getAdminClient, getUserClient } from '../lib/supabase.js';
import { boundingBox, haversineMeters } from '../lib/geo.js';
import { ALLOWED_PHOTO_TYPES } from '../middleware/upload.js';
import { ageMinutes, confidenceOf, effectiveStatus, freshnessOf, isPubliclyVisible } from '../lib/freshness.js';

export const PHOTO_BUCKET = 'report-photos';
export const DUPLICATE_RADIUS_M = 50;
export const DUPLICATE_WINDOW_MS = 10 * 60 * 1000;
export const SIGNED_URL_TTL_S = 60 * 60;

const RETURN_COLUMNS =
  'id, latitude, longitude, depth_category, description, observed_at, created_at, status, expires_at, photo_path, is_demo';

/** Never expose user_id or the raw storage path to API clients. */
function toApiReport(row, photoUrl = null, now = new Date()) {
  const status = effectiveStatus(row, now);
  const age = ageMinutes(row.observed_at, now);
  return {
    id: row.id,
    latitude: row.latitude,
    longitude: row.longitude,
    depth_category: row.depth_category,
    description: row.description,
    observed_at: row.observed_at,
    created_at: row.created_at,
    status,
    expires_at: row.expires_at,
    is_demo: Boolean(row.is_demo),
    has_photo: Boolean(row.photo_path),
    photo_url: photoUrl,
    age_minutes: age,
    freshness: freshnessOf(status, age),
    confidence: confidenceOf(Boolean(row.photo_path)),
  };
}

export class ServiceError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/**
 * Dependencies are injectable so the service can be unit-tested without Supabase.
 */
export function createReportService({
  userClientFor = getUserClient,
  adminClientFor = getAdminClient,
  now = () => new Date(),
  newId = randomUUID,
} = {}) {
  async function findNearbyRecentReport(client, userId, { latitude, longitude }) {
    const since = new Date(now().getTime() - DUPLICATE_WINDOW_MS).toISOString();
    const box = boundingBox(latitude, longitude, DUPLICATE_RADIUS_M);

    const { data, error } = await client
      .from('reports')
      .select('id, latitude, longitude, created_at')
      .eq('user_id', userId)
      .gte('created_at', since)
      .gte('latitude', box.minLat)
      .lte('latitude', box.maxLat)
      .gte('longitude', box.minLng)
      .lte('longitude', box.maxLng)
      .order('created_at', { ascending: false })
      .limit(10);

    if (error) throw error;
    return (
      (data ?? []).find(
        (r) => haversineMeters(latitude, longitude, r.latitude, r.longitude) <= DUPLICATE_RADIUS_M,
      ) ?? null
    );
  }

  return {
    /**
     * Creates a report for the verified user. Writes go through the USER's client so
     * RLS and storage policies are enforced, not bypassed.
     * Returns { report } or { duplicate } (when a very similar report was just submitted).
     */
    async createReport({ user, token, input, file, idempotencyKey = null }) {
      const client = userClientFor(token);

      // Idempotent replay: return the first successful report for this user's client key.
      if (idempotencyKey) {
        const { data: prior, error: priorError } = await client.from('reports')
          .select(RETURN_COLUMNS).eq('user_id', user.id).eq('idempotency_key', idempotencyKey).maybeSingle();
        if (priorError) throw priorError;
        if (prior) return { report: toApiReport(prior, null, now()), replayed: true };
      }

      if (!input.confirm_duplicate) {
        const existing = await findNearbyRecentReport(client, user.id, input);
        if (existing) return { duplicate: existing };
      }

      let photoPath = null;
      if (file) {
        const ext = ALLOWED_PHOTO_TYPES[file.mimetype];
        if (!ext) throw new ServiceError(400, 'invalid_file_type', 'Unsupported image type.');
        // Server-generated path inside the user's own folder; no client input is used.
        photoPath = `${user.id}/${newId()}.${ext}`;
        const { error: uploadError } = await client.storage
          .from(PHOTO_BUCKET)
          .upload(photoPath, file.buffer, { contentType: file.mimetype, upsert: false });
        if (uploadError) {
          throw new ServiceError(502, 'photo_upload_failed', 'The photo could not be stored. Please try again.');
        }
      }

      const { data, error } = await client
        .from('reports')
        .insert({
          user_id: user.id, // from the verified token, never from the request body
          latitude: input.latitude,
          longitude: input.longitude,
          depth_category: input.depth_category,
          description: input.description,
          observed_at: input.observed_at,
          photo_path: photoPath,
          idempotency_key: idempotencyKey,
        })
        .select(RETURN_COLUMNS)
        .single();

      if (error) {
        if (photoPath) await client.storage.from(PHOTO_BUCKET).remove([photoPath]).catch(() => {});
        if (error.code === '23505' && idempotencyKey) {
          const { data: prior } = await client.from('reports').select(RETURN_COLUMNS)
            .eq('user_id', user.id).eq('idempotency_key', idempotencyKey).maybeSingle();
          if (prior) return { report: toApiReport(prior, null, now()), replayed: true };
        }
        if (error.code === '42501') {
          throw new ServiceError(403, 'forbidden', 'You are not allowed to create this report.');
        }
        throw error;
      }

      return { report: toApiReport(data, null, now()) };
    },

    /**
     * Public read of one report (used by the map's detail panel). Visibility matches the
     * public_reports SQL view: rejected reports are never public, active reports are public
     * until they expire, and expired/cleared reports stay public as history for 24 h.
     * Owners can always read their own report. Uses the admin client only to read the row and
     * sign the photo URL, so visibility is enforced here, in code.
     */
    async getReportById({ id, viewerId = null }) {
      const admin = adminClientFor();
      const { data, error } = await admin
        .from('reports')
        .select(`user_id, ${RETURN_COLUMNS}`)
        .eq('id', id)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;

      const t = now();
      const isOwner = viewerId !== null && data.user_id === viewerId;
      if (!isOwner && !isPubliclyVisible(data, t)) return null;

      let photoUrl = null;
      if (data.photo_path) {
        const { data: signed } = await admin.storage
          .from(PHOTO_BUCKET)
          .createSignedUrl(data.photo_path, SIGNED_URL_TTL_S);
        photoUrl = signed?.signedUrl ?? null;
      }
      return toApiReport(data, photoUrl, t);
    },
  };
}

export const reportService = createReportService();
