import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiLogin, setSession } from '../api';

export default function LoginPage({ onLogin }: { onLogin: () => void }) {
  const navigate = useNavigate();
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { token, user_id } = await apiLogin(userId, password);
      setSession(token, user_id);
      onLogin();
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : '로그인에 실패했습니다.');
      setSubmitting(false);
    }
  };

  return (
    <div className="card auth-card">
      <h1>로그인</h1>
      <form className="form" onSubmit={submit}>
        <label>아이디</label>
        <input value={userId} onChange={(e) => setUserId(e.target.value)} autoComplete="username" required autoFocus />
        <label>비밀번호</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        {error && <div className="error">⚠ {error}</div>}
        <button type="submit" disabled={submitting} style={{ marginTop: 14 }}>
          {submitting && <span className="spinner-sm" />}
          로그인
        </button>
        <div className="helper-text" style={{ textAlign: 'center' }}>
          계정이 없나요? <Link to="/register">회원가입</Link>
        </div>
      </form>
    </div>
  );
}
