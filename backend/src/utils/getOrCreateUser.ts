import { PrismaClient } from '@prisma/client';
import { logger } from './logger';

const prisma = new PrismaClient();

/**
 * Resolve the internal database user id from a Clerk user id (the JWT `sub`),
 * creating the user record on first sight. Controllers receive the Clerk id via
 * `req.userId`; all Prisma queries are scoped by the returned internal id.
 */
export async function getOrCreateUser(clerkId: string, userData?: any): Promise<string> {
  try {
    let user = await prisma.user.findUnique({
      where: { clerkId },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          clerkId,
          email: userData?.email || `user-${clerkId}@example.com`,
          username: userData?.username || `user-${clerkId}`,
          firstName: userData?.firstName,
          lastName: userData?.lastName,
          imageUrl: userData?.imageUrl,
        },
      });
      logger.info(`Created new user for Clerk ID: ${clerkId}`);
    }

    return user.id;
  } catch (error) {
    logger.error('Error getting or creating user:', error);
    throw error;
  }
}
