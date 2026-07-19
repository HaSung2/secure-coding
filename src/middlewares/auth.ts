import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../utils/jwt';
import { prisma } from '../models/prismaClient';

// JWT 검증 + 계정 상태 확인 (휴면 계정은 모든 보호 API 차단)
export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  if (!token) {
    return res.status(401).json({ message: '인증 토큰이 필요합니다.' });
  }

  try {
    const payload = verifyToken(token);
    const user = await prisma.user.findUnique({
      where: { user_id: payload.user_id },
      select: { user_id: true, status: true },
    });

    if (!user) {
      return res.status(401).json({ message: '유효하지 않은 인증 정보입니다.' });
    }
    if (user.status !== 'active') {
      return res.status(403).json({ message: '이용이 제한된 계정입니다.' });
    }

    req.user = { user_id: user.user_id };
    next();
  } catch {
    return res.status(401).json({ message: '유효하지 않은 토큰입니다.' });
  }
};
