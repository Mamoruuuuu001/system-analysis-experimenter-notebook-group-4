import * as React from 'react'
import * as D from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

export const Dialog = D.Root
export const DialogTrigger = D.Trigger
export const DialogClose = D.Close

export function DialogContent({
  className, children, title, description, side = 'center', ...props
}: React.ComponentProps<typeof D.Content> & { title: string; description?: string; side?: 'center' | 'left' | 'bottom' | 'right' }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-gray-900/40 backdrop-blur-[1px] data-[state=open]:animate-fade-in" />
      <D.Content
        className={cn(
          'fixed z-50 flex flex-col bg-card shadow-xl focus:outline-none',
          side === 'center' &&
            'inset-x-0 bottom-0 max-h-[92dvh] rounded-t-2xl data-[state=open]:animate-slide-in-bottom sm:inset-auto sm:left-1/2 sm:top-1/2 sm:max-h-[88dvh] sm:w-[calc(100%-2rem)] sm:max-w-2xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:data-[state=open]:animate-fade-in',
          side === 'left' && 'inset-y-0 left-0 w-[86vw] max-w-xs data-[state=open]:animate-slide-in-left',
          side === 'right' && 'inset-y-0 right-0 w-full max-w-md',
          side === 'bottom' && 'inset-x-0 bottom-0 max-h-[88dvh] rounded-t-2xl data-[state=open]:animate-slide-in-bottom',
          className,
        )}
        {...props}
      >
        <div className={cn('flex items-start justify-between gap-4 border-b px-5 py-4', side === 'left' && 'sr-only')}>
          <div className="min-w-0">
            <D.Title className="text-lg font-semibold tracking-tight">{title}</D.Title>
            {description ? (
              <D.Description className="mt-0.5 text-sm text-muted-foreground">{description}</D.Description>
            ) : (
              <D.Description className="sr-only">{title}</D.Description>
            )}
          </div>
          <D.Close className="-mr-1 rounded-md p-1.5 text-primary hover:bg-muted" aria-label="Close">
            <X className="size-5" />
          </D.Close>
        </div>
        {children}
      </D.Content>
    </D.Portal>
  )
}

export function DialogBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('min-h-0 flex-1 overflow-y-auto px-5 py-4', className)} {...props} />
}
export function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('safe-bottom flex flex-col-reverse gap-2 border-t px-5 py-3 sm:flex-row sm:justify-end', className)} {...props} />
}
