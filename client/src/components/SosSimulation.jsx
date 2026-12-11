import { useState } from 'react';
import { AlertTriangle, MapPin, Send } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '../lib/supabaseClient.js';
import { simulateSos } from '../lib/api.js';

export default function SosSimulation() {
  const [location, setLocation] = useState(null);
  const [message, setMessage] = useState('This is a FloodRoute SOS demonstration.');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  function locate() {
    setError('');
    if (!navigator.geolocation) return setError('Location is not available in this browser.');
    navigator.geolocation.getCurrentPosition(
      (position) => setLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
      () => setError('Location permission was not granted. No location was sent.'),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  }

  async function sendDemo() {
    setError(''); setResult(null);
    if (!location) return setError('Choose a location first.');
    if (!supabase) return setError('Sign-in is unavailable because authentication is not configured.');
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return setError('Sign in to save a private simulation event.');
    setBusy(true);
    try {
      const response = await simulateSos({ accessToken: token, ...location, message });
      setResult(response);
    } catch (err) { setError(err.message || 'Simulation failed.'); }
    finally { setBusy(false); }
  }

  return (
    <Card className="border-amber-500/40">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-amber-500" /> SOS demonstration</CardTitle>
        <CardDescription>Preview and save a private demo event. This is not an emergency dispatch service.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Alert className="border-amber-500/50 bg-amber-500/10">
          <AlertDescription className="font-semibold">SIMULATION - no emergency message sent. No emergency service was contacted. No email or SMS will be sent.</AlertDescription>
        </Alert>
        <Button type="button" variant="outline" onClick={locate}><MapPin className="mr-2 h-4 w-4" />Use my location</Button>
        {location && <p className="font-mono text-xs text-muted-foreground">{location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}</p>}
        <Textarea value={message} maxLength={500} onChange={(event) => setMessage(event.target.value)} aria-label="SOS demo message preview" />
        <Button type="button" onClick={sendDemo} disabled={busy || !location || !message.trim()}><Send className="mr-2 h-4 w-4" />{busy ? 'Saving demo…' : 'Run SOS simulation'}</Button>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {result && <Alert role="status"><AlertDescription><strong>SIMULATION SAVED.</strong> Status: {result.event?.simulated_status}. No message was sent.</AlertDescription></Alert>}
      </CardContent>
    </Card>
  );
}
