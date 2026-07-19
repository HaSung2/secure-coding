import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { prisma } from '../models/prismaClient';
import { signToken } from '../utils/jwt';

// 회원가입: 아이디 중복 방지 + 비밀번호 단방향 해싱(bcrypt, Salt Round 12)
export const register = async (req: Request, res: Response) => {
  const { user_id, password } = req.body;

  const exists = await prisma.user.findUnique({ where: { user_id } });
  if (exists) {
    return res.status(409).json({ message: '이미 사용 중인 아이디입니다.' });
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  await prisma.user.create({
    data: { user_id, password: hashedPassword },
  });

  return res.status(201).json({ message: '사용자 등록 성공' });
};

// 로그인: 비밀번호 검증 후 JWT 발급
export const login = async (req: Request, res: Response) => {
  const { user_id, password } = req.body;
  const user = await prisma.user.findUnique({ where: { user_id } });

  // 아이디 미존재/비밀번호 불일치를 구분하지 않는 동일 응답 (계정 존재 여부 노출 방지)
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ message: '아이디 또는 비밀번호가 올바르지 않습니다.' });
  }

  if (user.status !== 'active') {
    return res.status(403).json({ message: '이용이 제한된 계정입니다.' });
  }

  const token = signToken({ user_id: user.user_id });
  return res.json({ token, user_id: user.user_id });
};
