import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/nextjs';
import { importApi, projectApi, ImportParseResult, ParsedChapter } from '@/lib/api';
import { Project } from './use-projects';

// Parse a DOCX/PDF into chapters (no DB writes — the result is previewed before committing).
export function useParseImport() {
  const { getToken } = useAuth();

  return useMutation({
    mutationFn: async ({
      file,
      split,
    }: {
      file: File;
      split?: boolean;
    }): Promise<ImportParseResult> => {
      const token = await getToken();
      return importApi.parse(file, token || undefined, { split });
    },
  });
}

// Create a new project from parsed chapters, then add each chapter in order.
// Reuses the existing create endpoints (which compute word counts and ownership).
export function useImportProject() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      title,
      chapters,
    }: {
      title: string;
      chapters: ParsedChapter[];
    }): Promise<Project> => {
      const token = await getToken();
      if (!token) throw new Error('Authentication required');

      const project = (await projectApi.create({ title }, token)) as Project;

      // Create chapters sequentially to preserve order.
      for (let i = 0; i < chapters.length; i++) {
        const chapter = chapters[i];
        await projectApi.createChapter(
          project.id,
          { title: chapter.title, content: chapter.content, order: i + 1 },
          token
        );
      }

      return project;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
}

// Append parsed chapters to an existing project (used from the editor workspace).
export function useImportChapters(projectId: string) {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      chapters,
      startOrder,
    }: {
      chapters: ParsedChapter[];
      startOrder: number;
    }): Promise<void> => {
      const token = await getToken();
      if (!token) throw new Error('Authentication required');

      for (let i = 0; i < chapters.length; i++) {
        const chapter = chapters[i];
        await projectApi.createChapter(
          projectId,
          { title: chapter.title, content: chapter.content, order: startOrder + i },
          token
        );
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chapters', projectId] });
    },
  });
}
