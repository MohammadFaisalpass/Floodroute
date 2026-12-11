import { useEffect, useState } from 'react';
import { CloudOff, Wifi } from 'lucide-react';

/**
 * An offline warning, not a promise of offline routing. Dynamic flood data and
 * routing stay unavailable until a fresh network response is received.
 */
export default function OfflineStatus() {
  const [online, setOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (online) return null;

  return (
    <div role="alert" className="sticky top-0 z-[100] flex items-center gap-2 border-b border-amber-500/50 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-900 dark:text-amber-100">
      <CloudOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>OFFLINE — showing the app shell only. Flood reports and route estimates may be unavailable or outdated. Do not rely on FloodRoute for live-safe routing.</span>
    </div>
  );
}
