import jwt from 'jsonwebtoken';

// 시크릿이 없으면 서버가 아예 기동되지 않도록 강제 (하드코딩 fallback 금지)
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 16) {
  throw new Error('JWT_SECRET 환경변수를 16자 이상으로 설정해야 합니다.');
}

export interface TokenPayload {
  user_id: string;
}

export const signToken = (payload: TokenPayload): string =>
  jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });

export const verifyToken = (token: string): TokenPayload => {
  const decoded = jwt.verify(token, JWT_SECRET);
  if (typeof decoded !== 'object' || typeof (decoded as any).user_id !== 'string') {
    throw new Error('유효하지 않은 토큰 페이로드');
  }
  return { user_id: (decoded as any).user_id };
};
