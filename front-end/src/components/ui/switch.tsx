import { cn } from '@/lib/utils'

export function Switch({ checked, onCheckedChange, disabled, className, ...aria }: {
  checked: boolean; onCheckedChange: (v: boolean) => void; disabled?: boolean; className?: string
  'aria-label'?: string; 'aria-labelledby'?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50',
        checked ? 'bg-primary' : 'bg-slate-300',
        className,
      )}
      {...aria}
    >
      <span className={cn('inline-block size-5 rounded-full bg-[#fff] shadow transition-transform', checked ? 'translate-x-[22px]' : 'translate-x-0.5')} />
    </button>
  )
}
