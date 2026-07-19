// Socket.IO 채팅 검증: 인증, 전체 채팅, 1:1 채팅, 비인가 접근 차단

const { io } = require('socket.io-client');

const B = 'http://localhost:8000';
let pass = 0, fail = 0;
const check = (desc, ok) => {
  if (ok) { pass++; console.log(`PASS: ${desc}`); }
  else { fail++; console.log(`FAIL: ${desc}`); }
};

const login = async (user_id, password) => {
  const r = await fetch(`${B}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id, password }),
  });
  return (await r.json()).token;
};

const connect = (token) =>
  new Promise((resolve, reject) => {
    const s = io(B, { auth: { token }, transports: ['websocket'] });
    s.on('connect', () => resolve(s));
    s.on('connect_error', (e) => reject(e));
    setTimeout(() => reject(new Error('timeout')), 5000);
  });

(async () => {
  const ta = await login('user_a', 'newpass123');
  const tb = await login('user_b', 'password1');
  const tc = await login('user_c', 'password1');

  // 1. 미인증 소켓 연결 거부
  try {
    await connect('invalid-token');
    check('미인증 소켓 연결 거부', false);
  } catch {
    check('미인증 소켓 연결 거부', true);
  }

  const sa = await connect(ta);
  const sb = await connect(tb);
  const sc = await connect(tc);
  check('인증 소켓 연결 성공', true);

  // 2. 전체 채팅: user_a 발신 → user_b 수신
  const globalMsg = new Promise((res) => sb.once('chat:message', res));
  sa.emit('chat:send', { room_id: 'global', content: '전체 채팅 테스트' });
  const gm = await globalMsg;
  check('전체 채팅 송수신', gm.content === '전체 채팅 테스트' && gm.sender_id === 'user_a');

  // 3. 1:1 채팅방 생성 (REST) 후 소켓 join → 메시지 교환
  const r = await fetch(`${B}/api/chat/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ta}` },
    body: JSON.stringify({ target_id: 'user_b' }),
  });
  const room = await r.json();
  sa.emit('room:join', room.room_id);
  sb.emit('room:join', room.room_id);
  await new Promise((res) => setTimeout(res, 300));

  const dmMsg = new Promise((res) => sb.once('chat:message', res));
  sa.emit('chat:send', { room_id: room.room_id, content: '1:1 채팅 테스트' });
  const dm = await dmMsg;
  check('1:1 채팅 송수신', dm.content === '1:1 채팅 테스트' && dm.room_id === room.room_id);

  // 4. 제3자(user_c)가 남의 1:1 방에 join/발신 시도 → 차단
  const err1 = new Promise((res) => sc.once('chat:error', res));
  sc.emit('room:join', room.room_id);
  await err1;
  check('제3자 1:1방 join 차단', true);

  let leaked = false;
  sb.once('chat:message', (m) => {
    if (m.sender_id === 'user_c') leaked = true;
  });
  const err2 = new Promise((res) => sc.once('chat:error', res));
  sc.emit('chat:send', { room_id: room.room_id, content: '침투 시도' });
  await err2;
  await new Promise((res) => setTimeout(res, 300));
  check('제3자 1:1방 메시지 발신 차단', !leaked);

  // 5. 악성 페이로드 (초과 길이) 거부
  const err3 = new Promise((res) => sa.once('chat:error', res));
  sa.emit('chat:send', { room_id: 'global', content: 'x'.repeat(2000) });
  await err3;
  check('메시지 길이 초과 거부', true);

  // 6. 메시지 DB 영속화 확인
  const mr = await fetch(`${B}/api/chat/rooms/global/messages`, {
    headers: { Authorization: `Bearer ${ta}` },
  });
  const msgs = await mr.json();
  check('메시지 DB 저장 확인', msgs.some((m) => m.content === '전체 채팅 테스트'));

  console.log(`\n결과: PASS ${pass} / FAIL ${fail}`);
  sa.close(); sb.close(); sc.close();
  process.exit(fail > 0 ? 1 : 0);
})().catch((e) => {
  console.error('테스트 실패:', e.message);
  process.exit(1);
});
