import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@clerk/nextjs';
import { userApi } from '@/lib/api';

export interface UserStats {
  totalProjects: number;
  totalWords: number;
  totalCharacters: number;
  totalChapters: number;
  projectsCompleted: number;
  writingStreak: number;
  aiResponses: number;
  favoriteGenre: string | null;
}

export function useStats() {
  const { getToken } = useAuth();

  return useQuery({
    queryKey: ['user', 'stats'],
    queryFn: async (): Promise<UserStats> => {
      const token = await getToken();
      return userApi.getStats(token || undefined) as Promise<UserStats>;
    },
    staleTime: 60 * 1000, // 1 minute
    retry: 2,
  });
}
