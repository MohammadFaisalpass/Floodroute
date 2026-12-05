import { cn } from '@/lib/utils';
import { useInView } from '../../hooks/useInView.js';

/** Fades and lifts its children into place the first time they scroll into view. */
export default function Reveal({ as: Tag = 'div', delay = 0, className, style, children, ...rest }) {
  const [ref, inView] = useInView();
  return (
    <Tag
      ref={ref}
      className={cn('fr-reveal', inView && 'is-in', className)}
      style={{ '--d': `${delay}ms`, ...style }}
      {...rest}
    >
      {children}
    </Tag>
  );
}
