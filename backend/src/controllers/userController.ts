import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { AuthenticatedRequest } from '../middleware/auth';

const prisma = new PrismaClient();

export const userController = {
  getProfile: async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;
      
      // TODO: Implement profile retrieval from database
      const profile = {
        id: userId,
        email: 'user@example.com',
        username: 'user',
        firstName: 'John',
        lastName: 'Doe',
        imageUrl: null,
        subscriptionTier: 'free',
        subscriptionEnds: null,
        createdAt: new Date()
      };

      res.json(profile);
    } catch (error) {
      next(error);
    }
  },

  updateProfile: async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;
      const updates = req.body;

      // TODO: Implement profile update
      
      res.json({ message: 'Profile updated successfully' });
    } catch (error) {
      next(error);
    }
  },

  deleteAccount: async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;

      // TODO: Implement account deletion
      
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  },

  getSubscription: async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;
      
      // TODO: Implement subscription retrieval
      const subscription = {
        tier: 'free',
        endsAt: null,
        features: ['basic_writing', 'ai_suggestions'],
        limits: {
          wordsPerMonth: 10000,
          aiRequestsPerMonth: 100
        }
      };

      res.json(subscription);
    } catch (error) {
      next(error);
    }
  },

  updateSubscription: async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;
      const { tier, paymentMethod } = req.body;

      // TODO: Implement subscription update with payment processing
      
      res.json({ message: 'Subscription updated successfully' });
    } catch (error) {
      next(error);
    }
  },

  getUsage: async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;
      
      // TODO: Implement usage retrieval
      const usage = {
        wordsUsed: 0,
        wordsLimit: 10000,
        aiRequestsUsed: 0,
        aiRequestsLimit: 100,
        resetDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days from now
      };

      res.json(usage);
    } catch (error) {
      next(error);
    }
  },

  resetUsage: async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;

      // TODO: Implement usage reset
      
      res.json({ message: 'Usage reset successfully' });
    } catch (error) {
      next(error);
    }
  },

  getUserStories: async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;
      
      // TODO: Implement user stories retrieval
      const stories: any[] = [];
      
      res.json(stories);
    } catch (error) {
      next(error);
    }
  },

  getUserCharacters: async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;
      
      // TODO: Implement user characters retrieval
      const characters: any[] = [];
      
      res.json(characters);
    } catch (error) {
      next(error);
    }
  },

  getUserWorlds: async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;
      
      // TODO: Implement user worlds retrieval
      const worlds: any[] = [];
      
      res.json(worlds);
    } catch (error) {
      next(error);
    }
  },

  getUserResearch: async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;
      
      // TODO: Implement user research retrieval
      const research: any[] = [];
      
      res.json(research);
    } catch (error) {
      next(error);
    }
  },

  getUserNotes: async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;
      
      // TODO: Implement user notes retrieval
      const notes: any[] = [];
      
      res.json(notes);
    } catch (error) {
      next(error);
    }
  },

  getPreferences: async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;
      
      // TODO: Implement preferences retrieval
      const preferences = {
        theme: 'light',
        editor: {
          fontSize: 14,
          fontFamily: 'monospace',
          lineHeight: 1.5,
          showLineNumbers: true
        },
        ai: {
          defaultModel: 'gpt-3.5-turbo',
          temperature: 0.7,
          maxTokens: 1000
        },
        notifications: {
          email: true,
          push: true,
          collaboration: true
        }
      };

      res.json(preferences);
    } catch (error) {
      next(error);
    }
  },

  updatePreferences: async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;
      const updates = req.body;

      // TODO: Implement preferences update
      
      res.json({ message: 'Preferences updated successfully' });
    } catch (error) {
      next(error);
    }
  },

  getActivity: async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.userId!;
      const { page = 1, limit = 20 } = req.query;
      
      // TODO: Implement activity retrieval
      const activity: any[] = [];
      
      res.json({
        activity,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total: 0,
          pages: 0
        }
      });
    } catch (error) {
      next(error);
    }
  },

  getStats: async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      // req.userId is the Clerk ID (set by the auth middleware).
      const clerkId = req.userId!;

      const emptyStats = {
        totalProjects: 0,
        totalWords: 0,
        totalCharacters: 0,
        totalChapters: 0,
        projectsCompleted: 0,
        writingStreak: 0,
        aiResponses: 0,
        favoriteGenre: null as string | null,
      };

      const user = await prisma.user.findUnique({
        where: { clerkId },
        select: { id: true },
      });

      // A brand-new user may not have a DB row yet (created lazily on first
      // project write) — report zeroes rather than fabricating numbers.
      if (!user) {
        return res.json(emptyStats);
      }

      const userId = user.id;

      const [aggregate, projectsCompleted, totalChapters, aiResponses, genreGroups, versions] =
        await Promise.all([
          prisma.project.aggregate({
            where: { authorId: userId },
            _sum: { wordCount: true, characterCount: true },
            _count: { _all: true },
          }),
          prisma.project.count({
            where: { authorId: userId, status: { in: ['completed', 'published'] } },
          }),
          prisma.chapter.count({ where: { project: { authorId: userId } } }),
          prisma.chatMessage.count({ where: { role: 'assistant', chat: { userId } } }),
          prisma.project.groupBy({
            by: ['genre'],
            where: { authorId: userId, genre: { not: null } },
            _count: { genre: true },
            orderBy: { _count: { genre: 'desc' } },
            take: 1,
          }),
          // Distinct calendar days the user saved a version, used for the streak.
          prisma.version.findMany({
            where: { userId },
            select: { createdAt: true },
            orderBy: { createdAt: 'desc' },
            take: 500,
          }),
        ]);

      // Writing streak = consecutive calendar days (ending today, or yesterday
      // if nothing has been written yet today) with at least one saved version.
      const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const activeDays = new Set(versions.map((v) => dayKey(v.createdAt)));
      let writingStreak = 0;
      const cursor = new Date();
      if (!activeDays.has(dayKey(cursor))) {
        cursor.setDate(cursor.getDate() - 1); // grace: today not written yet
      }
      while (activeDays.has(dayKey(cursor))) {
        writingStreak++;
        cursor.setDate(cursor.getDate() - 1);
      }

      res.json({
        totalProjects: aggregate._count._all,
        totalWords: aggregate._sum.wordCount ?? 0,
        totalCharacters: aggregate._sum.characterCount ?? 0,
        totalChapters,
        projectsCompleted,
        writingStreak,
        aiResponses,
        favoriteGenre: genreGroups[0]?.genre ?? null,
      });
    } catch (error) {
      next(error);
    }
  }
};
