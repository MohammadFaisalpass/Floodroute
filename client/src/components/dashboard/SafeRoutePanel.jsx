import { Link } from 'react-router-dom';
import { ArrowRight, Bike, Car, Footprints, Route as RouteIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const VEHICLES = [
  { key: 'walking', label: 'On foot', limitCm: 25, icon: Footprints },
  { key: 'rickshaw', label: 'Rickshaw', limitCm: 40, icon: Bike },
  { key: 'car', label: 'Car', limitCm: 30, icon: Car },
];

function getVehicleStatus(depthCm, limitCm) {
  if (depthCm <= limitCm * 0.6) {
    return { label: 'Passable', cls: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' };
  }
  if (depthCm <= limitCm) {
    return { label: 'Risky', cls: 'border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300' };
  }
  return { label: 'Not passable', cls: 'border-red-500/40 bg-red-500/15 text-red-700 dark:text-red-300' };
}

export function SafeRoutePanel({ route = null, onClear }) {
  return (
    <Card>
      <CardHeader className="p-4 pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <RouteIcon className="h-4 w-4 text-primary" aria-hidden="true" />
            Safe route
          </CardTitle>
          <Link to="/routes" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
            Open planner <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 p-4 pt-2">
        {!route ? (
          <div className="space-y-2.5 rounded-lg border border-dashed border-border p-3.5 text-xs text-muted-foreground">
            <p>Choose an origin and destination in Compare routes to compare risk-aware paths across Bangladesh.</p>
            <Button asChild size="sm" variant="outline" className="h-7 text-xs">
              <Link to="/routes">Compare route alternatives</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="space-y-2 text-xs">
              <p className="font-semibold text-foreground">
                Safest route: {route.safe?.km} km · {route.safe?.min} min
              </p>
              <p className="text-muted-foreground">
                {route.safe?.crossed
                  ? `Crosses ${route.safe.crossed} flooded area${route.safe.crossed === 1 ? '' : 's'}`
                  : 'Stays out of reported flooded areas'}
              </p>
            </div>

            <div className="border-t border-border pt-3">
              <p className="text-xs font-semibold text-foreground">Can you get through?</p>
              <p className="mb-2 text-[11px] text-muted-foreground">
                Deepest reported water: {route.maxDepthCm ?? 0} cm
              </p>
              <ul className="space-y-1.5">
                {VEHICLES.map(({ key, label, limitCm, icon: Icon }) => {
                  const status = getVehicleStatus(route.maxDepthCm ?? 0, limitCm);
                  return (
                    <li key={key} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        {label}
                      </span>
                      <Badge variant="outline" className={status.cls}>
                        {status.label}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            </div>

            {onClear && (
              <Button variant="outline" size="sm" className="w-full" onClick={onClear}>
                Clear route
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default SafeRoutePanel;
