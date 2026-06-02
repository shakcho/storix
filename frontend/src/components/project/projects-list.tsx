'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Plus,
  Search,
  FileText,
  Eye,
  Edit,
  MoreHorizontal,
  Trash2,
  BookOpen,
  Clock,
  Target,
  Loader2,
  AlertCircle,
  Upload,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useProjects, useCreateProject, useDeleteProject, Project } from '@/hooks/use-projects';
import { toast } from '@/hooks/use-toast';
import { ImportDialog } from '@/components/project/import-dialog';

interface ProjectsListProps {
  userId: string;
}

export function ProjectsList({ userId }: ProjectsListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const router = useRouter();

  // Use React Query to fetch projects
  const {
    data: projectsData,
    isLoading,
    error,
    refetch,
  } = useProjects({
    limit: 50, // Fetch more projects for client-side filtering
    status: filterStatus === 'all' ? undefined : filterStatus,
  });

  // Use React Query mutation for creating projects
  const createProjectMutation = useCreateProject();
  const deleteProjectMutation = useDeleteProject();

  // The project pending deletion (drives the confirmation dialog).
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);

  // Create-project dialog: the user names the project before it's created.
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newProjectTitle, setNewProjectTitle] = useState('');

  // Import-project dialog.
  const [showImportDialog, setShowImportDialog] = useState(false);

  const projects = projectsData?.projects || [];

  const handleDeleteProject = () => {
    if (!projectToDelete) return;
    deleteProjectMutation.mutate(projectToDelete.id, {
      onSuccess: () => {
        toast({
          title: 'Project deleted',
          description: `"${projectToDelete.title}" has been deleted.`,
        });
        setProjectToDelete(null);
      },
      onError: (error) => {
        toast({
          title: 'Error',
          description:
            error instanceof Error ? error.message : 'Failed to delete project. Please try again.',
          variant: 'destructive',
        });
      },
    });
  };

  // Open the dialog so the user can name the project first.
  const openCreateDialog = () => {
    setNewProjectTitle('');
    setShowCreateDialog(true);
  };

  // Create the project with the entered title, then open it.
  const handleCreateProject = () => {
    const title = newProjectTitle.trim();
    if (!title) return;

    createProjectMutation.mutate(
      {
        title,
        description: '',
        genre: '',
      },
      {
        onSuccess: (newProject) => {
          setShowCreateDialog(false);
          // Navigate to the new project page
          router.push(`/dashboard/project/${newProject.id}`);

          toast({
            title: 'Success',
            description: 'Project created successfully!',
          });
        },
        onError: (error) => {
          console.error('Error creating project:', error);

          toast({
            title: 'Error',
            description:
              error instanceof Error
                ? error.message
                : 'Failed to create project. Please try again.',
            variant: 'destructive',
          });
        },
      }
    );
  };

  // Client-side filtering for search
  const filteredProjects = projects.filter((project) => {
    const matchesSearch =
      project.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (project.genre && project.genre.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesFilter = filterStatus === 'all' || project.status === filterStatus;
    return matchesSearch && matchesFilter;
  });

  const getStatusColor = (status: Project['status']) => {
    switch (status) {
      case 'draft':
        return 'bg-gray-100 text-gray-800';
      case 'in-progress':
        return 'bg-blue-100 text-blue-800';
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'published':
        return 'bg-purple-100 text-purple-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusLabel = (status: Project['status']) => {
    switch (status) {
      case 'draft':
        return 'Draft';
      case 'in-progress':
        return 'In Progress';
      case 'completed':
        return 'Completed';
      case 'published':
        return 'Published';
      default:
        return status;
    }
  };

  const formatDate = (date: string | Date) => {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    return dateObj.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-center py-12">
          <div className="flex items-center space-x-2">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span>Loading projects...</span>
          </div>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <AlertCircle className="mx-auto mb-4 h-12 w-12 text-destructive" />
            <h3 className="mb-2 text-lg font-medium text-foreground">Failed to load projects</h3>
            <p className="mb-4 text-muted-foreground">
              {error instanceof Error ? error.message : 'Something went wrong'}
            </p>
            <Button onClick={() => refetch()}>Try Again</Button>
          </div>
        </div>
      </div>
    );
  }

  const formatWordCount = (count: number) => {
    if (count >= 1000) {
      return `${(count / 1000).toFixed(1)}k`;
    }
    return count.toString();
  };

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 transform text-muted-foreground" />
            <Input
              placeholder="Search projects..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-64 pl-10"
            />
          </div>

          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="All Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="in-progress">In Progress</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="published">Published</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowImportDialog(true)}>
            <Upload className="mr-2 h-4 w-4" />
            Import
          </Button>
          <Button onClick={openCreateDialog}>
            <Plus className="mr-2 h-4 w-4" />
            New Project
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <BookOpen className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Projects</p>
                <p className="text-2xl font-bold">{projects.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <Target className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium text-muted-foreground">Words Written</p>
                <p className="text-2xl font-bold">
                  {formatWordCount(projects.reduce((sum, project) => sum + project.wordCount, 0))}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <Clock className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium text-muted-foreground">In Progress</p>
                <p className="text-2xl font-bold">
                  {projects.filter((p) => p.status === 'in-progress').length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <FileText className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium text-muted-foreground">Completed</p>
                <p className="text-2xl font-bold">
                  {projects.filter((p) => p.status === 'completed').length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Projects Grid */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filteredProjects.map((project, index) => (
          <Card
            key={project.id}
            className="animate-fade-in transition-[transform,box-shadow] duration-200 ease-out-strong hover:-translate-y-1 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            // Stagger the entrance so the grid cascades in (≈50ms apart),
            // capped so a long list never feels slow. Guarded by the
            // prefers-reduced-motion rule on .animate-fade-in in globals.css.
            style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
          >
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <CardTitle className="line-clamp-1 text-lg">
                    <Link
                      href={`/dashboard/project/${project.id}`}
                      className="transition-colors hover:text-primary"
                    >
                      {project.title}
                    </Link>
                  </CardTitle>
                  <CardDescription className="mt-1">
                    {project.genre || 'No genre'} • {formatWordCount(project.wordCount)} words
                  </CardDescription>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onSelect={() => setProjectToDelete(project)}
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete project
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </CardHeader>

            <CardContent className="pt-0">
              {project.description && (
                <p className="mb-4 line-clamp-2 text-sm text-muted-foreground">
                  {project.description}
                </p>
              )}

              <div className="mb-4 flex items-center justify-between">
                <Badge className={cn('text-xs', getStatusColor(project.status))}>
                  {getStatusLabel(project.status)}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  Updated {formatDate(project.updatedAt)}
                </span>
              </div>

              <div className="flex items-center space-x-2">
                <Link href={`/dashboard/project/${project.id}`}>
                  <Button size="sm" className="flex-1">
                    <Edit className="mr-2 h-4 w-4" />
                    Continue Writing
                  </Button>
                </Link>
                <Button variant="outline" size="sm">
                  <Eye className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredProjects.length === 0 && (
        <div className="py-12 text-center">
          <FileText className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
          <h3 className="mb-2 text-lg font-medium text-foreground">
            {searchTerm || filterStatus !== 'all' ? 'No projects found' : 'No projects yet'}
          </h3>
          <p className="mb-4 text-muted-foreground">
            {searchTerm || filterStatus !== 'all'
              ? 'Try adjusting your search or filter criteria.'
              : 'Start your writing journey by creating your first project.'}
          </p>
          {!searchTerm && filterStatus === 'all' && (
            <Button onClick={openCreateDialog}>
              <Plus className="mr-2 h-4 w-4" />
              Create Your First Project
            </Button>
          )}
        </div>
      )}

      {/* Create project — name it first, then create + open it. */}
      <Dialog
        open={showCreateDialog}
        onOpenChange={(open) => {
          if (!createProjectMutation.isPending) setShowCreateDialog(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create a new project</DialogTitle>
            <DialogDescription>
              Give your project a title to get started. You can change it later.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Input
              autoFocus
              placeholder="Project title"
              value={newProjectTitle}
              onChange={(e) => setNewProjectTitle(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  newProjectTitle.trim() &&
                  !createProjectMutation.isPending
                ) {
                  e.preventDefault();
                  handleCreateProject();
                }
              }}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowCreateDialog(false)}
              disabled={createProjectMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateProject}
              disabled={!newProjectTitle.trim() || createProjectMutation.isPending}
            >
              {createProjectMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Plus className="mr-2 h-4 w-4" />
              )}
              {createProjectMutation.isPending ? 'Creating...' : 'Create Project'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation — projects cascade-delete their chapters, so make
          the user confirm before it happens. */}
      <Dialog
        open={!!projectToDelete}
        onOpenChange={(open) => {
          if (!open) setProjectToDelete(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete project?</DialogTitle>
            <DialogDescription>
              This will permanently delete{' '}
              <span className="font-medium text-foreground">
                &ldquo;{projectToDelete?.title}&rdquo;
              </span>{' '}
              and all of its chapters. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setProjectToDelete(null)}
              disabled={deleteProjectMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteProject}
              disabled={deleteProjectMutation.isPending}
            >
              {deleteProjectMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="mr-2 h-4 w-4" />
              )}
              {deleteProjectMutation.isPending ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Import-project dialog */}
      <ImportDialog
        open={showImportDialog}
        onOpenChange={setShowImportDialog}
        mode="project"
        onImported={(projectId) => {
          if (projectId) router.push(`/dashboard/project/${projectId}`);
        }}
      />
    </div>
  );
}
