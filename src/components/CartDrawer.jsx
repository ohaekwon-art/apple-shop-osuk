import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { formatWon } from '../lib/format';

export function CartDrawer({
  open,
  items,
  settings,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
}) {
  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const threshold = settings?.freeShippingThreshold ?? 50000;
  const baseShipping = settings?.shippingFee ?? 3500;
  const shippingFee = items.length === 0 ? 0 : subtotal >= threshold ? 0 : baseShipping;
  const total = subtotal + shippingFee;
  const remainForFree = Math.max(0, threshold - subtotal);
  const progressPct = Math.min(100, Math.round((subtotal / Math.max(1, threshold)) * 100));

  return (
    <div className="backdrop backdrop-drawer" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShoppingBag size={18} />
            <h3>장바구니 ({items.length})</h3>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="닫기">
            <X size={20} />
          </button>
        </div>

        <div style={{ padding: '14px 20px', background: 'var(--bg-soft)', borderBottom: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.84rem', fontWeight: 700, marginBottom: 6 }}>
            {items.length === 0
              ? `${formatWon(threshold)} 이상 주문 시 무료배송입니다.`
              : remainForFree === 0
                ? '무료배송 조건을 달성했어요!'
                : `${formatWon(remainForFree)} 더 담으면 산지 직송 무료배송!`}
          </div>
          <div style={{ height: 7, background: '#e0d9cc', borderRadius: 999, overflow: 'hidden' }}>
            <div
              style={{
                width: `${progressPct}%`,
                height: '100%',
                background: 'var(--orchard)',
                transition: 'width 0.2s ease',
              }}
            />
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: 20, display: 'grid', gap: 12, alignContent: 'start' }}>
          {items.length === 0 ? (
            <div className="empty-state" style={{ padding: '44px 16px' }}>
              <p style={{ margin: 0 }}>장바구니가 비어 있습니다.</p>
              <p style={{ margin: '6px 0 0', fontSize: '0.84rem' }}>
                마음에 드는 사과 품종을 담아보세요.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={`${item.productId}::${item.variantId}`}
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: 14,
                  padding: 14,
                  display: 'grid',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{item.productName}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-soft)' }}>
                      {item.variantLabel}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onRemoveItem(item.productId, item.variantId)}
                    aria-label="삭제"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="stepper-mini">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.productId, item.variantId, item.quantity - 1)}
                    >
                      <Minus size={13} />
                    </button>
                    <span style={{ minWidth: 24, textAlign: 'center', fontWeight: 700 }}>
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      disabled={item.quantity >= item.maxStock}
                      onClick={() => onUpdateQty(item.productId, item.variantId, item.quantity + 1)}
                    >
                      <Plus size={13} />
                    </button>
                  </div>
                  <strong style={{ fontSize: '0.98rem' }}>
                    {formatWon(item.unitPrice * item.quantity)}
                  </strong>
                </div>
              </div>
            ))
          )}
        </div>

        <div style={{ padding: 20, borderTop: '1px solid var(--border)', background: 'var(--surface)' }}>
          <div style={{ display: 'grid', gap: 6, fontSize: '0.9rem', marginBottom: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-soft)' }}>
              <span>상품 합계</span>
              <span>{formatWon(subtotal)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-soft)' }}>
              <span>배송비</span>
              <span>{shippingFee === 0 ? '무료' : formatWon(shippingFee)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '1.08rem', paddingTop: 6, borderTop: '1px solid var(--border)' }}>
              <span>총 결제 예정 금액</span>
              <span style={{ color: 'var(--apple)' }}>{formatWon(total)}</span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-apple"
            style={{ width: '100%' }}
            disabled={items.length === 0}
            onClick={onCheckout}
          >
            주문서 작성하기
          </button>
        </div>
      </aside>
    </div>
  );
}
