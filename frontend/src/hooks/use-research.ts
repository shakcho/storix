import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@clerk/nextjs';
import { researchApi } from '@/lib/api';

export type ResearchFileType = 'image' | 'audio' | 'video' | 'text' | 'link' | 'document';

export interface ResearchFile {
  id: string;
  title: string;
  description?: string;
  fileType: ResearchFileType;
  content?: string;
  fileUrl?: string;
  tags: string[];
  projectId: string;
  createdAt: string;
  updatedAt: string;
}

export function useProjectResearch(projectId: string) {
  const { getToken } = useAuth();

  return useQuery({
    queryKey: ['research', projectId],
    queryFn: async (): Promise<ResearchFile[]> => {
      const token = await getToken();
      return researchApi.getProjectResearch(projectId, token || undefined) as Promise<
        ResearchFile[]
      >;
    },
    enabled: !!projectId,
    staleTime: 60 * 1000,
  });
}
