import { AlertTriangle, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function DepartureSuggestion({ suggestion, loading = false }) {
  if (loading) {
    return (
      <Card>
        <CardContent className="p-4">
          <p role="status" className="text-sm text-muted-foreground">
            Evaluating departure windows…
          </p>
        </CardContent>
      </Card>
    );
  }

  if (!suggestion) return null;

  const hasSuggestion = suggestion.status === 'suggested' && suggestion.suggested_window;

  return (
    <Card>
      <CardHeader className="p-4 pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-foreground">
            <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
            Departure window estimate
          </CardTitle>
          <Badge variant="outline" className="border-border bg-secondary text-foreground">
            {hasSuggestion ? `Confidence: ${suggestion.confidence}` : 'Not enough data'}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 p-4 pt-2 text-sm">
        {hasSuggestion ? (
          <div className="rounded-lg border border-primary/40 bg-primary/10 p-3">
            <p className="font-semibold text-primary">
              Suggested window: {suggestion.suggested_window.label}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Forecast rainfall in this window: {suggestion.suggested_window.forecast_rain_mm} mm
            </p>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-border bg-secondary/40 p-3">
            <p className="font-semibold text-foreground">Not enough data for a departure suggestion</p>
          </div>
        )}

        <p className="text-xs text-muted-foreground">{suggestion.explanation}</p>

        <p role="note" className="flex items-start gap-1.5 rounded-md border border-amber-500/40 bg-amber-950/40 p-2.5 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
          <span>
            <span className="font-semibold">Estimate, not a guarantee:</span>{' '}
            {suggestion.disclaimer ||
              'Forecasts and community reports cannot guarantee a clear or dry road.'}
          </span>
        </p>
      </CardContent>
    </Card>
  );
}
