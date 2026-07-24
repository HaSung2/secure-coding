import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { API_BASE, Product, apiProducts } from '../api';
import { relativeTime } from '../lib/format';

function SkeletonGrid() {
  return (
    <div className="grid">
      {Array.from({ length: 8 }).map((_, i) => (
        <div className="skeleton-card" key={i}>
          <div className="skeleton" />
          <div className="skeleton-lines">
            <div className="skeleton" />
            <div className="skeleton" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function ProductListPage() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiProducts()
      .then(setProducts)
      .catch((e) => setError(e instanceof Error ? e.message : '불러오기 실패'));
  }, []);

  return (
    <>
      <h1>판매 중인 상품</h1>
      {error && <div className="error">⚠ {error}</div>}
      {!products && !error && <SkeletonGrid />}
      {products && products.length === 0 && (
        <div className="empty">
          <div className="empty-icon">📦</div>
          아직 등록된 상품이 없습니다.
        </div>
      )}
      {products && products.length > 0 && (
        <div className="grid">
          {products.map((p) => (
            <Link to={`/products/${p.product_id}`} key={p.product_id} className="product-card">
              <div className="thumb-wrap">
                {p.image_url ? (
                  <img className="thumb" src={`${API_BASE}${p.image_url}`} alt={p.title} loading="lazy" />
                ) : (
                  <div className="thumb-empty">사진 없음</div>
                )}
              </div>
              <div className="info">
                <div className="title">{p.title}</div>
                <div className="price">{p.price.toLocaleString()}원</div>
                <div className="seller">
                  <span>{p.seller_id}</span>
                  <span>{relativeTime(p.created_at)}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
