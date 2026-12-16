export function PagePulseMark({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Left spine / page */}
      <path
        d="M6 7.5C6 6.67157 6.67157 6 7.5 6H15.5C16.3284 6 17 6.67157 17 7.5V28.5C17 29.3284 16.3284 30 15.5 30H9.5C7.567 30 6 28.433 6 26.5V7.5Z"
        fill="currentColor"
      />
      {/* Right geometric P / curved page arc */}
      <path
        d="M19 6H22.5C27.7467 6 32 10.2533 32 15.5C32 20.7467 27.7467 25 22.5 25H19V6Z"
        fill="currentColor"
        fillOpacity="0.88"
      />
      {/* Subtle pulse cut */}
      <circle cx="23.5" cy="15.5" r="3" fill="var(--pp-sidebar-bg, #0A0A0A)" />
    </svg>
  );
}
