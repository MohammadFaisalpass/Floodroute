import { TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function ErrorState({ title = 'Something went wrong', message, onRetry }) {
  return (
    <div role="alert" className="flex gap-3 rounded-xl border border-flooded/40 bg-red-50 p-4">
      <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-flooded" aria-hidden="true" />
      <div>
        <p className="font-bold text-flooded">{title}</p>
        {message && <p className="mt-1 text-ink/80">{message}</p>}
        {onRetry && (
          <Button type="button" onClick={onRetry} className="mt-3">
            Try again
          </Button>
        )}
      </div>
    </div>
  );
}
