import { Request, Response } from 'express';
import { prisma } from '../models/prismaClient';

const publicSelect = {
  product_id: true,
  seller_id: true,
  title: true,
  description: true,
  price: true,
  image_url: true,
  status: true,
  created_at: true,
};

// 상품 전체 조회 (차단/삭제 상품 제외)
export const listProducts = async (_req: Request, res: Response) => {
  const products = await prisma.product.findMany({
    where: { status: 'active' },
    select: publicSelect,
    orderBy: { created_at: 'desc' },
  });
  return res.json(products);
};

// 상품 상세 조회
export const getProduct = async (req: Request, res: Response) => {
  const { id } = req.params;
  const product = await prisma.product.findUnique({
    where: { product_id: id as string },
    select: { ...publicSelect, seller: { select: { user_id: true, bio: true } } },
  });
  if (!product || product.status !== 'active') {
    return res.status(404).json({ message: '상품을 찾을 수 없습니다.' });
  }
  return res.json(product);
};

// 상품 등록 (이미지 업로드 포함)
export const createProduct = async (req: Request, res: Response) => {
  const { title, description, price } = req.body;
  const seller_id = req.user!.user_id;
  const image_url = req.file ? `/uploads/${req.file.filename}` : null;

  const product = await prisma.product.create({
    data: { title, description, price, seller_id, image_url },
    select: publicSelect,
  });
  return res.status(201).json(product);
};

// 상품 수정 (본인 소유 검증)
export const updateProduct = async (req: Request, res: Response) => {
  const { id } = req.params;
  const seller_id = req.user!.user_id;

  const product = await prisma.product.findUnique({ where: { product_id: id as string } });
  if (!product || product.status === 'deleted') {
    return res.status(404).json({ message: '상품을 찾을 수 없습니다.' });
  }
  if (product.seller_id !== seller_id) {
    return res.status(403).json({ message: '수정 권한이 없습니다.' });
  }

  const image_url = req.file ? `/uploads/${req.file.filename}` : undefined;
  const updated = await prisma.product.update({
    where: { product_id: id as string },
    data: { ...req.body, ...(image_url && { image_url }) },
    select: publicSelect,
  });
  return res.json(updated);
};

// 상품 삭제 (본인 소유 검증, 소프트 삭제)
export const deleteProduct = async (req: Request, res: Response) => {
  const { id } = req.params;
  const seller_id = req.user!.user_id;

  const product = await prisma.product.findUnique({ where: { product_id: id as string } });
  if (!product || product.status === 'deleted') {
    return res.status(404).json({ message: '상품을 찾을 수 없습니다.' });
  }
  if (product.seller_id !== seller_id) {
    return res.status(403).json({ message: '삭제 권한이 없습니다.' });
  }

  await prisma.product.update({
    where: { product_id: id as string },
    data: { status: 'deleted' },
  });
  return res.json({ message: '상품이 삭제되었습니다.' });
};

// 내가 등록한 상품 목록 (삭제 제외, 차단 포함 — 본인은 상태 확인 가능)
export const listMyProducts = async (req: Request, res: Response) => {
  const products = await prisma.product.findMany({
    where: { seller_id: req.user!.user_id, NOT: { status: 'deleted' } },
    select: publicSelect,
    orderBy: { created_at: 'desc' },
  });
  return res.json(products);
};
