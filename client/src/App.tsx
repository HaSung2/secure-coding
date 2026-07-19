import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { clearSession, getMyId, getToken } from './api';
import { closeSocket } from './socket';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ProductListPage from './pages/ProductListPage';
import ProductDetailPage from './pages/ProductDetailPage';
import ProductFormPage from './pages/ProductFormPage';
import MyPage from './pages/MyPage';
import ChatPage from './pages/ChatPage';

// 로그인이 필요한 페이지 래퍼
const Private = ({ children }: { children: JSX.Element }) =>
  getToken() ? children : <Navigate to="/login" replace />;

export default function App() {
  const navigate = useNavigate();
  // 로그인/로그아웃 시 네비게이션 갱신용
  const [, setTick] = useState(0);
  const refresh = () => setTick((t) => t + 1);

  const myId = getMyId();

  const logout = () => {
    clearSession();
    closeSocket();
    refresh();
    navigate('/login');
  };

  return (
    <>
      <nav className="nav">
        <Link to="/" className="logo">🥕 Tiny 중고마켓</Link>
        <Link to="/" className="link">상품</Link>
        {myId && <Link to="/products/new" className="link">판매하기</Link>}
        {myId && <Link to="/chat" className="link">채팅</Link>}
        {myId && <Link to="/me" className="link">마이페이지</Link>}
        <div className="spacer" />
        {myId ? (
          <>
            <span className="me">{myId} 님</span>
            <button className="secondary sm" onClick={logout}>로그아웃</button>
          </>
        ) : (
          <>
            <Link to="/login" className="link">로그인</Link>
            <Link to="/register" className="link">회원가입</Link>
          </>
        )}
      </nav>
      <div className="container">
        <Routes>
          <Route path="/" element={<ProductListPage />} />
          <Route path="/login" element={<LoginPage onLogin={refresh} />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/products/new" element={<Private><ProductFormPage /></Private>} />
          <Route path="/products/:id" element={<ProductDetailPage />} />
          <Route path="/products/:id/edit" element={<Private><ProductFormPage edit /></Private>} />
          <Route path="/me" element={<Private><MyPage /></Private>} />
          <Route path="/chat" element={<Private><ChatPage /></Private>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </>
  );
}
