import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiLogin, setSession } from '../api';

export default function LoginPage({ onLogin }: { onLogin: () => void }) {
  const navigate = useNavigate();
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const { token, user_id } = await apiLogin(userId, password);
      setSession(token, user_id);
      onLogin();
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : '로그인에 실패했습니다.');
    }
  };

  return (
    <div className="card" style={{ maxWidth: 420, margin: '40px auto' }}>
      <h1>로그인</h1>
      <form className="form" onSubmit={submit}>
        <label>아이디</label>
        <input value={userId} onChange={(e) => setUserId(e.target.value)} autoComplete="username" required />
        <label>비밀번호</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        {error && <div className="error">{error}</div>}
        <button type="submit">로그인</button>
        <div style={{ fontSize: 13, color: '#777' }}>
          계정이 없나요? <Link to="/register" style={{ color: '#ff6f0f' }}>회원가입</Link>
        </div>
      </form>
    </div>
  );
}
