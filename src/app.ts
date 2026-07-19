import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import helmet from 'helmet';
import cors from 'cors';
import router from './routes';
import { errorHandler } from './middlewares/errorHandler';
import { prisma } from './models/prismaClient';
import { GLOBAL_ROOM_ID } from './controllers/chatController';
import { initSocket } from './socket';

const PORT = Number(process.env.PORT) || 8000;
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';

const app = express();

// 보안 헤더 설정 (업로드 이미지는 프론트(다른 오리진)에서 로드 가능하도록 CORP 완화)
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json({ limit: '100kb' })); // 대용량 JSON 페이로드 차단
app.disable('x-powered-by');

// 업로드 이미지 정적 서빙
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// API 라우트
app.use('/api', router);

// 전역 에러 핸들러 (내부 정보 노출 차단)
app.use(errorHandler);

const httpServer = http.createServer(app);
initSocket(httpServer, CORS_ORIGIN);

// 전체 채팅방이 없으면 생성 후 서버 기동
const bootstrap = async () => {
  await prisma.chatRoom.upsert({
    where: { room_id: GLOBAL_ROOM_ID },
    update: {},
    create: { room_id: GLOBAL_ROOM_ID, type: 'global' },
  });

  httpServer.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

bootstrap().catch((e) => {
  console.error('서버 기동 실패:', e);
  process.exit(1);
});
