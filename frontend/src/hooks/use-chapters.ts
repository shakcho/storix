import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/nextjs';
import { projectApi } from '@/lib/api';

export interface Chapter {
  id: string;
  title: string;
  subtitle?: string | null;
  content?: string;
  order: number;
  wordCount: number;
  characterCount: number;
  projectId: string;
  createdAt: string;
  updatedAt: string;
}

export function useChapters(projectId: string) {
  const { getToken } = useAuth();

  return useQuery({
    queryKey: ['chapters', projectId],
    queryFn: async (): Promise<Chapter[]> => {
      const token = await getToken();
      return projectApi.getChapters(projectId, token || undefined) as Promise<Chapter[]>;
    },
    enabled: !!projectId,
    staleTime: 60 * 1000,
  });
}

export function useCreateChapter(projectId: string) {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { title: string; order?: number }): Promise<Chapter> => {
      const token = await getToken();
      return projectApi.createChapter(projectId, data, token || undefined) as Promise<Chapter>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chapters', projectId] });
    },
  });
}

export function useUpdateChapter(projectId: string) {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      chapterId,
      data,
    }: {
      chapterId: string;
      data: { title?: string; subtitle?: string | null; content?: string; order?: number };
    }): Promise<Chapter> => {
      const token = await getToken();
      return projectApi.updateChapter(
        projectId,
        chapterId,
        data,
        token || undefined
      ) as Promise<Chapter>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chapters', projectId] });
    },
  });
}

export function useDeleteChapter(projectId: string) {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (chapterId: string): Promise<void> => {
      const token = await getToken();
      await projectApi.deleteChapter(projectId, chapterId, token || undefined);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chapters', projectId] });
    },
  });
}
