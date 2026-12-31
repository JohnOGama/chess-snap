/** A round initial for a player, its colour picked from the name so it stays the same. */
export default function Who({ name, className }: { name: string | null; className?: string }) {
  const hue = [...(name ?? '?')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  return (
    <span className={`who${className ? ` ${className}` : ''}`} style={{ '--hue': hue } as React.CSSProperties} aria-hidden>
      {name ? name[0].toUpperCase() : '?'}
    </span>
  );
}
