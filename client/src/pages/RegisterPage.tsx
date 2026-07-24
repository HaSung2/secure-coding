import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRegister } from '../api';
import { toast } from '../lib/toast';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    // 클라이언트 측 1차 검증 (서버에서도 동일하게 재검증됨)
    if (!/^[a-zA-Z0-9_]{4,20}$/.test(userId)) {
      setError('아이디는 영문/숫자/밑줄 4~20자여야 합니다.');
      return;
    }
    if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
      setError('비밀번호는 영문과 숫자를 포함해 8자 이상이어야 합니다.');
      return;
    }
    if (password !== confirm) {
      setError('비밀번호 확인이 일치하지 않습니다.');
      return;
    }
    setSubmitting(true);
    try {
      await apiRegister(userId, password);
      toast.success('회원가입이 완료되었습니다. 로그인해주세요.');
      navigate('/login');
    } catch (err) {
      setError(err instanceof Error ? err.message : '회원가입에 실패했습니다.');
      setSubmitting(false);
    }
  };

  return (
    <div className="card auth-card">
      <h1>회원가입</h1>
      <form className="form" onSubmit={submit}>
        <label>아이디 (영문/숫자/밑줄 4~20자)</label>
        <input value={userId} onChange={(e) => setUserId(e.target.value)} autoComplete="username" required autoFocus />
        <label>비밀번호 (영문+숫자 포함 8자 이상)</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
        <label>비밀번호 확인</label>
        <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
        {error && <div className="error">⚠ {error}</div>}
        <button type="submit" disabled={submitting} style={{ marginTop: 14 }}>
          {submitting && <span className="spinner-sm" />}
          가입하기
        </button>
        <div className="helper-text" style={{ textAlign: 'center' }}>
          이미 계정이 있나요? <Link to="/login">로그인</Link>
        </div>
      </form>
    </div>
  );
}
