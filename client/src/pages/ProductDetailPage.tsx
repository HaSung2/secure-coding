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

  const submit = async () => {
    if (reason.trim().length < 5) {
      setError('신고 사유를 5자 이상 입력해주세요.');
      return;
    }
    try {
      await onSubmit(reason.trim());
      alert('신고가 접수되었습니다.');
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : '신고에 실패했습니다.');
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
        />
        {error && <div className="error" style={{ marginTop: 8 }}>{error}</div>}
        <div className="row">
          <button className="secondary" onClick={onClose}>취소</button>
          <button className="danger" onClick={submit}>신고하기</button>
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

  const myId = getMyId();
  const isMine = product && product.seller_id === myId;

  useEffect(() => {
    if (!id) return;
    apiProduct(id)
      .then(setProduct)
      .catch((e) => setError(e instanceof Error ? e.message : '상품을 찾을 수 없습니다.'));
  }, [id]);

  const remove = async () => {
    if (!id || !confirm('정말 삭제하시겠습니까?')) return;
    try {
      await apiDeleteProduct(id);
      navigate('/');
    } catch (e) {
      alert(e instanceof Error ? e.message : '삭제에 실패했습니다.');
    }
  };

  const startChat = async () => {
    if (!product) return;
    if (!getToken()) {
      navigate('/login');
      return;
    }
    try {
      const room = await apiOpenDm(product.seller_id);
      navigate('/chat', { state: { room_id: room.room_id } });
    } catch (e) {
      alert(e instanceof Error ? e.message : '채팅방을 열 수 없습니다.');
    }
  };

  if (error) return <div className="error">{error}</div>;
  if (!product) return <div style={{ color: '#888' }}>불러오는 중...</div>;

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
          <div style={{ fontSize: 13, color: '#888', marginBottom: 16 }}>
            판매자: <b>{product.seller_id}</b>
            {product.seller?.bio && <> — {product.seller.bio}</>}
          </div>
          <div className="actions">
            {isMine ? (
              <>
                <Link to={`/products/${product.product_id}/edit`}>
                  <button className="secondary">수정</button>
                </Link>
                <button className="danger" onClick={remove}>삭제</button>
              </>
            ) : (
              <>
                <button onClick={startChat}>판매자와 채팅</button>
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
