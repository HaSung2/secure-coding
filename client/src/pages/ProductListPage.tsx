import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { API_BASE, Product, apiProducts } from '../api';

export default function ProductListPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    apiProducts()
      .then(setProducts)
      .catch((e) => setError(e instanceof Error ? e.message : '불러오기 실패'));
  }, []);

  return (
    <>
      <h1>판매 중인 상품</h1>
      {error && <div className="error">{error}</div>}
      {products.length === 0 && !error && (
        <div style={{ color: '#888', fontSize: 14 }}>등록된 상품이 없습니다.</div>
      )}
      <div className="grid">
        {products.map((p) => (
          <Link to={`/products/${p.product_id}`} key={p.product_id} className="product-card">
            {p.image_url ? (
              <img className="thumb" src={`${API_BASE}${p.image_url}`} alt={p.title} />
            ) : (
              <div className="thumb">사진 없음</div>
            )}
            <div className="info">
              <div className="title">{p.title}</div>
              <div className="price">{p.price.toLocaleString()}원</div>
              <div className="seller">판매자 {p.seller_id}</div>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
