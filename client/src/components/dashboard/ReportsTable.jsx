import { Link } from 'react-router-dom';
import { Ellipsis, ExternalLink, MapPin } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { CONFIDENCE_LABELS, formatAge, FRESHNESS_LABELS, isLiveStatus, STATUS_LABELS } from '@/lib/depth.js';
import { describeArea } from '@/lib/areas.js';
import { bySeverityThenAge } from '@/lib/severity.js';
import DepthBadge from './DepthBadge.jsx';

const MAX_ROWS = 50;

/** Text/table version of the reports in the map view: worst first, newest first. */
export default function ReportsTable({ reports, selectedId, onShowOnMap, pending }) {
  const rows = [...reports].sort(bySeverityThenAge).slice(0, MAX_ROWS);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Reports in this view</CardTitle>
        <CardDescription>
          Community observations, worst first. Areas are the nearest pilot centre and are approximate.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-0 sm:px-6">
        {pending ? (
          <div className="space-y-2 px-6 sm:px-0">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Depth</TableHead>
                <TableHead className="hidden sm:table-cell">Where</TableHead>
                <TableHead>Observed</TableHead>
                <TableHead className="hidden lg:table-cell">Freshness</TableHead>
                <TableHead className="hidden xl:table-cell">Confidence</TableHead>
                <TableHead className="w-12">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    No reports in this view and time window. The public dashboard keeps only the last 24 hours of observations so old conditions are not mistaken for current flooding. Older records remain available in the Admin moderation queue.
                  </TableCell>
                </TableRow>
              )}
              {rows.map((r) => (
                <TableRow key={r.id} data-state={r.id === selectedId ? 'selected' : undefined}>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <DepthBadge report={r} />
                      {r.is_demo && <Badge variant="outline" className="border-dashed border-ink font-bold">DEMO</Badge>}
                      {!isLiveStatus(r.status) && <Badge variant="secondary">{STATUS_LABELS[r.status] ?? r.status}</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">{describeArea(r.latitude, r.longitude)}</TableCell>
                  <TableCell className="whitespace-nowrap">{formatAge(r.age_minutes)}</TableCell>
                  <TableCell className="hidden lg:table-cell">{FRESHNESS_LABELS[r.freshness] ?? r.freshness}</TableCell>
                  <TableCell className="hidden xl:table-cell">{CONFIDENCE_LABELS[r.confidence] ?? 'Unverified community report'}</TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" aria-label={`Actions for ${describeArea(r.latitude, r.longitude)}, ${formatAge(r.age_minutes)}`}>
                          <Ellipsis className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => onShowOnMap(r)}>
                          <MapPin className="h-4 w-4" aria-hidden="true" />
                          Show on map
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link to={`/reports/${r.id}`}>
                            <ExternalLink className="h-4 w-4" aria-hidden="true" />
                            Open full report
                          </Link>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {reports.length > MAX_ROWS && (
          <p className="px-6 pt-3 text-sm text-muted-foreground sm:px-0">
            Showing the {MAX_ROWS} most severe of {reports.length} reports. Zoom the map in to narrow the list.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
