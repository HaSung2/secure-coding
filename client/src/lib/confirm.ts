export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmText?: string;
  danger?: boolean;
}
export interface ConfirmRequest extends ConfirmOptions {
  id: number;
  resolve: (v: boolean) => void;
}
type Listener = (req: ConfirmRequest | null) => void;

let listener: Listener | null = null;
let counter = 0;

export const subscribeConfirm = (fn: Listener) => {
  listener = fn;
  return () => {
    listener = null;
  };
};

// 커스텀 확인 모달 (브라우저 기본 confirm() 대체) — Promise로 결과 반환
export const confirmDialog = (options: ConfirmOptions): Promise<boolean> =>
  new Promise((resolve) => {
    const id = ++counter;
    listener?.({ ...options, id, resolve });
  });
