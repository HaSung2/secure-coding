import { FormEvent, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { apiCreateProduct, apiProduct, apiUpdateProduct, getMyId } from '../api';

export default function ProductFormPage({ edit = false }: { edit?: boolean }) {
  const navigate = useNavigate();
  const { id } = useParams();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (edit && id) {
      apiProduct(id)
        .then((p) => {
          if (p.seller_id !== getMyId()) {
            navigate('/');
            return;
          }
          setTitle(p.title);
          setDescription(p.description);
          setPrice(String(p.price));
        })
        .catch(() => navigate('/'));
    }
  }, [edit, id, navigate]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const priceNum = Number(price);
    if (!Number.isInteger(priceNum) || priceNum < 0) {
      setError('가격은 0 이상의 정수여야 합니다.');
      return;
    }
    const form = new FormData();
    form.append('title', title);
    form.append('description', description);
    form.append('price', String(priceNum));
    if (image) form.append('image', image);

    try {
      if (edit && id) {
        await apiUpdateProduct(id, form);
        navigate(`/products/${id}`);
      } else {
        const p = await apiCreateProduct(form);
        navigate(`/products/${p.product_id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '저장에 실패했습니다.');
    }
  };

  return (
    <div className="card" style={{ maxWidth: 520, margin: '0 auto' }}>
      <h1>{edit ? '상품 수정' : '상품 등록'}</h1>
      <form className="form" style={{ maxWidth: '100%' }} onSubmit={submit}>
        <label>상품명</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} required />
        <label>설명</label>
        <textarea rows={5} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />
        <label>가격 (원)</label>
        <input type="number" min={0} step={1} value={price} onChange={(e) => setPrice(e.target.value)} required />
        <label>상품 사진 (jpg/png/gif/webp, 5MB 이하)</label>
        <input
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp"
          onChange={(e) => setImage(e.target.files?.[0] ?? null)}
        />
        {error && <div className="error">{error}</div>}
        <button type="submit">{edit ? '수정하기' : '등록하기'}</button>
      </form>
    </div>
  );
}
