import { Link } from 'react-router-dom';
import { Map as MapIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import WaterScene from '../components/motion/WaterScene.jsx';
import { usePageTitle } from '../hooks/usePageTitle.js';

export default function NotFoundPage() {
  usePageTitle('Page not found');

  return (
    <WaterScene level={0.85} className="rounded-3xl border border-border" innerClassName="px-6 pt-12 pb-[24rem] sm:px-10 sm:pt-16">
      <h1 className="font-display text-5xl font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-7xl">Page not found</h1>
      <p className="mt-4 max-w-[44ch] text-lg leading-relaxed text-foreground/80">
        That address does not match any page in FloodRoute. It may have moved, or the link may have a typo.
      </p>
      <div className="mt-7 flex flex-wrap gap-3">
        <Button asChild size="lg" className="h-12 rounded-xl px-6 text-base">
          <Link to="/">Go to the home page</Link>
        </Button>
        <Button asChild size="lg" variant="outline" className="h-12 rounded-xl bg-card/70 px-6 text-base backdrop-blur-sm">
          <Link to="/map">
            <MapIcon className="!size-5" aria-hidden="true" />
            Open the live map
          </Link>
        </Button>
      </div>
    </WaterScene>
  );
}
