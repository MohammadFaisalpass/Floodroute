import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CircleCheck, LocateFixed, MapPin, X } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import DepthGauge from '../components/brand/DepthGauge.jsx';
import LocationPicker from '../components/LocationPicker.jsx';
import MissionHeader from '../components/mission/MissionHeader.jsx';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { buildMarkerSvg } from '../lib/markerSvg.js';
import { SEV_STYLE } from '../lib/severity.js';
import { submitReport } from '../lib/api.js';
import { supabase } from '../lib/supabaseClient.js';
import { enqueueReportDraft, listReportDrafts, syncQueuedReports } from '../lib/offlineQueue.js';

const DEPTHS = [
  { value: 'ankle', label: 'Ankle deep', hint: 'Up to about 15 cm' },
  { value: 'knee', label: 'Knee deep', hint: 'About 15–50 cm' },
  { value: 'waist', label: 'Waist deep', hint: 'About 50 cm or more' },
  { value: 'unknown', label: 'Not sure', hint: 'I could not judge the depth' },
];
const DEPTH_SEV = { ankle: 'yellow', knee: 'orange', waist: 'red', unknown: 'grey' };
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const DESCRIPTION_MAX = 500;

const pad = (n) => String(n).padStart(2, '0');
function toLocalInputValue(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function Report() {
  usePageTitle('Report flooding');
  const navigate = useNavigate();

  const [location, setLocationState] = useState(null); // { lat, lng }
  const [locationSource, setLocationSource] = useState(null); // 'gps' | 'map' | 'typed'
  const [latText, setLatText] = useState('');
  const [lngText, setLngText] = useState('');
  const [geoStatus, setGeoStatus] = useState('idle'); // idle | requesting | denied | unavailable | error
  const [depth, setDepth] = useState('');
  const [description, setDescription] = useState('');
  const [observedAt, setObservedAt] = useState(() => toLocalInputValue(new Date()));
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);

  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [duplicate, setDuplicate] = useState(null); // { existingId }
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [created, setCreated] = useState(null);
  const [queuedDraft, setQueuedDraft] = useState(null);
  const [queueSummary, setQueueSummary] = useState({ pending: 0, failed: 0 });
  const [queueItems, setQueueItems] = useState([]);
  const fileInputRef = useRef(null);

  useEffect(() => {
    let active = true;
    const refreshQueue = async () => {
      try {
        const drafts = await listReportDrafts();
        if (active) {
          setQueueItems(drafts);
          setQueueSummary({ pending: drafts.filter((d) => d.status === 'pending').length, failed: drafts.filter((d) => d.status === 'failed').length });
        }
      } catch { /* IndexedDB may be unavailable in private browsing. */ }
    };
    const sync = async () => {
      if (!navigator.onLine || !supabase) return;
      const { data } = await supabase.auth.getSession();
      if (data.session?.access_token) await syncQueuedReports(data.session.access_token);
      await refreshQueue();
    };
    refreshQueue();
    sync();
    window.addEventListener('online', sync);
    return () => { active = false; window.removeEventListener('online', sync); };
  }, []);

  // Free the preview object URL when it changes or on unmount.
  useEffect(() => () => { if (photoPreview) URL.revokeObjectURL(photoPreview); }, [photoPreview]);

  const setLocation = useCallback((loc, source) => {
    setLocationState(loc);
    setLocationSource(source);
    if (source !== 'typed') {
      setLatText(loc.lat.toFixed(6));
      setLngText(loc.lng.toFixed(6));
    }
    setFieldErrors((prev) => ({ ...prev, location: undefined }));
  }, []);

  // Geolocation runs ONLY when the user presses the button, so the browser permission prompt
  // is always the result of a deliberate action.
  function useMyLocation() {
    if (!('geolocation' in navigator)) {
      setGeoStatus('unavailable');
      return;
    }
    setGeoStatus('requesting');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoStatus('idle');
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }, 'gps');
      },
      (err) => setGeoStatus(err.code === err.PERMISSION_DENIED ? 'denied' : 'error'),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 30_000 },
    );
  }

  function handleTypedCoordinate(nextLat, nextLng) {
    setLatText(nextLat);
    setLngText(nextLng);
    const lat = Number(nextLat);
    const lng = Number(nextLng);
    if (nextLat.trim() !== '' && nextLng.trim() !== '' && Number.isFinite(lat) && Number.isFinite(lng)
        && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      setLocation({ lat, lng }, 'typed');
    } else {
      setLocationState(null);
      setLocationSource(null);
    }
  }

  function handlePhotoChange(event) {
    const file = event.target.files?.[0];
    setFieldErrors((prev) => ({ ...prev, photo: undefined }));
    if (!file) return clearPhoto();
    if (!PHOTO_TYPES.includes(file.type)) {
      clearPhoto();
      setFieldErrors((prev) => ({ ...prev, photo: 'Photo must be a JPEG, PNG or WebP image.' }));
      return undefined;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      clearPhoto();
      setFieldErrors((prev) => ({ ...prev, photo: 'Photo must be 5 MB or smaller.' }));
      return undefined;
    }
    setPhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
    return undefined;
  }

  function clearPhoto() {
    setPhoto(null);
    setPhotoPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function validate() {
    const errs = {};
    if (!location) errs.location = 'Choose where you saw the flooding: use your location, click the map, or type coordinates.';
    if (!depth) errs.depth = 'Select how deep the water was.';
    if (description.length > DESCRIPTION_MAX) errs.description = `Keep the description under ${DESCRIPTION_MAX} characters.`;
    const observed = new Date(observedAt);
    if (!observedAt || Number.isNaN(observed.getTime())) errs.observedAt = 'Enter when you saw this.';
    else if (observed.getTime() > Date.now() + 5 * 60 * 1000) errs.observedAt = 'The time cannot be in the future.';
    else if (Date.now() - observed.getTime() > 3 * 60 * 60 * 1000) errs.observedAt = 'Only conditions from the last 3 hours can be reported.';
    return errs;
  }

  async function send({ confirmDuplicate = false } = {}) {
    setFormError('');
    setDuplicate(null);
    const errs = validate();
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const { data } = await supabase.auth.getSession();
    const accessToken = data.session?.access_token;
    if (!accessToken) {
      navigate('/login', { state: { from: '/report' } });
      return;
    }

    setSubmitting(true);
    setProgress(0);
    try {
      const reportFields = {
        latitude: location.lat,
        longitude: location.lng,
        depth_category: depth,
        description: description.trim(),
        observed_at: new Date(observedAt).toISOString(),
        confirm_duplicate: confirmDuplicate ? 'true' : undefined,
      };
      if (!navigator.onLine) {
        const draft = await enqueueReportDraft({ fields: reportFields, photo });
        setQueuedDraft(draft);
        const drafts = await listReportDrafts();
        setQueueItems(drafts);
        setQueueSummary({ pending: drafts.filter((d) => d.status === 'pending').length, failed: drafts.filter((d) => d.status === 'failed').length });
        return;
      }
      const { status, body } = await submitReport({
        accessToken,
        photo,
        onProgress: setProgress,
        fields: reportFields,
      });

      if (status === 201) {
        setCreated(body.report);
      } else if (status === 409) {
        setDuplicate({ existingId: body.existing_report_id });
      } else if (status === 400 && Array.isArray(body.details)) {
        const mapped = {};
        body.details.forEach((d) => { mapped[d.field === 'observed_at' ? 'observedAt' : d.field === 'depth_category' ? 'depth' : d.field] = d.message; });
        if (mapped.latitude || mapped.longitude) mapped.location = mapped.latitude || mapped.longitude;
        setFieldErrors(mapped);
        setFormError('Some fields need your attention.');
      } else if (status === 400 || status === 413) {
        setFieldErrors({ photo: body.message });
        setFormError(body.message || 'The photo was rejected.');
      } else if (status === 401) {
        setFormError('Your session expired. Please log in again.');
      } else if (status === 429) {
        setFormError(body.message || 'Too many reports. Please wait a few minutes.');
      } else {
        setFormError(body.message || 'Something went wrong on our side. Please try again.');
      }
    } catch (err) {
      setFormError(err.message || 'Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function resetForm() {
    setCreated(null);
    setQueuedDraft(null);
    setDepth('');
    setDescription('');
    setObservedAt(toLocalInputValue(new Date()));
    clearPhoto();
    setProgress(0);
  }

  if (queuedDraft) {
    const currentQueued = queueItems.find((item) => item.idempotencyKey === queuedDraft.idempotencyKey) ?? queuedDraft;
    return (
      <div className="mx-auto max-w-xl">
        <Card role="status" className="border-amber-500/50">
          <CardHeader>
            <CardTitle>{currentQueued.status === 'synced' ? 'Report synchronized' : currentQueued.status === 'failed' ? 'Report needs attention' : 'Report saved on this device'}</CardTitle>
            <CardDescription>{currentQueued.status === 'synced' ? 'The server accepted this report. It is now available for normal review and publication.' : currentQueued.status === 'failed' ? (currentQueued.lastError || 'This draft could not be synchronized. Review it before submitting again.') : 'Your draft is pending and has not been published. When the connection returns, FloodRoute will retry with the same idempotency key to avoid duplicate records.'}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Badge variant="outline">PENDING · {queueSummary.pending}</Badge>
            {currentQueued.status === 'pending' && <p className="text-xs text-muted-foreground">Keep this browser's site data until synchronization completes. This is not yet a submitted flood report.</p>}
            {currentQueued.status === 'synced' && currentQueued.reportId && <Button asChild><Link to={`/reports/${currentQueued.reportId}`}>View synchronized report</Link></Button>}
            <Button type="button" variant="outline" onClick={resetForm}>Create another report</Button>
            <Button asChild><Link to="/map">Back to map</Link></Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (created) {
    return (
      <div className="mx-auto max-w-xl">
        <Card role="status" className="border-sev-green">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl text-sev-green-ink">
              <CircleCheck className="h-6 w-6 text-sev-green" aria-hidden="true" />
              <h1>Report submitted. Thank you!</h1>
            </CardTitle>
            <CardDescription className="text-muted-foreground">
              Reference: <code className="rounded bg-muted px-1.5 py-0.5">{created.id}</code>
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button asChild><Link to={`/reports/${created.id}`}>View your report</Link></Button>
            <Button asChild variant="outline"><Link to="/map">Back to the map</Link></Button>
            <Button type="button" variant="outline" onClick={resetForm}>Submit another</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const errorText = (key) => fieldErrors[key] && <p id={`${key}-error`} className="mt-1 text-sm font-bold text-red-600 dark:text-red-400 fr-error-in">{fieldErrors[key]}</p>;
  const Step = ({ n }) => (
    <>
      <span className="sr-only">{n}. </span>
      <span className="mr-2 inline-grid h-7 w-7 shrink-0 place-items-center rounded-full bg-navy text-sm font-bold text-white" aria-hidden="true">{n}</span>
    </>
  );
  const geoAlert = (text) => (
    <Alert role="alert" className="border-amber-500/40 bg-amber-500/10">
      <AlertDescription className="text-amber-700 dark:text-amber-300">{text}</AlertDescription>
    </Alert>
  );
  const gaugeLevel = ['ankle', 'knee', 'waist'].includes(depth) ? depth : null;

  return (
    <div className="space-y-4 fr-enter">
      <MissionHeader
        eyebrow="Flood Incident Center · Bangladesh"
        title="Report flooding"
        description={`Reports are community observations, not official warnings. Offline drafts pending: ${queueSummary.pending}; failed: ${queueSummary.failed}. In an emergency, call your local emergency number.`}
      />

      <form onSubmit={(e) => { e.preventDefault(); send(); }} noValidate className="grid items-start gap-5 lg:grid-cols-12">
        {/* Left 5 Columns: Sticky Map Location Picker + Live Depth Gauge */}
        <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-5">
          {/* LOCATION */}
          <Card>
            <CardContent>
              <fieldset className="space-y-3">
                <legend className="mb-3 flex items-center text-lg font-bold"><Step n={1} />Where is the flooding?</legend>
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="button" variant="outline" onClick={useMyLocation} disabled={geoStatus === 'requesting'}>
                    <LocateFixed className="h-4 w-4" aria-hidden="true" />
                    {geoStatus === 'requesting' ? 'Finding you…' : 'Use my current location'}
                  </Button>
                  <span className="text-muted-foreground">or click the map to drop a pin</span>
                </div>

                {geoStatus === 'denied' && geoAlert('Location access was blocked. No problem. Click the map or type coordinates instead.')}
                {geoStatus === 'unavailable' && geoAlert('This device cannot share its location. Click the map to place a pin instead.')}
                {geoStatus === 'error' && geoAlert('We could not get a GPS fix. Click the map to place a pin instead.')}

                <LocationPicker value={location} onChange={(loc) => setLocation(loc, 'map')} className="h-72 w-full rounded-lg border" />

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="lat">Latitude</Label>
                    <Input id="lat" inputMode="decimal" value={latText} onChange={(e) => handleTypedCoordinate(e.target.value, lngText)} placeholder="e.g. 22.3569" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="lng">Longitude</Label>
                    <Input id="lng" inputMode="decimal" value={lngText} onChange={(e) => handleTypedCoordinate(latText, e.target.value)} placeholder="e.g. 91.7832" />
                  </div>
                </div>
                {location && (
                  <p className="flex items-center gap-2 text-muted-foreground" role="status">
                    <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span>
                      Location set ({locationSource === 'gps' ? 'from your device' : locationSource === 'map' ? 'from the map pin' : 'typed in'}):{' '}
                      {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
                    </span>
                  </p>
                )}
                {errorText('location')}
              </fieldset>
            </CardContent>
          </Card>

          <Card aria-label="Depth guide">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Depth guide</CardTitle>
              <CardDescription className="text-xs text-muted-foreground">Compare the water with the body.</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between gap-4">
              <DepthGauge level={gaugeLevel} className="mx-auto" />
              {depth === 'unknown' && <Badge variant="secondary">Depth not sure</Badge>}
            </CardContent>
          </Card>
        </div>

        {/* Right 7 Columns: Guided Incident Details */}
        <div className="space-y-4 lg:col-span-7">
          {/* DEPTH */}
          <Card>
            <CardContent>
              <fieldset aria-describedby={fieldErrors.depth ? 'depth-error' : undefined}>
                <legend className="mb-3 flex items-center text-lg font-bold"><Step n={2} />How deep is the water?</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {DEPTHS.map((d) => {
                    const on = depth === d.value;
                    return (
                      <label
                        key={d.value}
                        className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-3 transition-colors focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-tide ${on ? `border-ink ${SEV_STYLE[DEPTH_SEV[d.value]].badge}` : 'border-border bg-card hover:bg-muted'}`}
                      >
                        <input type="radio" name="depth" value={d.value} checked={on} onChange={() => { setDepth(d.value); setFieldErrors((p) => ({ ...p, depth: undefined })); }} className="h-4 w-4 accent-primary" />
                        <span aria-hidden="true" className="inline-flex shrink-0" dangerouslySetInnerHTML={{ __html: buildMarkerSvg({ depth: d.value, size: 30 }) }} />
                        <span><span className="block font-bold">{d.label}</span><span className="text-sm">{d.hint}</span></span>
                      </label>
                    );
                  })}
                </div>
                {errorText('depth')}
              </fieldset>
            </CardContent>
          </Card>

          {/* TIME */}
          <Card>
            <CardContent>
              <Label htmlFor="observedAt" className="mb-2 text-lg font-bold"><Step n={3} />When did you see this?</Label>
              <Input id="observedAt" type="datetime-local" value={observedAt} max={toLocalInputValue(new Date())}
                onChange={(e) => setObservedAt(e.target.value)}
                aria-invalid={Boolean(fieldErrors.observedAt)} aria-describedby="observedAt-hint observedAt-error"
                className="max-w-xs" />
              <p id="observedAt-hint" className="mt-2 text-muted-foreground">We filled in the current time. Please confirm or adjust it (within the last 3 hours, because older reports are no longer current).</p>
              {errorText('observedAt')}
            </CardContent>
          </Card>

          {/* PHOTO */}
          <Card>
            <CardContent>
              <Label htmlFor="photo" className="mb-2 text-lg font-bold"><Step n={4} />Photo (optional)</Label>
              <Input id="photo" ref={fileInputRef} type="file" accept={PHOTO_TYPES.join(',')} onChange={handlePhotoChange}
                aria-describedby="photo-hint photo-error" className="h-auto cursor-pointer py-2" />
              <p id="photo-hint" className="mt-2 text-muted-foreground">JPEG, PNG or WebP, up to 5 MB. Avoid including faces or number plates.</p>
              {photoPreview && (
                <div className="mt-3 flex items-start gap-3">
                  <img src={photoPreview} alt="Preview of the photo you selected" className="h-32 w-32 rounded-lg border object-cover" />
                  <Button type="button" variant="outline" size="sm" onClick={clearPhoto}>
                    <X className="h-4 w-4" aria-hidden="true" />
                    Remove photo
                  </Button>
                </div>
              )}
              {errorText('photo')}
            </CardContent>
          </Card>

          {/* DESCRIPTION */}
          <Card>
            <CardContent>
              <Label htmlFor="description" className="mb-2 text-lg font-bold"><Step n={5} />Notes (optional)</Label>
              <Textarea id="description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)}
                maxLength={DESCRIPTION_MAX + 50} aria-describedby="description-count description-error"
                placeholder="e.g. Road fully blocked near the bus stop" />
              <p id="description-count" className="mt-1 text-right text-sm text-muted-foreground">{description.length}/{DESCRIPTION_MAX}</p>
              {errorText('description')}
            </CardContent>
          </Card>

          {duplicate && (
            <Alert role="alert" className="border-amber-500/40 bg-amber-500/10">
              <AlertDescription className="text-amber-700 dark:text-amber-300">
                <p className="font-bold">Looks like you already reported this spot a few minutes ago.</p>
                <p className="mt-1">
                  {duplicate.existingId && <><Link className="underline" to={`/reports/${duplicate.existingId}`}>See that report</Link>. </>}
                  If conditions have changed or this is a different spot, you can still submit.
                </p>
                <Button type="button" onClick={() => send({ confirmDuplicate: true })} disabled={submitting} className="mt-2 bg-caution text-white hover:bg-caution/90">
                  Submit anyway
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {formError && (
            <Alert variant="destructive" role="alert">
              <AlertDescription className="text-red-600 dark:text-red-400">{formError}</AlertDescription>
            </Alert>
          )}

          {submitting && (
            <div>
              <label htmlFor="upload-progress" className="mb-1 block">{photo ? `Uploading… ${progress}%` : 'Submitting…'}</label>
              <progress id="upload-progress" max="100" value={photo ? progress : undefined} className="h-3 w-full accent-primary" />
            </div>
          )}

          <Button type="submit" size="lg" disabled={submitting} className="w-full">
            {submitting ? 'Submitting…' : 'Submit report'}
          </Button>
        </div>

      </form>
    </div>
  );
}
