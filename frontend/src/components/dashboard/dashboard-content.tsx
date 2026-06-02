'use client';

import Link from 'next/link';
import { useUser } from '@clerk/nextjs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useStats } from '@/hooks/use-stats';
import { useProjects } from '@/hooks/use-projects';
import {
  Plus,
  FileText,
  Users,
  Sparkles,
  Clock,
  FolderOpen,
  BookOpen,
  Star,
  Flame,
  Zap,
  ArrowUpRight,
  Layers,
} from 'lucide-react';

// Relative time, e.g. "2 hours ago" — derived from the API's updatedAt.
function timeAgo(iso: string): string {
  const date = new Date(iso);
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31536000],
    ['month', 2592000],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  for (const [unit, secondsInUnit] of units) {
    const value = Math.floor(seconds / secondsInUnit);
    if (value >= 1) return rtf.format(-value, unit);
  }
  return 'just now';
}

export function DashboardContent() {
  const { user } = useUser();
  const { data: stats, isLoading: statsLoading } = useStats();
  const { data: projectsData, isLoading: projectsLoading } = useProjects({ limit: 5 });

  const firstName = user?.firstName || user?.username || 'Writer';
  const recentProjects = projectsData?.projects ?? [];

  const statCards = [
    {
      label: 'Total Words',
      icon: FileText,
      value: stats?.totalWords.toLocaleString(),
      sub: stats
        ? `across ${stats.totalProjects} project${stats.totalProjects === 1 ? '' : 's'}`
        : '',
    },
    {
      label: 'Projects',
      icon: FolderOpen,
      value: stats?.totalProjects.toLocaleString(),
      sub: stats ? `${stats.projectsCompleted} completed` : '',
    },
    {
      label: 'Writing Streak',
      icon: Flame,
      value: stats !== undefined ? `${stats.writingStreak}` : undefined,
      suffix: 'days',
      sub:
        stats && stats.writingStreak > 0
          ? 'Keep the momentum going! 🔥'
          : 'Write today to start a streak',
    },
    {
      label: 'AI Responses',
      icon: Sparkles,
      value: stats?.aiResponses.toLocaleString(),
      sub: 'from your AI chats',
    },
  ];

  return (
    <div className="animate-fade-in space-y-8">
      {/* Welcome Section */}
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold tracking-tight">Welcome back, {firstName}</h1>
          <p className="text-lg text-muted-foreground">Ready to continue your creative journey?</p>
        </div>
        <Link href="/dashboard/project">
          <Button size="lg" className="gap-2">
            <Plus className="h-5 w-5" />
            <span>New Story</span>
            <ArrowUpRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat, i) => (
          <Card
            key={stat.label}
            style={{ animationDelay: `${i * 60}ms` }}
            className="relative overflow-hidden border-border/50 bg-card/50 backdrop-blur transition-[transform,border-color,box-shadow] duration-200 ease-out-strong animate-in fade-in slide-in-from-bottom-2 fill-mode-both hover:-translate-y-1 hover:border-primary/30 hover:shadow-md motion-reduce:animate-none motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.label}
              </CardTitle>
              <div className="rounded-lg bg-primary/10 p-2">
                <stat.icon className="h-4 w-4 text-primary" />
              </div>
            </CardHeader>
            <CardContent>
              {statsLoading || stat.value === undefined ? (
                <div className="h-9 w-24 animate-pulse rounded-md bg-muted" />
              ) : (
                <div className="flex items-center gap-2 text-3xl font-bold">
                  {stat.value}
                  {stat.suffix && <span className="text-lg">{stat.suffix}</span>}
                </div>
              )}
              <p className="mt-2 min-h-[1rem] text-xs text-muted-foreground">{stat.sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Projects & Quick Actions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent Projects */}
        <div className="lg:col-span-2">
          <Card className="border-border/50 bg-card/50 backdrop-blur">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-2">
                    <BookOpen className="h-5 w-5 text-primary" />
                    Recent Projects
                  </CardTitle>
                  <CardDescription>Your latest writing projects</CardDescription>
                </div>
                <Link href="/dashboard/project">
                  <Button variant="outline" size="sm">
                    View All
                  </Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {projectsLoading ? (
                // Loading skeletons
                Array.from({ length: 3 }).map((_, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-4 rounded-xl border border-border/50 bg-secondary/30 p-4"
                  >
                    <div className="h-16 w-16 animate-pulse rounded-lg bg-muted" />
                    <div className="flex-1 space-y-2">
                      <div className="h-5 w-1/3 animate-pulse rounded bg-muted" />
                      <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
                    </div>
                  </div>
                ))
              ) : recentProjects.length === 0 ? (
                // Empty state
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="mb-4 rounded-full bg-primary/10 p-3">
                    <BookOpen className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="text-lg font-semibold">No projects yet</h3>
                  <p className="mb-4 mt-1 text-sm text-muted-foreground">
                    Start your first story to see it here.
                  </p>
                  <Link href="/dashboard/project">
                    <Button className="gap-2">
                      <Plus className="h-4 w-4" />
                      Create your first story
                    </Button>
                  </Link>
                </div>
              ) : (
                recentProjects.map((project) => (
                  <Link
                    key={project.id}
                    href={`/dashboard/project/${project.id}`}
                    className="group block"
                  >
                    <div className="flex cursor-pointer items-center gap-4 rounded-xl border border-border/50 bg-secondary/30 p-4 transition-[transform,border-color,background-color] duration-200 ease-out-strong hover:translate-x-1 hover:border-primary/30 hover:bg-secondary/50 motion-reduce:transition-none motion-reduce:hover:translate-x-0">
                      {/* Project Cover */}
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                        <FileText className="h-7 w-7 text-primary" />
                      </div>

                      {/* Project Info */}
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex items-center gap-2">
                          <h3 className="truncate text-lg font-semibold transition-colors group-hover:text-primary">
                            {project.title}
                          </h3>
                          {project.genre && (
                            <Badge variant="outline" className="shrink-0 text-xs">
                              {project.genre}
                            </Badge>
                          )}
                          <Badge variant="secondary" className="shrink-0 text-xs capitalize">
                            {project.status}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <FileText className="h-3.5 w-3.5" />
                            {project.wordCount.toLocaleString()} words
                          </span>
                          {project._count?.chapters !== undefined && (
                            <>
                              <span>•</span>
                              <span className="flex items-center gap-1">
                                <Layers className="h-3.5 w-3.5" />
                                {project._count.chapters} chapter
                                {project._count.chapters === 1 ? '' : 's'}
                              </span>
                            </>
                          )}
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            {timeAgo(project.updatedAt)}
                          </span>
                        </div>
                      </div>

                      {/* Action */}
                      <span className="inline-flex shrink-0 items-center text-sm text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
                        Open
                        <ArrowUpRight className="ml-1 h-4 w-4" />
                      </span>
                    </div>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <div>
          <Card className="border-border/50 bg-card/50 backdrop-blur">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-primary" />
                Quick Actions
              </CardTitle>
              <CardDescription>Jump into your workflow</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {[
                {
                  icon: Plus,
                  label: 'Start New Story',
                  color: 'text-muted-foreground',
                  href: '/dashboard/project',
                },
                {
                  icon: Users,
                  label: 'Create Character',
                  color: 'text-muted-foreground',
                  href: '/dashboard/project',
                },
                {
                  icon: FileText,
                  label: 'Research Topic',
                  color: 'text-muted-foreground',
                  href: '/dashboard/project',
                },
                {
                  icon: Star,
                  label: 'AI Writing Assistant',
                  color: 'text-muted-foreground',
                  href: '/dashboard/project',
                },
              ].map((action) => (
                <Link key={action.label} href={action.href}>
                  <Button
                    variant="outline"
                    className="h-12 w-full justify-start gap-3 border-border/50 hover:border-primary/30"
                  >
                    <action.icon className={`h-5 w-5 ${action.color}`} />
                    <span className="font-medium">{action.label}</span>
                  </Button>
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
