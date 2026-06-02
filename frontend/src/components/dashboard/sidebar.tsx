'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useStats } from '@/hooks/use-stats';
import { FileText, Settings, Feather, ChevronLeft, ChevronRight, Home } from 'lucide-react';

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const pathname = usePathname();
  const { data: stats } = useStats();

  // Projects badge reflects the real project count from the API.
  const projectsBadge = stats && stats.totalProjects > 0 ? String(stats.totalProjects) : null;

  const navigation = [
    { name: 'Dashboard', href: '/dashboard', icon: Home, badge: null as string | null },
    { name: 'Projects', href: '/dashboard/project', icon: FileText, badge: projectsBadge },
    // { name: 'Analytics', href: '/dashboard/analytics', icon: BarChart3, badge: null as string | null },
    { name: 'Settings', href: '/dashboard/settings', icon: Settings, badge: null as string | null },
  ];

  return (
    <div
      className={cn(
        'fixed left-0 top-0 z-50 flex h-full flex-col border-r border-border/50 bg-card/80 backdrop-blur-xl transition-[width] duration-200 ease-out',
        collapsed ? 'w-20' : 'w-64'
      )}
    >
      {/* Header with Logo */}
      <div className="flex items-center justify-between border-b border-border/50 p-5">
        {!collapsed && (
          <div className="flex min-w-0 items-center gap-3">
            <Feather className="h-7 w-7 shrink-0 text-primary" />
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold tracking-tight">Storix</h1>
            </div>
          </div>
        )}

        <Button variant="ghost" size="icon" onClick={onToggle} className="h-9 w-9 shrink-0">
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </Button>
      </div>

      {/* Navigation */}
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-4">
        {navigation.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;

          return (
            <Link key={item.name} href={item.href}>
              <Button
                variant="ghost"
                className={cn(
                  'relative w-full justify-start gap-3',
                  collapsed ? 'justify-center px-0' : 'px-4',
                  isActive
                    ? 'bg-secondary font-medium text-primary'
                    : 'text-muted-foreground hover:translate-x-0.5 hover:text-foreground'
                )}
                size="lg"
              >
                {isActive && !collapsed && (
                  <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-primary" />
                )}
                <Icon className="h-5 w-5 shrink-0" />
                {!collapsed && <span>{item.name}</span>}
                {!collapsed && item.badge && (
                  <Badge
                    variant="secondary"
                    className="ml-auto border-0 bg-primary/10 text-primary"
                  >
                    {item.badge}
                  </Badge>
                )}
              </Button>
            </Link>
          );
        })}
      </nav>

      {/* Footer - Total words written (real, from the API) */}
      {!collapsed && stats && (
        <div className="border-t border-border/50 p-4">
          <div className="flex items-center gap-3 rounded-lg bg-secondary/40 px-3 py-2.5">
            <div className="shrink-0 rounded-lg bg-primary/10 p-2">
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
  );
}
