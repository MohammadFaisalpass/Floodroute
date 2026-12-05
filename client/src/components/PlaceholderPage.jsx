import { Hammer } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { usePageTitle } from '../hooks/usePageTitle.js';
import PageHeader from './shell/PageHeader.jsx';

/** Shared shell for pages that are not built yet. */
export default function PlaceholderPage({ title, description, children }) {
  usePageTitle(title);

  return (
    <div className="space-y-6">
      <PageHeader title={title} description={description} />
      <Card className="max-w-2xl border-dashed">
        <CardContent className="flex items-start gap-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
            <Hammer className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="flex items-center gap-2 font-bold">
              Not available yet <Badge variant="secondary">Later phase</Badge>
            </p>
            <p className="mt-1 text-ink/80">This page is a placeholder. The feature is built in a later phase.</p>
            {children}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
