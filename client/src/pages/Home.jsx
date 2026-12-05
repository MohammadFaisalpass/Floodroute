import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, ArrowUpRight, CloudRain, Compass, LayoutDashboard, LifeBuoy, Map as MapIcon,
  MapPin, Route as RouteIcon, ShieldCheck, SquarePen, TriangleAlert,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import DepthGauge from '../components/brand/DepthGauge.jsx';
import MapLibreCanvas from '../components/map/MapLibreCanvas.jsx';
import AnimatedCounter from '../components/dashboard/AnimatedCounter.jsx';
import Reveal from '../components/motion/Reveal.jsx';
import WaterScene from '../components/motion/WaterScene.jsx';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { useSpotlight } from '../hooks/useSpotlight.js';
import { fetchAreaForecast, fetchNearbyReports } from '../lib/api.js';
import { BANGLADESH_BOUNDS, BANGLADESH_DIVISIONS } from '../lib/bangladeshGeo.js';
import { DEPTH_META, DEPTH_ORDER } from '../lib/depth.js';
import { buildMarkerSvg } from '../lib/markerSvg.js';

const WORKSPACES = [
  {
    to: '/map',
    name: 'Live map',
    icon: MapIcon,
    text: 'Every active report on a map of Bangladesh. Filter by depth and by how recent it is.',
  },
  {
    to: '/routes',
    name: 'Compare routes',
    icon: RouteIcon,
    text: 'Pick a start and a destination. Route options are ranked by how much reported flooding they cross.',
  },
  {
    to: '/report',
    name: 'Report flooding',
    icon: SquarePen,
    text: 'Pin the spot, choose how deep the water is against your body, and add a photo.',
  },
  {
    to: '/dashboard',
    name: 'Dashboard',
    icon: LayoutDashboard,
    text: 'Report counts, the next 12 hours of rain and the newest deep-water reports in one view.',
  },
  {
    to: '/places',
    name: 'Places',
    icon: LifeBuoy,
    text: 'Browse divisions and districts and see which ones have rain on the way.',
  },
  {
    to: '/admin',
    name: 'Admin',
    icon: ShieldCheck,
    text: 'Check that the API is healthy and review the deepest hotspots.',
  },
];

const HERO_MARKERS = [
  { depth: 'ankle', left: '54%' },
  { depth: 'knee', left: '68%' },
  { depth: 'waist', left: '82%' },
];

function WorkspaceRow({ to, name, icon: Icon, text, index }) {
  const onMove = useSpotlight();
  return (
    <Reveal delay={Math.min(index, 3) * 70} className="border-b border-border first:border-t">
      <Link
        to={to}
        onPointerMove={onMove}
        className="fr-spot group grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-1 rounded-xl px-3 py-5 sm:grid-cols-[auto_minmax(0,16rem)_1fr_auto] sm:gap-x-6 sm:px-5"
      >
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-secondary text-primary transition-all duration-300 group-hover:-rotate-6 group-hover:bg-primary group-hover:text-primary-foreground">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="font-display text-xl font-semibold tracking-tight text-foreground sm:text-2xl">{name}</span>
        <span className="col-span-3 col-start-1 row-start-2 text-[15px] leading-relaxed text-muted-foreground sm:col-span-1 sm:col-start-3 sm:row-start-1 sm:max-w-[52ch]">
          {text}
        </span>
        <ArrowUpRight
          className="h-5 w-5 text-muted-foreground transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
          aria-hidden="true"
        />
      </Link>
    </Reveal>
  );
}

function Readout({ icon: Icon, value, decimals = 0, suffix = '', rawText, label, delay }) {
  return (
    <div className="fr-fade-in min-w-0 flex-1" style={{ '--i': delay }}>
      <p className="flex items-baseline gap-1 font-display text-3xl font-bold leading-none tabular-nums text-white sm:text-5xl">
        {rawText !== undefined ? rawText : <AnimatedCounter value={value} decimals={decimals} suffix={suffix} />}
      </p>
      <p className="mt-1.5 flex items-start gap-1.5 text-xs text-white/85 sm:items-center sm:text-sm">
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="leading-tight">{label}</span>
      </p>
    </div>
  );
}

