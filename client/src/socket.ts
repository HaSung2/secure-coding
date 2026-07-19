import { io, Socket } from 'socket.io-client';
import { API_BASE, getToken } from './api';

let socket: Socket | null = null;

// 로그인 토큰으로 인증된 소켓 싱글턴
export const getSocket = (): Socket => {
  if (!socket || !socket.connected) {
    socket?.close();
    socket = io(API_BASE, {
      auth: { token: getToken() },
      transports: ['websocket'],
    });
  }
  return socket;
};

export const closeSocket = () => {
  socket?.close();
  socket = null;
};
