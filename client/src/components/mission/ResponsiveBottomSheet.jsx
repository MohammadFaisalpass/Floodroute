import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';

/**
 * Reusable responsive bottom/side sheet for mobile & tablet Mission Control drawers.
 */
export default function ResponsiveBottomSheet({
  open,
  onOpenChange,
  title,
  side = 'bottom',
  children,
  className = 'max-h-[78vh] overflow-y-auto',
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={side} className={className}>
        {title && (
          <SheetHeader>
            <SheetTitle>{title}</SheetTitle>
          </SheetHeader>
        )}
        <div className="mt-3">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
