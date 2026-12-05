import { CircleHelp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import MapLegend from '../MapLegend.jsx';

/** Opens the existing map legend in a dialog. */
export default function LegendDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">
          <CircleHelp className="h-4 w-4" aria-hidden="true" />
          Map legend
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>How to read the map</DialogTitle>
          <DialogDescription>Every marker has a shape, a letter and a label, so colour is never the only clue.</DialogDescription>
        </DialogHeader>
        <MapLegend />
      </DialogContent>
    </Dialog>
  );
}
