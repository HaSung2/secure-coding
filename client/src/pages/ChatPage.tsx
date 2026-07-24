import { FormEvent, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ChatMessage, ChatRoom, apiMessages, apiRooms, getMyId } from '../api';
import { getSocket } from '../socket';
import { avatarColor, formatClock } from '../lib/format';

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
  const [rooms, setRooms] = useState<ChatRoom[] | null>(null);
  const [current, setCurrent] = useState<string>(initialRoom);
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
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
        setMessages((prev) => [...(prev ?? []), m]);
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
    setMessages(null);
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
      {error && <div className="error" style={{ marginBottom: 12 }}>⚠ {error}</div>}
      <div className="chat-layout">
        <div className="chat-rooms">
          {!rooms && (
            <div className="stack" style={{ gap: 6, padding: 6 }}>
              <div className="skeleton" style={{ height: 42 }} />
              <div className="skeleton" style={{ height: 42 }} />
            </div>
          )}
          {rooms?.map((r) => {
            const label = r.type === 'global' ? '전체 채팅' : roomLabel(r, myId);
            const isGlobal = r.type === 'global';
            return (
              <div
                key={r.room_id}
                className={`room ${current === r.room_id ? 'active' : ''}`}
                onClick={() => setCurrent(r.room_id)}
              >
                <span
                  className="room-icon"
                  style={isGlobal ? undefined : { background: avatarColor(label), color: '#fff' }}
                >
                  {isGlobal ? '💬' : label.slice(0, 1).toUpperCase()}
                </span>
                <span className="room-name">{label}</span>
              </div>
            );
          })}
        </div>
        <div className="chat-main">
          {!messages ? (
            <div className="loading"><div className="spinner" /></div>
          ) : messages.length === 0 ? (
            <div className="chat-empty">아직 메시지가 없습니다. 첫 메시지를 보내보세요.</div>
          ) : (
            <div className="chat-msgs">
              {messages.map((m, i) => {
                const mine = m.sender_id === myId;
                const grouped = i > 0 && messages[i - 1]!.sender_id === m.sender_id;
                return (
                  <div key={m.message_id} className={`msg-row ${mine ? 'mine' : ''} ${grouped ? 'grouped' : ''}`}>
                    {!mine && (
                      <div
                        className={`msg-avatar ${grouped ? 'hidden' : ''}`}
                        style={{ background: avatarColor(m.sender_id) }}
                      >
                        {m.sender_id.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="msg-col">
                      {!mine && !grouped && <div className="sender">{m.sender_id}</div>}
                      <div className="msg">{m.content}</div>
                      <div className="msg-time">{formatClock(m.created_at)}</div>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>
          )}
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
