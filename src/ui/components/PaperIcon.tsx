/** Pixel icon for a hidden/found paper (replaces the cheap ✉). Takes its colour from the text. */
export function PaperIcon({ size = 14 }: { size?: number }) {
  return (
    <svg class="paper-icon" width={size} height={size} viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">
      <path fill="currentColor" d="M2 0h6v1h1v1h1v1h1v9H2z" />
      <path fill="#0b0a14" d="M3 1h5v3h3v7H3z" />
      <path fill="currentColor" d="M8 1h1v1h1v1h1v1H8z" opacity=".55" />
      <path fill="currentColor" d="M4 6h5v1H4zM4 8h5v1H4zM4 10h3v1H4z" />
    </svg>
  );
}
