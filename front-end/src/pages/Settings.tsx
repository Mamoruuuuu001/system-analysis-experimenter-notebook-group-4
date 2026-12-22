import { Check } from 'lucide-react'
import { ACCENTS, accentHsl, hslToHex, useAppearance, type ColorMode } from '@/lib/theme'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'

/** There are no accounts (no login), so Settings only holds the look of the app on this device. */
export default function Settings() {
  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <p className="mt-1 text-sm text-muted-foreground">Appearance of the notebook on this device</p>
      <div className="mt-5">
        <AppearanceTab />
      </div>
    </div>
  )
}

/* ---------------- Appearance ---------------- */

function AppearanceTab() {
  const { accent, mode, highContrast, set } = useAppearance()
  const hex = (id: (typeof ACCENTS)[number]['id']) => { const c = accentHsl(id, false, false); return hslToHex(c.h, c.s, c.l) }
  const modes: { id: ColorMode; label: string }[] = [{ id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }, { id: 'auto', label: 'Auto' }]
  return (
    <Card>
      <CardHeader className="flex-col items-start gap-0.5">
        <CardTitle>Appearance</CardTitle>
        <p className="text-xs text-muted-foreground">Saved on this device.</p>
      </CardHeader>
      <CardContent className="divide-y pt-2">
        <div className="flex flex-col gap-3 pb-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-medium">Theme color</p>
            <p className="text-sm text-muted-foreground">Choose a preferred colour for buttons, links and highlights.</p>
          </div>
          <div role="radiogroup" aria-label="Theme color" className="flex flex-wrap gap-2.5">
            {ACCENTS.map((a) => (
              <button
                key={a.id}
                role="radio"
                aria-checked={accent === a.id}
                aria-label={a.label}
                title={a.label}
                onClick={() => set({ accent: a.id })}
                className={cn('grid size-8 place-items-center rounded-full ring-offset-2 ring-offset-card transition hover:scale-110', accent === a.id && 'ring-2')}
                style={{ background: hex(a.id), ['--tw-ring-color' as string]: hex(a.id) }}
              >
                {accent === a.id && <Check className="size-4 text-white" strokeWidth={3} />}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-4 py-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="lg:max-w-[260px]">
            <p className="font-medium">Color mode</p>
            <p className="text-sm text-muted-foreground">Choose light or dark mode, or follow your system setting automatically.</p>
          </div>
          <div role="radiogroup" aria-label="Color mode" className="grid grid-cols-3 gap-3 sm:gap-4">
            {modes.map((m) => (
              <button key={m.id} role="radio" aria-checked={mode === m.id} onClick={() => set({ mode: m.id })} className="group flex flex-col items-center gap-2">
                <span className={cn('block w-full max-w-[180px] overflow-hidden rounded-xl border-2 p-0.5 transition', mode === m.id ? 'border-primary' : 'border-transparent group-hover:border-border')}>
                  <ModePreview mode={m.id} />
                </span>
                <span className={cn('text-sm', mode === m.id ? 'font-semibold' : 'text-muted-foreground')}>{m.label}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between gap-4 pt-5">
          <div>
            <p id="hc-label" className="font-medium">High contrast mode</p>
            <p className="text-sm text-muted-foreground">Stronger text and borders for increased accessibility.</p>
          </div>
          <Switch aria-labelledby="hc-label" checked={highContrast} onCheckedChange={(v) => set({ highContrast: v })} />
        </div>
      </CardContent>
    </Card>
  )
}

/** Mini app window used as the colour-mode swatch. */
function ModePreview({ mode }: { mode: ColorMode }) {
  const half = (dark: boolean) => {
    const c = dark
      ? { frame: '#2b2d31', side: '#1f2023', panel: '#0f1012', bar: '#3a3c41' }
      : { frame: '#e6e7ea', side: '#f4f5f7', panel: '#fafafa', bar: '#dcdee2' }
    return (
      <svg viewBox="0 0 160 90" className="block size-full" aria-hidden>
        <rect width="160" height="90" fill={c.frame} />
        <rect x="4" y="8" width="152" height="82" rx="6" fill={c.side} />
        <rect x="12" y="18" width="12" height="12" rx="3" fill="hsl(var(--primary))" />
        <rect x="12" y="36" width="12" height="12" rx="3" fill={c.bar} />
        <rect x="12" y="54" width="12" height="12" rx="3" fill={c.bar} />
        <rect x="32" y="14" width="124" height="76" rx="6" fill={c.panel} />
        <rect x="42" y="24" width="22" height="6" rx="3" fill={c.bar} />
        <rect x="42" y="36" width="30" height="6" rx="3" fill={c.bar} />
        <rect x="76" y="36" width="22" height="6" rx="3" fill="hsl(var(--primary))" />
        <circle cx="45" cy="54" r="3" fill="hsl(var(--primary))" />
        <rect x="52" y="51" width="34" height="6" rx="3" fill={c.bar} />
      </svg>
    )
  }
  if (mode !== 'auto') return <span className="block aspect-[16/9] overflow-hidden rounded-[10px]">{half(mode === 'dark')}</span>
  return (
    <span className="relative block aspect-[16/9] overflow-hidden rounded-[10px]">
      {half(false)}
      <span className="absolute inset-y-0 right-0 w-1/2 overflow-hidden"><span className="absolute inset-y-0 right-0 block w-[200%]">{half(true)}</span></span>
    </span>
  )
}
