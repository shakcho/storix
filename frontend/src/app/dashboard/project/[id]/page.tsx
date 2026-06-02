'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useUser } from '@clerk/nextjs';
import { EnhancedProjectWorkspace } from '@/components/project/enhanced-project-workspace';
import { useProject } from '@/hooks/use-projects';

interface ProjectPageProps {
  params: {
    id: string;
  };
}

export default function ProjectPage({ params }: ProjectPageProps) {
  const { user, isLoaded } = useUser();
  const router = useRouter();
  const { data: project, isLoading, error } = useProject(params.id);

  useEffect(() => {
    if (isLoaded && !user) {
      router.push('/sign-in');
    }
  }, [isLoaded, user, router]);

  if (!isLoaded || isLoading) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background">
        <div className="pointer-events-none fixed inset-0 bg-gradient-to-br from-background via-background to-accent/5" />
        <div className="bg-primary/3 pointer-events-none fixed right-0 top-0 h-[600px] w-[600px] rounded-full blur-[150px]" />
        <div className="relative text-center">
          <div className="relative mb-6 inline-block">
            <div className="h-16 w-16 animate-spin rounded-full border-4 border-primary/20 border-t-primary"></div>
            <div className="absolute inset-0 animate-pulse rounded-full bg-primary/10 blur-xl"></div>
          </div>
          <p className="animate-pulse text-lg text-muted-foreground">Loading your story...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null; // Will redirect in useEffect
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="space-y-4 text-center">
          <div className="text-6xl">📖</div>
          <h2 className="text-2xl font-bold">Story Not Found</h2>
          <p className="text-muted-foreground">{error.message}</p>
          <button
            onClick={() => router.back()}
            className="mt-4 rounded-lg bg-primary px-6 py-2 text-primary-foreground transition hover:bg-primary/90"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const handleBack = () => {
    router.back();
  };

  return (
    <EnhancedProjectWorkspace
      projectId={params.id}
      projectTitle={project?.title}
      onBack={handleBack}
    />
  );
}
