import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { clearSession, getMyId, getToken } from './api';
import { closeSocket } from './socket';
import ToastHost from './components/ToastHost';
import ConfirmHost from './components/ConfirmHost';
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

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `link${isActive ? ' active' : ''}`;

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
        <NavLink to="/" className="logo" end>
          <span className="logo-mark">🥕</span>
          Tiny 중고마켓
        </NavLink>
        <NavLink to="/" className={navLinkClass} end>상품</NavLink>
        {myId && <NavLink to="/products/new" className={navLinkClass}>판매하기</NavLink>}
        {myId && <NavLink to="/chat" className={navLinkClass}>채팅</NavLink>}
        {myId && <NavLink to="/me" className={navLinkClass}>마이페이지</NavLink>}
        <div className="spacer" />
        {myId ? (
          <>
            <span className="me"><b>{myId}</b> 님</span>
            <button className="secondary sm" onClick={logout}>로그아웃</button>
          </>
        ) : (
          <>
            <NavLink to="/login" className={navLinkClass}>로그인</NavLink>
            <NavLink to="/register" className={navLinkClass}>회원가입</NavLink>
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
      <ToastHost />
      <ConfirmHost />
    </>
  );
}
