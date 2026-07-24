import { useEffect, useState } from 'react';
import { ConfirmRequest, subscribeConfirm } from '../lib/confirm';

// 브라우저 기본 confirm() 대신 사용하는 인앱 확인 모달 (App 최상단에 한 번만 마운트)
export default function ConfirmHost() {
  const [req, setReq] = useState<ConfirmRequest | null>(null);
  useEffect(() => subscribeConfirm(setReq), []);

  if (!req) return null;

  const close = (result: boolean) => {
    req.resolve(result);
    setReq(null);
  };

  return (
    <div className="modal-back" onClick={() => close(false)}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>{req.title ?? '확인'}</h2>
        <p className="confirm-message">{req.message}</p>
        <div className="row">
          <button className="secondary" onClick={() => close(false)}>취소</button>
          <button className={req.danger ? 'danger' : ''} onClick={() => close(true)}>
            {req.confirmText ?? '확인'}
          </button>
        </div>
      </div>
    </div>
  );
}
