export function ScribeLogo() {
  return (
    <div class="flex items-center gap-2.5 group cursor-default select-none">
      <div class="relative w-9 h-9 flex items-center justify-center">
        <div class="absolute inset-0 bg-primary/20 blur-lg rounded-full group-hover:bg-primary/35 transition-all duration-500" />
        <svg viewBox="0 0 24 24" class="w-7 h-7 relative z-10" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path
            d="M7 19C7 20.1046 7.89543 21 9 21H17C18.1046 21 19 20.1046 19 19V6"
            stroke="currentColor"
            stroke-width="1.6"
            class="text-primary/80"
          />
          <path
            d="M5 5V18C5 19.1046 5.89543 20 7 20H15"
            stroke="currentColor"
            stroke-width="1.6"
            class="text-foreground/80"
          />
          <path
            d="M5 5C5 3.89543 5.89543 3 7 3H17C18.1046 3 19 3.89543 19 5V19"
            stroke="currentColor"
            stroke-width="1.6"
            class="text-primary"
          />
          <path d="M8 7H16M8 11H16M8 15H13" stroke="currentColor" stroke-width="1.2" class="text-primary/50" />
        </svg>
      </div>
      <span
        style={{ 'font-family': 'var(--font-display)' }}
        class="text-2xl tracking-wide flex items-baseline gap-0.5 pointer-events-none"
      >
        <span class="text-primary text-3xl font-bold">S</span>
        <span class="text-foreground">cribe</span>
      </span>
    </div>
  );
}
