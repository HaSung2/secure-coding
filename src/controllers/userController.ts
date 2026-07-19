import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { prisma } from '../models/prismaClient';

// 내 정보 조회 (비밀번호 해시는 절대 응답에 포함하지 않음)
export const getMe = async (req: Request, res: Response) => {
  const user = await prisma.user.findUnique({
    where: { user_id: req.user!.user_id },
    select: { user_id: true, bio: true, status: true, created_at: true },
  });
  return res.json(user);
};

// 마이페이지: 소개글 수정
export const updateBio = async (req: Request, res: Response) => {
  const { bio } = req.body;
  await prisma.user.update({
    where: { user_id: req.user!.user_id },
    data: { bio },
  });
  return res.json({ message: '소개글이 수정되었습니다.' });
};

// 마이페이지: 비밀번호 변경 (현재 비밀번호 재확인 필수)
export const changePassword = async (req: Request, res: Response) => {
  const { current_password, new_password } = req.body;

  const user = await prisma.user.findUnique({
    where: { user_id: req.user!.user_id },
  });
  if (!user || !(await bcrypt.compare(current_password, user.password))) {
    return res.status(401).json({ message: '현재 비밀번호가 올바르지 않습니다.' });
  }
  if (current_password === new_password) {
    return res.status(400).json({ message: '새 비밀번호는 기존과 달라야 합니다.' });
  }

  const hashed = await bcrypt.hash(new_password, 12);
  await prisma.user.update({
    where: { user_id: user.user_id },
    data: { password: hashed },
  });
  return res.json({ message: '비밀번호가 변경되었습니다.' });
};

// 다른 사용자의 공개 프로필 조회 (민감 정보 제외)
export const getUserProfile = async (req: Request, res: Response) => {
  const { id } = req.params;
  const user = await prisma.user.findUnique({
    where: { user_id: id as string },
    select: { user_id: true, bio: true, status: true, created_at: true },
  });
  if (!user || user.status !== 'active') {
    return res.status(404).json({ message: '사용자를 찾을 수 없습니다.' });
  }
  return res.json(user);
};
