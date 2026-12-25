/** The tick a teacher draws, drawn as the answer turns out right. */
export function Tick() {
  return (
    <svg viewBox="0 0 32 28" aria-hidden className="tick h-6" fill="none" stroke="currentColor" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round">
      <path pathLength={1} d="M3 15 Q8 18 11 25 Q17 10 29 3" />
    </svg>
  );
}
