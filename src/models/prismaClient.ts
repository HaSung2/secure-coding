import { PrismaClient } from '@prisma/client';

// 앱 전체에서 단일 인스턴스를 공유 (커넥션 남용 방지)
export const prisma = new PrismaClient();
