import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  API_BASE,
  Product,
  apiDeleteProduct,
  apiOpenDm,
  apiProduct,
  apiReport,
  getMyId,
  getToken,
} from '../api';
import { confirmDialog } from '../lib/confirm';
import { toast } from '../lib/toast';
import { relativeTime } from '../lib/format';

// 신고 모달: 사유 필수 입력
function ReportModal({
  title,
  onSubmit,
  onClose,
}: {
  title: string;
  onSubmit: (reason: string) => Promise<void>;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (reason.trim().length < 5) {
      setError('신고 사유를 5자 이상 입력해주세요.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onSubmit(reason.trim());
      toast.success('신고가 접수되었습니다.');
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : '신고에 실패했습니다.');
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        <textarea
          rows={4}
          placeholder="신고 사유를 구체적으로 입력해주세요 (필수)"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={500}
          autoFocus
        />
        {error && <div className="error" style={{ marginTop: 8 }}>⚠ {error}</div>}
        <div className="row">
          <button className="secondary" onClick={onClose} disabled={submitting}>취소</button>
          <button className="danger" onClick={submit} disabled={submitting}>
            {submitting && <span className="spinner-sm" />}
            신고하기
          </button>
        </div>
      </div>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="card">
      <div className="detail">
        <div className="skeleton" style={{ width: 360, height: 360, maxWidth: '100%' }} />
        <div className="body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="skeleton" style={{ height: 24, width: '60%' }} />
          <div className="skeleton" style={{ height: 30, width: '35%' }} />
          <div className="skeleton" style={{ height: 80, width: '100%' }} />
        </div>
      </div>
    </div>
  );
}

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState('');
  const [reportTarget, setReportTarget] = useState<'product' | 'user' | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [connecting, setConnecting] = useState(false);

  const myId = getMyId();
  const isMine = product && product.seller_id === myId;

  useEffect(() => {
    if (!id) return;
    apiProduct(id)
      .then(setProduct)
      .catch((e) => setError(e instanceof Error ? e.message : '상품을 찾을 수 없습니다.'));
  }, [id]);

  const remove = async () => {
    if (!id) return;
    const ok = await confirmDialog({
      title: '상품 삭제',
      message: '정말 삭제하시겠습니까? 삭제한 상품은 복구할 수 없습니다.',
      confirmText: '삭제',
      danger: true,
    });
    if (!ok) return;

    setDeleting(true);
    try {
      await apiDeleteProduct(id);
      toast.success('상품이 삭제되었습니다.');
      navigate('/');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '삭제에 실패했습니다.');
      setDeleting(false);
    }
  };

  const startChat = async () => {
    if (!product) return;
    if (!getToken()) {
      navigate('/login');
      return;
    }
    setConnecting(true);
    try {
      const room = await apiOpenDm(product.seller_id);
      navigate('/chat', { state: { room_id: room.room_id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '채팅방을 열 수 없습니다.');
      setConnecting(false);
    }
  };

  if (error) return <div className="error">⚠ {error}</div>;
  if (!product) return <DetailSkeleton />;

  return (
    <div className="card">
      <div className="detail">
        {product.image_url ? (
          <img className="photo" src={`${API_BASE}${product.image_url}`} alt={product.title} />
        ) : (
          <div className="photo">사진 없음</div>
        )}
        <div className="body">
          <h1>{product.title}</h1>
          <div className="price">{product.price.toLocaleString()}원</div>
          <div className="desc">{product.description || '설명이 없습니다.'}</div>
          <div className="seller-info">
            <span>
              판매자 <b>{product.seller_id}</b>
              {product.seller?.bio && <> · {product.seller.bio}</>}
            </span>
            <span className="time">{relativeTime(product.created_at)}</span>
          </div>
          <div className="actions">
            {isMine ? (
              <>
                <Link to={`/products/${product.product_id}/edit`}>
                  <button className="secondary">수정</button>
                </Link>
                <button className="danger" onClick={remove} disabled={deleting}>
                  {deleting && <span className="spinner-sm" />}
                  삭제
                </button>
              </>
            ) : (
              <>
                <button onClick={startChat} disabled={connecting}>
                  {connecting && <span className="spinner-sm" />}
                  판매자와 채팅
                </button>
                {getToken() && (
                  <>
                    <button className="secondary" onClick={() => setReportTarget('product')}>
                      상품 신고
                    </button>
                    <button className="secondary" onClick={() => setReportTarget('user')}>
                      판매자 신고
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>
      {reportTarget && (
        <ReportModal
          title={reportTarget === 'product' ? '상품 신고' : '판매자 신고'}
          onClose={() => setReportTarget(null)}
          onSubmit={(reason) =>
            apiReport(
              reportTarget,
              reportTarget === 'product' ? product.product_id : product.seller_id,
              reason
            ).then(() => undefined)
          }
        />
      )}
    </div>
  );
}
