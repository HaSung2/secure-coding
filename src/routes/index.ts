import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { register, login } from '../controllers/authController';
import {
  getMe,
  updateBio,
  changePassword,
  getUserProfile,
} from '../controllers/userController';
import {
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  listMyProducts,
} from '../controllers/productController';
import { createReport } from '../controllers/reportController';
import { listRooms, openDmRoom, getMessages } from '../controllers/chatController';
import { authenticate } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { uploadImage } from '../middlewares/upload';
import {
  registerSchema,
  loginSchema,
  updateBioSchema,
  changePasswordSchema,
  productCreateSchema,
  productUpdateSchema,
  reportSchema,
  dmRoomSchema,
} from '../utils/schemas';

const router = Router();

// 인증 API 브루트포스 방지: 15분당 30회 제한
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
});

// ── 공개 경로 (입력값 검증 + 레이트리밋) ──
router.post('/auth/register', authLimiter, validate(registerSchema), register);
router.post('/auth/login', authLimiter, validate(loginSchema), login);

// ── 상품 조회 (공개) ──
router.get('/products', listProducts);

// ── 마이페이지 (인증 필수) ──  * /products/:id 보다 먼저 선언
router.get('/users/me', authenticate, getMe);
router.patch('/users/me', authenticate, validate(updateBioSchema), updateBio);
router.patch('/users/me/password', authenticate, validate(changePasswordSchema), changePassword);
router.get('/users/:id', authenticate, getUserProfile);

// ── 상품 관리 (인증 + 소유권 검증은 컨트롤러에서) ──
router.get('/products/mine', authenticate, listMyProducts);
router.get('/products/:id', getProduct);
router.post(
  '/products',
  authenticate,
  uploadImage.single('image'),
  validate(productCreateSchema),
  createProduct
);
router.patch(
  '/products/:id',
  authenticate,
  uploadImage.single('image'),
  validate(productUpdateSchema),
  updateProduct
);
router.delete('/products/:id', authenticate, deleteProduct);

// ── 신고 (인증 필수, 사유 필수) ──
router.post('/reports', authenticate, validate(reportSchema), createReport);

// ── 채팅 (인증 필수) ──
router.get('/chat/rooms', authenticate, listRooms);
router.post('/chat/rooms', authenticate, validate(dmRoomSchema), openDmRoom);
router.get('/chat/rooms/:id/messages', authenticate, getMessages);

export default router;
