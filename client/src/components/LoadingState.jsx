export default function LoadingState({ label = 'Loading...' }) {
  return (
    <div role="status" aria-live="polite" className="flex items-center gap-3 text-ink/80">
      <svg
        className="h-5 w-5 animate-spin text-tide motion-reduce:animate-none"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" />
        <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <span>{label}</span>
    </div>
  );
}
