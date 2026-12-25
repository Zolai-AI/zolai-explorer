import type { JSX, ReactNode } from 'react'
import { Hint } from './Hint'
import { cn } from '../lib/utils'

/**
 * The page's single heading plus its supporting lines.
 *
 * One component so every route titles itself the same way — the heading face
 * (`cn-font-heading`), one `<h1>` per page, and the actions that belong to the
 * page rather than to a panel. Extra detail goes in `hint`, not a second
 * paragraph.
 */
export function PageHeader({
  title,
  description,
  hint,
  icon,
  actions,
  meta,
  heading = 'h1',
  className,
}: {
  title: ReactNode
  description?: ReactNode
  hint?: ReactNode
  icon?: ReactNode
  actions?: ReactNode
  meta?: ReactNode
  heading?: 'h1' | 'h2'
  className?: string
}): JSX.Element {
  const Heading = heading
  return (
    <header
      className={cn(
        'flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between',
        className,
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1">
          <Heading className="cn-font-heading flex flex-wrap items-center gap-2 text-xl font-semibold tracking-tight sm:text-2xl">
            {icon && (
              <span aria-hidden className="text-primary">
                {icon}
              </span>
            )}
            {title}
          </Heading>
          {hint ? (
            <Hint label={`About ${typeof title === 'string' ? title : 'this page'}`}>{hint}</Hint>
          ) : null}
        </div>
        {description !== undefined && description !== null ? (
          <p className="mt-1 max-w-prose text-pretty text-sm text-muted-foreground">{description}</p>
        ) : null}
        {meta !== undefined && meta !== null ? (
          <div className="mt-1 text-xs text-muted-foreground">{meta}</div>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  )
}
