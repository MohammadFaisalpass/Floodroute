import { useLocation } from 'react-router-dom';

/** Re-mounts on every navigation so the CSS sweep plays once per route change. */
export default function RouteTide() {
  const { pathname } = useLocation();
  return <span key={pathname} className="fr-tide" aria-hidden="true" />;
}
