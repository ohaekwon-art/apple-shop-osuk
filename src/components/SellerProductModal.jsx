import { useEffect, useState } from 'react';
import { Plus, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { uploadImage } from '../lib/api';
import { APPLE_ILLUSTRATION_PRESETS, CULTIVAR_QUICK_PRESETS } from '../lib/format';

function makeEmptyVariant(idx = 1) {
  return {
    id: '',
    label: idx === 1 ? '실속 가정용 5kg (16~20과)' : `옵션 ${idx}`,
    weightKg: 5,
    grade: '가정용',
    price: 30000,
    compareAtPrice: '',
    stock: 15,
    isActive: true,
  };
}

export function SellerProductModal({
  open,
  pin,
  categories,
  editingProduct,
  onClose,
  onSave,
}) {
  const defaultCategoryId = editingProduct?.categoryId || categories[0]?.id || 'apples';

  const [categoryId, setCategoryId] = useState(defaultCategoryId);
  const [name, setName] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [badgesText, setBadgesText] = useState('산지직송');
  const [imageUrl, setImageUrl] = useState('/images/apples/fuji.svg');
  const [status, setStatus] = useState('active');
  const [featured, setFeatured] = useState(true);
  const [attributes, setAttributes] = useState({});
  const [variants, setVariants] = useState([makeEmptyVariant(1)]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingProduct) {
      setCategoryId(editingProduct.categoryId);
      setName(editingProduct.name || '');
      setSubtitle(editingProduct.subtitle || '');
      setDescription(editingProduct.description || '');
      setBadgesText((editingProduct.badges || []).join(', '));
      setImageUrl(editingProduct.imageUrl || '/images/apples/fuji.svg');
      setStatus(editingProduct.status || 'active');
      setFeatured(Boolean(editingProduct.featured));
      setAttributes({ ...(editingProduct.attributes || {}) });
      setVariants(
        (editingProduct.variants || []).map((v) => ({
          ...v,
          compareAtPrice: v.compareAtPrice ?? '',
        }))
      );
    } else {
      setCategoryId(categories[0]?.id || 'apples');
      setName('');
      setSubtitle('');
      setDescription('');
      setBadgesText('제철사과, 산지직송');
      setImageUrl('/images/apples/fuji.svg');
      setStatus('active');
      setFeatured(true);
      setAttributes({});
      setVariants([
        {
          id: '',
          label: '실속 가정용 5kg (16~20과)',
          weightKg: 5,
          grade: '가정용',
          price: 32000,
          compareAtPrice: '',
          stock: 20,
          isActive: true,
        },
        {
          id: '',
          label: '정품 선물용 5kg (특상 · 12~14과)',
          weightKg: 5,
          grade: '선물용 특상',
          price: 45000,
          compareAtPrice: '',
          stock: 10,
          isActive: true,
        },
      ]);
    }
  }, [open, editingProduct, categories]);

  if (!open) return null;

  const activeCategory = categories.find((c) => c.id === categoryId) || categories[0];
  const schema = activeCategory?.attributeSchema || [];

  function applyCultivarPreset(preset) {
    setName(preset.name);
    setSubtitle(preset.subtitle);
    setDescription(preset.description);
    setImageUrl(preset.imageUrl);
    setBadgesText(preset.badges.join(', '));
    setAttributes({ ...preset.attributes });
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = await uploadImage(pin, {
        mimeType: file.type,
        dataBase64: dataUrl,
      });
      setImageUrl(res.url);
    } catch (err) {
      setError(err.message || '이미지 업로드에 실패했습니다.');
    } finally {
      setUploading(false);
    }
  }

  function updateVariant(idx, field, value) {
    setVariants((prev) =>
      prev.map((v, i) => (i === idx ? { ...v, [field]: value } : v))
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        categoryId,
        name,
        subtitle,
        description,
        badges: badgesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        imageUrl,
        status,
        featured,
        attributes,
        variants: variants.map((v) => ({
          ...v,
          price: Number(v.price),
          stock: Number(v.stock),
          weightKg: v.weightKg === '' || v.weightKg === null ? null : Number(v.weightKg),
          compareAtPrice:
            v.compareAtPrice === '' || v.compareAtPrice === null
              ? null
              : Number(v.compareAtPrice),
        })),
      };
      await onSave(payload, editingProduct?.id);
      onClose();
    } catch (err) {
      setError(err.message || '상품 저장 중 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{editingProduct ? `상품 수정 — ${editingProduct.name}` : '새 사과(상품) 간편 등록'}</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          {!editingProduct && categoryId === 'apples' ? (
            <div className="attr-box" style={{ marginBottom: 18, background: 'var(--orchard-soft)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: '0.88rem', marginBottom: 8, color: 'var(--orchard)' }}>
                <Sparkles size={15} />
                원클릭 품종 채우기 (클릭하면 당도·특징·설명이 자동 입력됩니다)
              </div>
              <div className="chip-row">
                {CULTIVAR_QUICK_PRESETS.map((preset) => (
                  <button
                    key={preset.key}
                    type="button"
                    className="chip"
                    style={{ background: '#fff' }}
                    onClick={() => applyCultivarPreset(preset)}
                  >
                    + {preset.label} 불러오기
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <form className="form-grid" onSubmit={handleSubmit}>
            <div className="form-row-2">
              <div className="field">
                <label>카테고리</label>
                <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name} {!cat.active ? '(비활성)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>판매 상태</label>
                <select value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="active">판매중</option>
                  <option value="soldout">품절</option>
                  <option value="hidden">숨김 (구매자 비노출)</option>
                </select>
              </div>
            </div>

            <div className="form-row-2">
              <div className="field">
                <label>상품명 *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="예: 청송 고랭지 꿀부사"
                />
              </div>
              <div className="field">
                <label>강조 배지 (쉼표로 구분)</label>
                <input
                  value={badgesText}
                  onChange={(e) => setBadgesText(e.target.value)}
                  placeholder="예: 고당도, 산지직송, 선물추천"
                />
              </div>
            </div>

            <div className="field">
              <label>한 줄 소개</label>
              <input
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="예: 아삭한 식감과 진한 꿀박힘이 매력적인 저장사과"
              />
            </div>

            <div className="field">
              <label>상세 설명</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="사과의 재배 환경, 맛 특징, 추천 용도를 적어주세요."
              />
            </div>

            {/* Image Upload & Preset Picker */}
            <div className="attr-box">
              <div className="attr-label" style={{ marginBottom: 8, fontWeight: 700 }}>
                상품 사진 등록
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
                <img
                  src={imageUrl}
                  alt="미리보기"
                  style={{ width: 96, height: 76, borderRadius: 10, objectFit: 'cover', border: '1px solid var(--border)' }}
                />
                <div style={{ display: 'grid', gap: 8, flex: 1 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                    <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                      <Upload size={14} />
                      {uploading ? '업로드 중...' : '직접 사진 올리기'}
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={handleFileUpload}
                      />
                    </label>
                    <select
                      className="select-control"
                      style={{ padding: '6px 10px', fontSize: '0.83rem' }}
                      value={
                        APPLE_ILLUSTRATION_PRESETS.some((p) => p.url === imageUrl) ? imageUrl : ''
                      }
                      onChange={(e) => {
                        if (e.target.value) setImageUrl(e.target.value);
                      }}
                    >
                      <option value="">기본 품종 일러스트 선택...</option>
                      {APPLE_ILLUSTRATION_PRESETS.map((p) => (
                        <option key={p.url} value={p.url}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div style={{ fontSize: '0.77rem', color: 'var(--text-soft)' }}>
                    휴대폰이나 PC에서 찍은 실제 사과 사진(JPG/PNG/WEBP, 최대 5MB)을 바로 올릴 수 있습니다.
                  </div>
                </div>
              </div>
            </div>

            {/* Dynamic Category Attribute Fields */}
            {schema.length > 0 ? (
              <div className="attr-box">
                <div className="attr-label" style={{ marginBottom: 10, fontWeight: 700 }}>
                  {activeCategory.name} 상세 정보
                </div>
                <div className="form-row-2">
                  {schema.map((field) => (
                    <div key={field.key} className="field">
                      <label>{field.label}</label>
                      {field.type === 'select' ? (
                        <select
                          value={attributes[field.key] ?? ''}
                          onChange={(e) =>
                            setAttributes({ ...attributes, [field.key]: e.target.value })
                          }
                        >
                          <option value="">선택</option>
                          {(field.options || []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type={field.type === 'number' ? 'number' : 'text'}
                          step={field.type === 'number' ? '0.1' : undefined}
                          value={attributes[field.key] ?? ''}
                          placeholder={field.placeholder || ''}
                          onChange={(e) =>
                            setAttributes({ ...attributes, [field.key]: e.target.value })
                          }
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Variants Builder */}
            <div className="attr-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span className="attr-label" style={{ fontWeight: 700 }}>
                  판매 옵션 (중량 · 등급 · 가격 · 재고) *
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setVariants([...variants, makeEmptyVariant(variants.length + 1)])}
                >
                  <Plus size={14} /> 옵션 추가
                </button>
              </div>

              <div style={{ display: 'grid', gap: 10 }}>
                {variants.map((variant, idx) => (
                  <div
                    key={idx}
                    style={{
                      background: '#fff',
                      border: '1px solid var(--border)',
                      borderRadius: 12,
                      padding: 12,
                      display: 'grid',
                      gap: 8,
                    }}
                  >
                    <div className="form-row-2">
                      <div className="field">
                        <label>옵션명 *</label>
                        <input
                          required
                          value={variant.label}
                          onChange={(e) => updateVariant(idx, 'label', e.target.value)}
                          placeholder="예: 가정용 5kg (16~20과)"
                        />
                      </div>
                      <div className="field">
                        <label>등급</label>
                        <input
                          value={variant.grade || ''}
                          onChange={(e) => updateVariant(idx, 'grade', e.target.value)}
                          placeholder="예: 가정용, 선물용 특상"
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr auto', gap: 8, alignItems: 'end' }}>
                      <div className="field">
                        <label>중량(kg)</label>
                        <input
                          type="number"
                          step="0.5"
                          value={variant.weightKg ?? ''}
                          onChange={(e) => updateVariant(idx, 'weightKg', e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label>판매가(원) *</label>
                        <input
                          required
                          type="number"
                          min="0"
                          step="100"
                          value={variant.price}
                          onChange={(e) => updateVariant(idx, 'price', e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label>할인전 가격</label>
                        <input
                          type="number"
                          min="0"
                          step="100"
                          placeholder="선택"
                          value={variant.compareAtPrice}
                          onChange={(e) => updateVariant(idx, 'compareAtPrice', e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label>재고(박스) *</label>
                        <input
                          required
                          type="number"
                          min="0"
                          value={variant.stock}
                          onChange={(e) => updateVariant(idx, 'stock', e.target.value)}
                        />
                      </div>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={variants.length <= 1}
                        onClick={() => setVariants(variants.filter((_, i) => i !== idx))}
                        title="옵션 삭제"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {error ? (
              <div style={{ color: 'var(--danger)', fontSize: '0.88rem', fontWeight: 700 }}>
                {error}
              </div>
            ) : null}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-outline" onClick={onClose}>
                취소
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? '저장 중...' : editingProduct ? '수정 사항 저장' : '상품 등록하기'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
