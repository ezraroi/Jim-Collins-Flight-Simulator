export function PulsingDots() {
  return (
    <div aria-hidden className="flex justify-center gap-2">
      {["[animation-delay:0ms]", "[animation-delay:200ms]", "[animation-delay:400ms]"].map((delay) => (
        <span
          key={delay}
          className={`size-2 animate-pulse rounded-full bg-muted-foreground/60 motion-reduce:animate-none ${delay}`}
        />
      ))}
    </div>
  );
}
