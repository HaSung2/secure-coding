import { z } from 'zod';

// 화이트리스트 기반 입력값 검증 스키마 모음

export const userIdSchema = z
  .string()
  .regex(/^[a-zA-Z0-9_]{4,20}$/, '아이디는 영문/숫자/밑줄 4~20자');

export const passwordSchema = z
  .string()
  .min(8, '비밀번호는 8자 이상')
  .max(64, '비밀번호는 64자 이하')
  .regex(/[a-zA-Z]/, '영문자를 포함해야 합니다')
  .regex(/[0-9]/, '숫자를 포함해야 합니다');

export const registerSchema = z.object({
  user_id: userIdSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  user_id: userIdSchema,
  password: z.string().min(1).max(64),
});

export const updateBioSchema = z.object({
  bio: z.string().max(500, '소개글은 500자 이하'),
});

export const changePasswordSchema = z.object({
  current_password: z.string().min(1).max(64),
  new_password: passwordSchema,
});

export const productCreateSchema = z.object({
  title: z.string().trim().min(1, '상품명 필수').max(100),
  description: z.string().max(2000).optional().default(''),
  // multipart/form-data 로 들어오면 문자열이므로 coerce 사용
  price: z.coerce.number().int().min(0).max(100_000_000),
});

export const productUpdateSchema = z.object({
  title: z.string().trim().min(1).max(100).optional(),
  description: z.string().max(2000).optional(),
  price: z.coerce.number().int().min(0).max(100_000_000).optional(),
});

export const reportSchema = z.object({
  target_type: z.enum(['user', 'product']),
  target_id: z.string().min(1).max(64),
  reason: z.string().trim().min(5, '신고 사유는 5자 이상').max(500),
});

export const dmRoomSchema = z.object({
  target_id: userIdSchema,
});

export const chatMessageSchema = z.object({
  room_id: z.string().min(1).max(128),
  content: z.string().trim().min(1, '메시지 내용 필수').max(1000),
});
