'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useStats } from '@/hooks/use-stats'
import {
  FileText,
  BarChart3,
  Settings,
  Feather,
  ChevronLeft,
  ChevronRight,
  Plus,
  Home
} from 'lucide-react'

interface SidebarProps {
  collapsed: boolean
  onToggle: () => void
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const pathname = usePathname()
  const { data: stats } = useStats()

  // Projects badge reflects the real project count from the API.
  const projectsBadge = stats && stats.totalProjects > 0 ? String(stats.totalProjects) : null

  const navigation = [
    { name: 'Dashboard', href: '/dashboard', icon: Home, badge: null as string | null },
    { name: 'Projects', href: '/dashboard/project', icon: FileText, badge: projectsBadge },
    // { name: 'Analytics', href: '/dashboard/analytics', icon: BarChart3, badge: null as string | null },
    { name: 'Settings', href: '/dashboard/settings', icon: Settings, badge: null as string | null },
  ]

  return (
    <div
      className={cn(
        'fixed left-0 top-0 h-full bg-card/80 backdrop-blur-xl border-r border-border/50 z-50 flex flex-col transition-[width] duration-200 ease-out',
        collapsed ? 'w-20' : 'w-64'
      )}
    >
      {/* Header with Logo */}
      <div className="flex items-center justify-between p-5 border-b border-border/50">
        {!collapsed && (
          <div className="flex items-center gap-3 min-w-0">
            <Feather className="h-7 w-7 text-primary shrink-0" />
            <div className="min-w-0">
              <h1 className="text-xl font-bold tracking-tight truncate">Storix</h1>
            </div>
          </div>
        )}

        <Button
          variant="ghost"
          size="icon"
          onClick={onToggle}
          className="h-9 w-9 shrink-0"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </Button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 flex flex-col gap-1 overflow-y-auto">
        {navigation.map((item) => {
          const isActive = pathname === item.href
          const Icon = item.icon

          return (
            <Link key={item.name} href={item.href}>
              <Button
                variant="ghost"
                className={cn(
                  'w-full justify-start gap-3 relative',
                  collapsed ? 'px-0 justify-center' : 'px-4',
                  isActive
                    ? 'bg-secondary text-primary font-medium'
                    : 'text-muted-foreground hover:text-foreground hover:translate-x-0.5'
                )}
                size="lg"
              >
                {isActive && !collapsed && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-0.5 rounded-full bg-primary" />
                )}
                <Icon className="h-5 w-5 shrink-0" />
                {!collapsed && <span>{item.name}</span>}
                {!collapsed && item.badge && (
                  <Badge variant="secondary" className="ml-auto bg-primary/10 text-primary border-0">
                    {item.badge}
                  </Badge>
                )}
              </Button>
            </Link>
          )
        })}
      </nav>

      {/* Footer - Total words written (real, from the API) */}
      {!collapsed && stats && (
        <div className="p-4 border-t border-border/50">
          <div className="flex items-center gap-3 rounded-lg bg-secondary/40 px-3 py-2.5">
            <div className="p-2 bg-primary/10 rounded-lg shrink-0">
              <Feather className="h-4 w-4 text-primary" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-tight">
                {stats.totalWords.toLocaleString()} words
              </p>
              <p className="text-xs text-muted-foreground">
                written across {stats.totalProjects} project{stats.totalProjects === 1 ? '' : 's'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
