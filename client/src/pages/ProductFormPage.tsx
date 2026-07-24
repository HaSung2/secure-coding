import { DragEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { API_BASE, apiCreateProduct, apiProduct, apiUpdateProduct, getMyId } from '../api';
import { toast } from '../lib/toast';

function ImageDropzone({
  preview,
  onFile,
  onClear,
}: {
  preview: string | null;
  onFile: (file: File) => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFile(file);
  };

  return (
    <div
      className={`dropzone ${dragOver ? 'drag-over' : ''}`}
      onClick={() => !preview && inputRef.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
        }}
      />
      {preview ? (
        <div className="dz-preview">
          <img src={preview} alt="상품 사진 미리보기" />
          <button
            type="button"
            className="dz-remove"
            onClick={(e) => { e.stopPropagation(); onClear(); }}
            aria-label="사진 제거"
          >
            ✕
          </button>
        </div>
      ) : (
        <div className="dz-empty">
          <span className="dz-icon">📷</span>
          클릭하거나 이미지를 끌어다 놓으세요
          <span style={{ color: 'var(--text-faint)' }}>jpg / png / gif / webp · 5MB 이하</span>
        </div>
      )}
    </div>
  );
}

export default function ProductFormPage({ edit = false }: { edit?: boolean }) {
  const navigate = useNavigate();
  const { id } = useParams();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loaded, setLoaded] = useState(!edit);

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
          if (p.image_url) setPreview(`${API_BASE}${p.image_url}`);
          setLoaded(true);
        })
        .catch(() => navigate('/'));
    }
  }, [edit, id, navigate]);

  // 미리보기 URL 정리 (메모리 누수 방지)
  useEffect(() => {
    return () => {
      if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const handleFile = (file: File) => {
    setImage(file);
    setPreview(URL.createObjectURL(file));
  };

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

    setSubmitting(true);
    try {
      if (edit && id) {
        await apiUpdateProduct(id, form);
        toast.success('상품이 수정되었습니다.');
        navigate(`/products/${id}`);
      } else {
        const p = await apiCreateProduct(form);
        toast.success('상품이 등록되었습니다.');
        navigate(`/products/${p.product_id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '저장에 실패했습니다.');
      setSubmitting(false);
    }
  };

  if (!loaded) {
    return (
      <div className="card" style={{ maxWidth: 540, margin: '0 auto' }}>
        <div className="skeleton" style={{ height: 24, width: '40%', marginBottom: 20 }} />
        <div className="skeleton" style={{ height: 200, width: '100%' }} />
      </div>
    );
  }

  return (
    <div className="card" style={{ maxWidth: 540, margin: '0 auto' }}>
      <h1>{edit ? '상품 수정' : '상품 등록'}</h1>
      <form className="form" style={{ maxWidth: '100%' }} onSubmit={submit}>
        <label>상품 사진</label>
        <ImageDropzone
          preview={preview}
          onFile={handleFile}
          onClear={() => { setImage(null); setPreview(null); }}
        />
        <label>상품명</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="예: 애플워치 SE 2세대" required autoFocus />
        <label>설명</label>
        <textarea rows={5} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} placeholder="상품 상태, 구매 시기 등을 자세히 적어주세요" />
        <label>가격 (원)</label>
        <input type="number" min={0} step={1} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0" required />
        {price !== '' && !Number.isNaN(Number(price)) && (
          <div className="helper-text">{Number(price).toLocaleString()}원</div>
        )}
        {error && <div className="error">⚠ {error}</div>}
        <button type="submit" disabled={submitting} style={{ marginTop: 8, alignSelf: 'flex-start' }}>
          {submitting && <span className="spinner-sm" />}
          {edit ? '수정하기' : '등록하기'}
        </button>
      </form>
    </div>
  );
}
