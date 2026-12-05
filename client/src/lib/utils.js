import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Merge Tailwind class names (used by every shadcn/ui component). */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
