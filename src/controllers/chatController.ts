import { Request, Response } from 'express';
import { prisma } from '../models/prismaClient';

export const GLOBAL_ROOM_ID = 'global';

// 1:1 방 ID를 참여자 쌍으로 결정적으로 생성 (중복 방 방지)
export const dmRoomId = (a: string, b: string) =>
  `dm:${[a, b].sort().join('~')}`;

// 사용자가 해당 방에 접근할 권한이 있는지 검증
export const canAccessRoom = (
  userId: string,
  room: { type: string; user_a: string | null; user_b: string | null }
) => room.type === 'global' || room.user_a === userId || room.user_b === userId;

// 내 채팅방 목록 (전체 채팅 + 내가 참여한 1:1 방)
export const listRooms = async (req: Request, res: Response) => {
  const me = req.user!.user_id;
  const rooms = await prisma.chatRoom.findMany({
    where: {
      OR: [{ type: 'global' }, { user_a: me }, { user_b: me }],
    },
    orderBy: { created_at: 'asc' },
  });
  return res.json(rooms);
};

// 1:1 채팅방 생성 또는 기존 방 반환
export const openDmRoom = async (req: Request, res: Response) => {
  const me = req.user!.user_id;
  const { target_id } = req.body;

  if (target_id === me) {
    return res.status(400).json({ message: '자기 자신과는 채팅할 수 없습니다.' });
  }
  const target = await prisma.user.findUnique({ where: { user_id: target_id } });
  if (!target || target.status !== 'active') {
    return res.status(404).json({ message: '상대 사용자를 찾을 수 없습니다.' });
  }

  const room_id = dmRoomId(me, target_id);
  const [user_a, user_b] = [me, target_id].sort() as [string, string];
  const room = await prisma.chatRoom.upsert({
    where: { room_id },
    update: {},
    create: { room_id, type: 'direct', user_a, user_b },
  });
  return res.status(201).json(room);
};

// 방 메시지 조회 (참여자 검증 후 최근 100개)
export const getMessages = async (req: Request, res: Response) => {
  const me = req.user!.user_id;
  const { id } = req.params;

  const room = await prisma.chatRoom.findUnique({ where: { room_id: id as string } });
  if (!room) {
    return res.status(404).json({ message: '채팅방을 찾을 수 없습니다.' });
  }
  if (!canAccessRoom(me, room)) {
    return res.status(403).json({ message: '채팅방에 접근할 수 없습니다.' });
  }

  const messages = await prisma.chatMessage.findMany({
    where: { room_id: room.room_id },
    orderBy: { created_at: 'asc' },
    take: 100,
    select: {
      message_id: true,
      room_id: true,
      sender_id: true,
      content: true,
      created_at: true,
    },
  });
  return res.json(messages);
};
