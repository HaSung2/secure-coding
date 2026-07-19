// API 클라이언트: JWT 토큰 첨부 + 에러 메시지 추상화 처리
export const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';

export const getToken = () => localStorage.getItem('token');
export const getMyId = () => localStorage.getItem('user_id');

export const setSession = (token: string, user_id: string) => {
  localStorage.setItem('token', token);
  localStorage.setItem('user_id', user_id);
};

export const clearSession = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user_id');
};

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const request = async <T>(path: string, options: RequestInit = {}): Promise<T> => {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (options.body && typeof options.body === 'string') {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE}/api${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // 세션 만료 시 자동 로그아웃
    if (res.status === 401 && token) clearSession();
    throw new ApiError(res.status, data.message ?? '요청에 실패했습니다.');
  }
  return data as T;
};

// ── 타입 ──
export interface Product {
  product_id: string;
  seller_id: string;
  title: string;
  description: string;
  price: number;
  image_url: string | null;
  status: string;
  created_at: string;
  seller?: { user_id: string; bio: string };
}

export interface Me {
  user_id: string;
  bio: string;
  status: string;
  created_at: string;
}

export interface ChatRoom {
  room_id: string;
  type: 'global' | 'direct';
  user_a: string | null;
  user_b: string | null;
}

export interface ChatMessage {
  message_id: string;
  room_id: string;
  sender_id: string;
  content: string;
  created_at: string;
}

// ── 인증 ──
export const apiRegister = (user_id: string, password: string) =>
  request<{ message: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ user_id, password }),
  });

export const apiLogin = (user_id: string, password: string) =>
  request<{ token: string; user_id: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ user_id, password }),
  });

// ── 마이페이지 ──
export const apiMe = () => request<Me>('/users/me');
export const apiUpdateBio = (bio: string) =>
  request<{ message: string }>('/users/me', {
    method: 'PATCH',
    body: JSON.stringify({ bio }),
  });
export const apiChangePassword = (current_password: string, new_password: string) =>
  request<{ message: string }>('/users/me/password', {
    method: 'PATCH',
    body: JSON.stringify({ current_password, new_password }),
  });

// ── 상품 ──
export const apiProducts = () => request<Product[]>('/products');
export const apiMyProducts = () => request<Product[]>('/products/mine');
export const apiProduct = (id: string) => request<Product>(`/products/${id}`);
export const apiCreateProduct = (form: FormData) =>
  request<Product>('/products', { method: 'POST', body: form });
export const apiUpdateProduct = (id: string, form: FormData) =>
  request<Product>(`/products/${id}`, { method: 'PATCH', body: form });
export const apiDeleteProduct = (id: string) =>
  request<{ message: string }>(`/products/${id}`, { method: 'DELETE' });

// ── 신고 ──
export const apiReport = (target_type: 'user' | 'product', target_id: string, reason: string) =>
  request<{ message: string }>('/reports', {
    method: 'POST',
    body: JSON.stringify({ target_type, target_id, reason }),
  });

// ── 채팅 ──
export const apiRooms = () => request<ChatRoom[]>('/chat/rooms');
export const apiOpenDm = (target_id: string) =>
  request<ChatRoom>('/chat/rooms', {
    method: 'POST',
    body: JSON.stringify({ target_id }),
  });
export const apiMessages = (room_id: string) =>
  request<ChatMessage[]>(`/chat/rooms/${encodeURIComponent(room_id)}/messages`);
