import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DEPTH_META, DEPTH_ORDER } from '@/lib/depth.js';

const DEMO_LABEL = { include: 'Demo data shown', exclude: 'Demo data hidden', only: 'Demo data only' };

/** filters = { depths: string[], statusMode: 'active' | 'history', demo: 'include' | 'exclude' | 'only' } (same shape as the Map page). */
export default function DashboardFilters({ filters, onChange }) {
  const toggleDepth = (depth, on) =>
    onChange({ ...filters, depths: on ? [...filters.depths, depth] : filters.depths.filter((d) => d !== depth) });

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Report filters">
      <Tabs value={filters.statusMode} onValueChange={(statusMode) => onChange({ ...filters, statusMode })}>
        <TabsList aria-label="Which reports to show">
          <TabsTrigger value="active">Active</TabsTrigger>
          <TabsTrigger value="history">History (24 h)</TabsTrigger>
        </TabsList>
      </Tabs>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline">
            Water depth ({filters.depths.length} of {DEPTH_ORDER.length})
            <ChevronDown className="ml-1 h-4 w-4" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuLabel>Show reports with depth</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {DEPTH_ORDER.map((depth) => (
            <DropdownMenuCheckboxItem
              key={depth}
              checked={filters.depths.includes(depth)}
              onCheckedChange={(on) => toggleDepth(depth, on)}
              onSelect={(e) => e.preventDefault()}
            >
              {DEPTH_META[depth].label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline">
            {DEMO_LABEL[filters.demo]}
            <ChevronDown className="ml-1 h-4 w-4" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuRadioGroup value={filters.demo} onValueChange={(demo) => onChange({ ...filters, demo })}>
            <DropdownMenuRadioItem value="include">Show demo reports</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="exclude">Hide demo reports</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="only">Only demo reports</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