export default function Home() {
  usePageTitle('');
  const [summary, setSummary] = useState({ active: 0, critical: 0, rain3h: null });
  const [flyTarget, setFlyTarget] = useState(null);
  const [activeDiv, setActiveDiv] = useState('dhaka');

  useEffect(() => {
    const controller = new AbortController();
    Promise.allSettled([
      fetchNearbyReports({ bounds: BANGLADESH_BOUNDS, statuses: ['active'], demo: 'include', limit: 200 }, controller.signal),
      fetchAreaForecast({ area: 'chattogram' }, controller.signal),
    ]).then(([repRes, fcRes]) => {
      const reports = repRes.status === 'fulfilled' ? repRes.value?.reports ?? [] : [];
      const critical = reports.filter((r) => r.depth_category === 'knee' || r.depth_category === 'waist').length;
      const rain3h =
        fcRes.status === 'fulfilled' && fcRes.value?.weather?.available
          ? fcRes.value.weather.summary.next_3h_mm
          : null;
      setSummary({ active: reports.length, critical, rain3h });
    });
    return () => controller.abort();
  }, []);

  const handleDivisionJump = (div) => {
    setActiveDiv(div.key);
    setFlyTarget({ latitude: div.lat, longitude: div.lng, zoom: div.zoom ?? 10, key: `${div.key}-${Date.now()}` });
  };

  // The waterline in the hero rises with the forecast rain for the next three hours.
  const waterLevel = summary.rain3h === null ? 0.45 : Math.min(0.9, 0.3 + (Math.min(summary.rain3h, 10) / 10) * 0.6);

  return (
    <div className="space-y-10">
      <WaterScene level={waterLevel} markers={HERO_MARKERS} className="rounded-3xl border border-border shadow-[var(--fr-card-shadow)]">
        <div className="relative px-6 pt-10 pb-[22rem] sm:px-10 sm:pt-14 sm:pb-[21rem]">
          <h1 className="font-display text-[2.6rem] font-extrabold leading-[1.02] tracking-[-0.03em] text-foreground sm:text-7xl lg:text-[5.5rem]">
            <span className="fr-rise-line"><span style={{ '--i': 0 }}>Is your road</span></span>
            <span className="fr-rise-line"><span style={{ '--i': 1 }}>under water?</span></span>
          </h1>
          <p lang="bn" className="fr-fade-in mt-3 text-lg font-medium text-primary sm:text-xl" style={{ '--i': 2 }}>
            আপনার রাস্তা কি পানির নিচে?
          </p>
          <p className="fr-fade-in mt-4 max-w-[46ch] text-base leading-relaxed text-foreground/80 sm:text-lg" style={{ '--i': 3 }}>
            Flooded roads reported by people nearby, across Bangladesh. Check your road before you leave, then tell others what you see.
          </p>
          <div className="fr-fade-in mt-7 flex flex-wrap gap-3" style={{ '--i': 4 }}>
            <Button asChild size="lg" className="h-12 rounded-xl px-6 text-base">
              <Link to="/map">
                <MapIcon className="!size-5" aria-hidden="true" />
                Open the live map
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12 rounded-xl bg-card/70 px-6 text-base backdrop-blur-sm">
              <Link to="/routes">
                <RouteIcon className="!size-5" aria-hidden="true" />
                Compare routes
              </Link>
            </Button>
          </div>

          <div className="absolute inset-x-0 bottom-0 flex gap-4 px-6 pb-6 sm:gap-10 sm:px-10 sm:pb-8">
            <Readout icon={Activity} value={summary.active} label="reports live now" delay={5} />
            <Readout icon={TriangleAlert} value={summary.critical} label="knee deep or worse" delay={6} />
            <Readout
              icon={CloudRain}
              value={summary.rain3h ?? 0}
              decimals={1}
              suffix=" mm"
              rawText={summary.rain3h !== null ? undefined : '–'}
              label="rain in the next 3 hours"
              delay={7}
            />
          </div>
        </div>
      </WaterScene>

      <Reveal>
        <div className="grid items-start gap-5 lg:grid-cols-12">
          <Card className="overflow-hidden lg:col-span-7">
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 font-display text-xl font-semibold">
                    <Compass className="h-5 w-5 text-primary" aria-hidden="true" />
                    Fly to a division
                  </CardTitle>
                  <CardDescription className="mt-1">
                    Pick a division and the map flies there. Open the full map for filters and the report list.
                  </CardDescription>
                </div>
                <Link to="/map" className="group inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
                  Full-screen map
                  <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </Link>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Jump to Bangladesh division">
                {BANGLADESH_DIVISIONS.map((div) => (
                  <Button
                    key={div.key}
                    type="button"
                    size="sm"
                    variant={activeDiv === div.key ? 'default' : 'outline'}
                    className="h-7 rounded-full px-3 text-xs"
                    onClick={() => handleDivisionJump(div)}
                  >
                    <MapPin className="mr-1 h-3 w-3" aria-hidden="true" />
                    {div.name}
                  </Button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="p-3 pt-0">
              <div className="h-[320px] w-full overflow-hidden rounded-xl border border-border sm:h-[380px]">
                <MapLibreCanvas flyTarget={flyTarget} initialPitch={42} ariaLabel="Bangladesh 3D preview map" />
              </div>
            </CardContent>
          </Card>

          <div className="space-y-4 lg:col-span-5">
            <Card className="overflow-hidden border-0 !bg-navy fr-contours text-white">
              <CardContent className="p-5">
                <DepthGauge tone="dark" autoplay decorative className="mx-auto max-w-[15rem]" />
                <p className="mt-3 text-center text-sm text-slate-300">
                  Depth is measured against the body: ankle, knee, waist.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="font-display text-lg font-semibold">How deep is it?</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-2">
                {DEPTH_ORDER.map((depth) => (
                  <div key={depth} className="flex items-center gap-2.5 rounded-xl bg-secondary/60 p-2.5">
                    <span
                      aria-hidden="true"
                      className="inline-flex shrink-0"
                      dangerouslySetInnerHTML={{ __html: buildMarkerSvg({ depth, size: 28 }) }}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{DEPTH_META[depth].label}</p>
                      <p className="truncate text-xs text-muted-foreground">{DEPTH_META[depth].hint}</p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Alert role="note" className="border-amber-500/40 bg-amber-500/10">
              <TriangleAlert className="h-4 w-4 text-amber-500" aria-hidden="true" />
              <AlertTitle className="text-sm font-bold">Reports and estimates only</AlertTitle>
              <AlertDescription className="text-sm text-muted-foreground">
                FloodRoute does not guarantee that any road or route is safe or dry, and does not contact emergency services.
              </AlertDescription>
            </Alert>
          </div>
        </div>
      </Reveal>

      <section aria-labelledby="workspaces-title" className="pb-4">
        <Reveal>
          <h2 id="workspaces-title" className="mb-4 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            What do you want to do?
          </h2>
        </Reveal>
        <div>
          {WORKSPACES.map((w, i) => (
            <WorkspaceRow key={w.to} index={i} {...w} />
          ))}
        </div>
      </section>
    </div>
  );
}
