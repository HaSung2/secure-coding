export type ToastItem = { id: number; message: string; type: 'success' | 'error' };
type Listener = (items: ToastItem[]) => void;

let items: ToastItem[] = [];
let listeners: Listener[] = [];
let counter = 0;

const emit = () => listeners.forEach((l) => l(items));

export const subscribeToast = (fn: Listener) => {
  listeners.push(fn);
  fn(items);
  return () => {
    listeners = listeners.filter((l) => l !== fn);
  };
};

const push = (message: string, type: ToastItem['type']) => {
  const id = ++counter;
  items = [...items, { id, message, type }];
  emit();
  setTimeout(() => {
    items = items.filter((i) => i.id !== id);
    emit();
  }, 3200);
};

export const toast = {
  success: (message: string) => push(message, 'success'),
  error: (message: string) => push(message, 'error'),
};
