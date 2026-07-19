import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../models/prismaClient';

const SANCTION_THRESHOLD = 3; // 신고 누적 임계치

export const createReport = async (req: Request, res: Response) => {
  const { target_id, target_type, reason } = req.body;
  const reporter_id = req.user!.user_id;

  // 신고 대상 존재 여부 확인 + 자기 자신/본인 상품 신고 차단
  if (target_type === 'user') {
    if (target_id === reporter_id) {
      return res.status(400).json({ message: '자기 자신은 신고할 수 없습니다.' });
    }
    const target = await prisma.user.findUnique({ where: { user_id: target_id } });
    if (!target) {
      return res.status(404).json({ message: '신고 대상을 찾을 수 없습니다.' });
    }
  } else {
    const target = await prisma.product.findUnique({ where: { product_id: target_id } });
    if (!target || target.status === 'deleted') {
      return res.status(404).json({ message: '신고 대상을 찾을 수 없습니다.' });
    }
    if (target.seller_id === reporter_id) {
      return res.status(400).json({ message: '본인 상품은 신고할 수 없습니다.' });
    }
  }

  try {
    await prisma.report.create({
      data: { reporter_id, target_id, target_type, reason },
    });
  } catch (e) {
    // 동일 대상 중복 신고 → unique 제약 위반 (제재 횟수 조작 방지)
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      return res.status(409).json({ message: '이미 신고한 대상입니다.' });
    }
    throw e;
  }

  // 서로 다른 사용자의 신고 누적 횟수 집계 (unique 제약으로 1인 1신고 보장됨)
  const reportCount = await prisma.report.count({
    where: { target_id, target_type },
  });

  // 임계치 도달 시 자동 제재: 상품 → blocked, 유저 → dormant(휴면)
  if (reportCount >= SANCTION_THRESHOLD) {
    if (target_type === 'product') {
      await prisma.product.update({
        where: { product_id: target_id },
        data: { status: 'blocked' },
      });
    } else {
      await prisma.user.update({
        where: { user_id: target_id },
        data: { status: 'dormant' },
      });
    }
  }

  return res.status(201).json({ message: '신고가 접수되었습니다.' });
};
