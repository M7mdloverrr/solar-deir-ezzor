export function LogoMark({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <circle cx="32" cy="32" r="30" fill="#0b2d5b" />
      <g stroke="#f5b800" strokeWidth="3" strokeLinecap="round">
        {Array.from({ length: 12 }).map((_, i) => {
          const a = (i * Math.PI) / 6;
          return <line key={i} x1={32 + Math.cos(a) * 18} y1={32 + Math.sin(a) * 18} x2={32 + Math.cos(a) * 25} y2={32 + Math.sin(a) * 25} />;
        })}
      </g>
      <circle cx="32" cy="32" r="14" fill="#f5b800" />
      <path d="M35 19 L25 35 H31 L28 46 L39 29 H33 Z" fill="#1f8fe0" stroke="#0b2d5b" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}
