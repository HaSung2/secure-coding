import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Me,
  Product,
  apiChangePassword,
  apiMe,
  apiMyProducts,
  apiUpdateBio,
} from '../api';

export default function MyPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [bio, setBio] = useState('');
  const [bioMsg, setBioMsg] = useState('');
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    apiMe().then((m) => {
      setMe(m);
      setBio(m.bio);
    });
    apiMyProducts().then(setProducts);
  }, []);

  const saveBio = async (e: FormEvent) => {
    e.preventDefault();
    setBioMsg('');
    await apiUpdateBio(bio);
    setBioMsg('소개글이 저장되었습니다.');
  };

  const changePw = async (e: FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (newPw.length < 8 || !/[a-zA-Z]/.test(newPw) || !/[0-9]/.test(newPw)) {
      setPwMsg({ ok: false, text: '새 비밀번호는 영문과 숫자를 포함해 8자 이상이어야 합니다.' });
      return;
    }
    try {
      await apiChangePassword(curPw, newPw);
      setPwMsg({ ok: true, text: '비밀번호가 변경되었습니다.' });
      setCurPw('');
      setNewPw('');
    } catch (e) {
      setPwMsg({ ok: false, text: e instanceof Error ? e.message : '변경에 실패했습니다.' });
    }
  };

  if (!me) return <div style={{ color: '#888' }}>불러오는 중...</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="card">
        <h2>내 정보</h2>
        <div style={{ fontSize: 14, marginBottom: 12 }}>
          아이디: <b>{me.user_id}</b>
          <span className="badge" style={{ marginLeft: 8 }}>{me.status}</span>
        </div>
        <form className="form" onSubmit={saveBio}>
          <label>소개글</label>
          <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} maxLength={500} />
          {bioMsg && <div className="success">{bioMsg}</div>}
          <button type="submit">소개글 저장</button>
        </form>
      </div>

      <div className="card">
        <h2>비밀번호 변경</h2>
        <form className="form" onSubmit={changePw}>
          <label>현재 비밀번호</label>
          <input type="password" value={curPw} onChange={(e) => setCurPw(e.target.value)} autoComplete="current-password" required />
          <label>새 비밀번호</label>
          <input type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} autoComplete="new-password" required />
          {pwMsg && <div className={pwMsg.ok ? 'success' : 'error'}>{pwMsg.text}</div>}
          <button type="submit">비밀번호 변경</button>
        </form>
      </div>

      <div className="card">
        <h2>내가 등록한 상품</h2>
        {products.length === 0 && <div style={{ color: '#888', fontSize: 14 }}>등록한 상품이 없습니다.</div>}
        {products.map((p) => (
          <div className="list-row" key={p.product_id}>
            <Link to={`/products/${p.product_id}`} style={{ flex: 1 }}>
              {p.title} — {p.price.toLocaleString()}원
            </Link>
            <span className={`badge ${p.status === 'blocked' ? 'blocked' : ''}`}>
              {p.status === 'active' ? '판매중' : p.status === 'blocked' ? '신고로 차단됨' : p.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
