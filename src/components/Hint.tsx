import type { JSX, ReactNode } from 'react'
import { Info } from 'lucide-react'
import { Button } from './ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './ui/tooltip'

/**
 * Keyboard- and touch-reachable detail. Native `title=` is banned here
 * (WCAG 1.4.13); extra explanation lives in this control instead of a
 * paragraph that crowds the page.
 */
export function Hint({
  label,
  children,
}: {
  label: string
  children: ReactNode
}): JSX.Element {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 shrink-0 text-muted-foreground max-lg:size-10"
            aria-label={label}
          >
            <Info className="size-4" aria-hidden />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="block max-w-xs whitespace-normal text-pretty">
          {children}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
