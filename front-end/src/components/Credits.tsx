const CREDITS = 'Supervisor: Prof. Loke Kar Seng · Made by Group 4: Nickholas · Agnes S. · Jeffry · Calvin · Surya Kumara'

/** Small scrolling line with the supervisor and team (pauses on hover; static with reduced motion). */
export function Credits() {
  return (
    <div className="en-marquee mt-4 max-w-2xl overflow-hidden rounded-full border bg-muted/60 py-1.5 text-[13px] text-muted-foreground">
      <span className="sr-only">{CREDITS}</span>
      <div className="en-marquee-track flex w-max" aria-hidden>
        {[0, 1].map((i) => (
          <span key={i} className="whitespace-nowrap pl-6 pr-10">{CREDITS}</span>
        ))}
      </div>
    </div>
  )
}
