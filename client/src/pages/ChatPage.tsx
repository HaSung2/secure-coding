import { FormEvent, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ChatMessage, ChatRoom, apiMessages, apiRooms, getMyId } from '../api';
import { getSocket } from '../socket';

// 1:1 방 이름을 "상대방 아이디"로 표시
const roomLabel = (room: ChatRoom, myId: string) =>
  room.type === 'global'
    ? '전체 채팅'
    : room.user_a === myId
      ? room.user_b ?? ''
      : room.user_a ?? '';

export default function ChatPage() {
  const location = useLocation();
  const initialRoom = (location.state as { room_id?: string } | null)?.room_id ?? 'global';

  const myId = getMyId() ?? '';
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [current, setCurrent] = useState<string>(initialRoom);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef(current);
  currentRef.current = current;

  // 방 목록 로드
  useEffect(() => {
    apiRooms().then(setRooms).catch(() => setError('채팅방 목록을 불러올 수 없습니다.'));
  }, []);

  // 소켓 연결 + 수신 핸들러 (현재 보고 있는 방의 메시지만 반영)
  useEffect(() => {
    const socket = getSocket();
    const onMessage = (m: ChatMessage) => {
      if (m.room_id === currentRef.current) {
        setMessages((prev) => [...prev, m]);
      }
    };
    const onError = (e: { message: string }) => setError(e.message);
    socket.on('chat:message', onMessage);
    socket.on('chat:error', onError);
    return () => {
      socket.off('chat:message', onMessage);
      socket.off('chat:error', onError);
    };
  }, []);

  // 방 변경 시: join + 이전 메시지 로드
  useEffect(() => {
    setError('');
    const socket = getSocket();
    socket.emit('room:join', current);
    apiMessages(current)
      .then(setMessages)
      .catch((e) => {
        setMessages([]);
        setError(e instanceof Error ? e.message : '메시지를 불러올 수 없습니다.');
      });
  }, [current]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = (e: FormEvent) => {
    e.preventDefault();
    const content = input.trim();
    if (!content) return;
    getSocket().emit('chat:send', { room_id: current, content });
    setInput('');
  };

  return (
    <>
      <h1>채팅</h1>
      {error && <div className="error" style={{ marginBottom: 8 }}>{error}</div>}
      <div className="chat-layout">
        <div className="chat-rooms">
          {rooms.map((r) => (
            <div
              key={r.room_id}
              className={`room ${current === r.room_id ? 'active' : ''}`}
              onClick={() => setCurrent(r.room_id)}
            >
              {r.type === 'global' ? '💬 전체 채팅' : `👤 ${roomLabel(r, myId)}`}
            </div>
          ))}
        </div>
        <div className="chat-main">
          <div className="chat-msgs">
            {messages.map((m) => (
              <div key={m.message_id} className={`msg ${m.sender_id === myId ? 'mine' : ''}`}>
                <div className="sender">{m.sender_id}</div>
                {m.content}
              </div>
            ))}
            <div ref={bottomRef} />
          </div>
          <form className="chat-input" onSubmit={send}>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="메시지를 입력하세요 (최대 1000자)"
              maxLength={1000}
            />
            <button type="submit">전송</button>
          </form>
        </div>
      </div>
    </>
  );
}
