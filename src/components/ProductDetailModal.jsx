import { useEffect, useState } from 'react';
import { Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { formatWon } from '../lib/format';

export function ProductDetailModal({
  product,
  category,
  onClose,
  onAddToCart,
  onBuyNow,
}) {
  const activeVariants = (product?.variants || []).filter((v) => v.isActive);
  const firstAvailable = activeVariants.find((v) => v.stock > 0) || activeVariants[0];

  const [variantId, setVariantId] = useState(firstAvailable?.id || '');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setVariantId(firstAvailable?.id || '');
    setQuantity(1);
  }, [product?.id]);

  if (!product) return null;

  const selectedVariant =
    activeVariants.find((v) => v.id === variantId) || firstAvailable;
  const maxQty = Math.max(1, selectedVariant?.stock || 1);
  const isSoldOut =
    product.status === 'soldout' || !selectedVariant || selectedVariant.stock <= 0;

  // Render category-driven attributes cleanly so future categories work automatically
  const schema = category?.attributeSchema || [];
  const attrs = product.attributes || {};
  const displayAttrs = schema
    .map((field) => {
      const val = attrs[field.key];
      if (val === undefined || val === null || val === '') return null;
      return {
        key: field.key,
        label: field.label,
        value: field.unit ? `${val}${field.unit}` : String(val),
      };
    })
    .filter(Boolean);

  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>{product.name}</h2>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-soft)' }}>
              {product.subtitle}
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="닫기">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <div className="detail-grid">
            <div>
              <div className="detail-image">
                <img src={product.imageUrl || '/images/apples/fuji.svg'} alt={product.name} />
              </div>

              {product.description ? (
                <p style={{ marginTop: 14, color: 'var(--text-soft)', fontSize: '0.92rem' }}>
                  {product.description}
                </p>
              ) : null}
            </div>

            <div>
              {displayAttrs.length > 0 ? (
                <div className="attr-grid">
                  {displayAttrs.map((item) => (
                    <div key={item.key} className="attr-box">
                      <div className="attr-label">{item.label}</div>
                      <div className="attr-val">{item.value}</div>
                    </div>
                  ))}
                </div>
              ) : null}

              <div style={{ fontWeight: 700, fontSize: '0.9rem', marginTop: 8 }}>
                옵션 선택 (중량 · 등급)
              </div>
              <div className="variant-list">
                {activeVariants.map((variant) => {
                  const disabled = variant.stock <= 0 || product.status === 'soldout';
                  const isSelected = selectedVariant?.id === variant.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      disabled={disabled}
                      className={`variant-option ${isSelected ? 'selected' : ''}`}
                      onClick={() => {
                        setVariantId(variant.id);
                        setQuantity(1);
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                          {variant.label}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-soft)' }}>
                          {variant.stock <= 0
                            ? '품절'
                            : `남은 재고 ${variant.stock}박스`}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        {variant.compareAtPrice ? (
                          <div className="price-compare">
                            {formatWon(variant.compareAtPrice)}
                          </div>
                        ) : null}
                        <div style={{ fontWeight: 800, fontSize: '1rem' }}>
                          {formatWon(variant.price)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 14px',
                  borderRadius: 12,
                  background: 'var(--surface-muted)',
                  marginBottom: 16,
                }}
              >
                <div className="stepper-mini" style={{ gap: 10 }}>
                  <span style={{ fontSize: '0.86rem', fontWeight: 700 }}>수량</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={isSoldOut || quantity <= 1}
                    aria-label="수량 감소"
                  >
                    <Minus size={14} />
                  </button>
                  <strong style={{ minWidth: 22, textAlign: 'center' }}>{quantity}</strong>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                    disabled={isSoldOut || quantity >= maxQty}
                    aria-label="수량 증가"
                  >
                    <Plus size={14} />
                  </button>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-soft)' }}>합계</div>
                  <div style={{ fontSize: '1.18rem', fontWeight: 800 }}>
                    {selectedVariant ? formatWon(selectedVariant.price * quantity) : '-'}
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={isSoldOut}
                  onClick={() => {
                    onAddToCart(product, selectedVariant, quantity);
                    onClose();
                  }}
                >
                  <ShoppingBag size={16} />
                  장바구니 담기
                </button>
                <button
                  type="button"
                  className="btn btn-apple"
                  disabled={isSoldOut}
                  onClick={() => {
                    onBuyNow(product, selectedVariant, quantity);
                  }}
                >
                  바로 주문하기
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
