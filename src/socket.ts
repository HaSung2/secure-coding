import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { verifyToken } from './utils/jwt';
import { prisma } from './models/prismaClient';
import { canAccessRoom, GLOBAL_ROOM_ID } from './controllers/chatController';
import { chatMessageSchema } from './utils/schemas';

// Socket.IO 실시간 채팅: REST와 동일한 JWT 인증/인가 정책을 적용
export const initSocket = (httpServer: HttpServer, corsOrigin: string) => {
  const io = new Server(httpServer, {
    cors: { origin: corsOrigin },
    maxHttpBufferSize: 16 * 1024, // 과도한 페이로드 차단
  });

  // 핸드셰이크 단계에서 JWT 검증 (미인증 소켓 연결 거부)
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (typeof token !== 'string') throw new Error('no token');
      const { user_id } = verifyToken(token);

      const user = await prisma.user.findUnique({
        where: { user_id },
        select: { user_id: true, status: true },
      });
      if (!user || user.status !== 'active') throw new Error('inactive');

      socket.data.user_id = user.user_id;
      next();
    } catch {
      next(new Error('인증에 실패했습니다.'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const user_id = socket.data.user_id as string;

    // 전체 채팅방은 자동 입장
    socket.join(GLOBAL_ROOM_ID);

    // 1:1 방 입장: 참여자 검증 후에만 join 허용
    socket.on('room:join', async (room_id: unknown) => {
      if (typeof room_id !== 'string' || room_id.length > 128) return;
      const room = await prisma.chatRoom.findUnique({ where: { room_id } });
      if (!room || !canAccessRoom(user_id, room)) {
        socket.emit('chat:error', { message: '채팅방에 접근할 수 없습니다.' });
        return;
      }
      socket.join(room_id);
    });

    // 메시지 전송: 입력값 검증 → 방 접근 권한 검증 → DB 저장 → 브로드캐스트
    socket.on('chat:send', async (payload: unknown) => {
      const parsed = chatMessageSchema.safeParse(payload);
      if (!parsed.success) {
        socket.emit('chat:error', { message: '메시지 형식이 올바르지 않습니다.' });
        return;
      }
      const { room_id, content } = parsed.data;

      const room = await prisma.chatRoom.findUnique({ where: { room_id } });
      if (!room || !canAccessRoom(user_id, room)) {
        socket.emit('chat:error', { message: '채팅방에 접근할 수 없습니다.' });
        return;
      }

      const message = await prisma.chatMessage.create({
        data: { room_id, sender_id: user_id, content },
        select: {
          message_id: true,
          room_id: true,
          sender_id: true,
          content: true,
          created_at: true,
        },
      });

      io.to(room_id).emit('chat:message', message);
    });
  });

  return io;
};
