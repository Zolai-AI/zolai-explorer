import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { Button } from '../components/ui/button'
import { PageHeader } from '../components/PageHeader'
import { DASHBOARD_PATH } from '../lib/routes'

export function NotFound() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
      <Compass className="size-8 text-muted-foreground/60" aria-hidden />
      <PageHeader
        title="Route not found"
        description="That path is not part of Zolai Studio. Use the sidebar, or go back to the dashboard."
        className="items-center text-center sm:flex-col sm:items-center"
      />
      <Button asChild className="mt-1 h-10">
        <Link to={DASHBOARD_PATH}>Dashboard</Link>
      </Button>
    </div>
  )
}
