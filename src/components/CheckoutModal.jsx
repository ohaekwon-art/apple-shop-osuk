import { useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { createOrder } from '../lib/api';
import { formatWon } from '../lib/format';

export function CheckoutModal({
  open,
  items,
  settings,
  onClose,
  onOrderComplete,
}) {
  const [customer, setCustomer] = useState({
    name: '',
    phone: '',
    postalCode: '',
    address: '',
    addressDetail: '',
    deliveryNote: '',
  });
  const [paymentMethod, setPaymentMethod] = useState('bank_transfer');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const threshold = settings?.freeShippingThreshold ?? 50000;
  const shippingFee = subtotal >= threshold ? 0 : settings?.shippingFee ?? 3500;
  const totalAmount = subtotal + shippingFee;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await createOrder({
        items: items.map((i) => ({
          productId: i.productId,
          variantId: i.variantId,
          quantity: i.quantity,
        })),
        customer,
        paymentMethod,
      });
      setReceipt(res);
      onOrderComplete(res.order);
    } catch (err) {
      setError(err.message || '주문을 처리하지 못했습니다.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleClose() {
    setReceipt(null);
    setError('');
    onClose();
  }

  return (
    <div className="backdrop" onClick={handleClose}>
      <div className="modal modal-sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{receipt ? '주문 접수 완료' : '간편 주문서 작성'}</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={handleClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          {receipt ? (
            <div style={{ display: 'grid', gap: 16 }}>
              <div style={{ textAlign: 'center', padding: '12px 0' }}>
                <CheckCircle2 size={46} color="var(--orchard)" style={{ margin: '0 auto 10px' }} />
                <h3 style={{ margin: '0 0 6px' }}>주문이 정상 접수되었습니다!</h3>
                <p style={{ margin: 0, color: 'var(--text-soft)', fontSize: '0.9rem' }}>
                  주문번호를 저장해 두시면 언제든 배송 상태를 조회할 수 있습니다.
                </p>
              </div>

              <div className="attr-box" style={{ textAlign: 'center' }}>
                <div className="attr-label">주문번호</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--orchard)' }}>
                  {receipt.order.orderNumber}
                </div>
              </div>

              {receipt.order.paymentMethod === 'bank_transfer' ? (
                <div className="attr-box" style={{ background: 'var(--honey-soft)', borderColor: '#ead3a0' }}>
                  <div className="attr-label" style={{ color: '#7a4f0a' }}>무통장 입금 안내</div>
                  <div className="attr-val">{receipt.bankAccount}</div>
                  <div style={{ fontSize: '0.84rem', marginTop: 4 }}>
                    입금 금액: <strong>{formatWon(receipt.order.totalAmount)}</strong> (입금자명: {receipt.order.customer.name})
                  </div>
                </div>
              ) : (
                <div className="attr-box" style={{ background: 'var(--orchard-soft)' }}>
                  <div className="attr-val">간편 결제 확인 완료 ({formatWon(receipt.order.totalAmount)})</div>
                </div>
              )}

              <button type="button" className="btn btn-primary" onClick={handleClose}>
                쇼핑 계속하기
              </button>
            </div>
          ) : (
            <form className="form-grid" onSubmit={handleSubmit}>
              <div className="attr-box">
                <div className="attr-label">주문 상품 ({items.length}건)</div>
                <div style={{ display: 'grid', gap: 4, marginTop: 6, fontSize: '0.86rem' }}>
                  {items.map((item) => (
                    <div key={`${item.productId}-${item.variantId}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>{item.productName} · {item.variantLabel} × {item.quantity}</span>
                      <strong>{formatWon(item.unitPrice * item.quantity)}</strong>
                    </div>
                  ))}
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 6, borderTop: '1px solid var(--border)', fontWeight: 800 }}>
                    <span>총 결제금액 (배송비 {shippingFee === 0 ? '무료' : formatWon(shippingFee)})</span>
                    <span style={{ color: 'var(--apple)' }}>{formatWon(totalAmount)}</span>
                  </div>
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label>받는 분 이름 *</label>
                  <input
                    required
                    value={customer.name}
                    onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
                    placeholder="홍길동"
                  />
                </div>
                <div className="field">
                  <label>연락처 *</label>
                  <input
                    required
                    value={customer.phone}
                    onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                    placeholder="010-1234-5678"
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label>우편번호</label>
                  <input
                    value={customer.postalCode}
                    onChange={(e) => setCustomer({ ...customer, postalCode: e.target.value })}
                    placeholder="선택 입력"
                  />
                </div>
                <div className="field">
                  <label>결제 방식</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  >
                    <option value="bank_transfer">무통장 입금 (계좌이체)</option>
                    <option value="card_mock">간편 카드결제 (즉시확인)</option>
                  </select>
                </div>
              </div>

              <div className="field">
                <label>배송지 주소 *</label>
                <input
                  required
                  value={customer.address}
                  onChange={(e) => setCustomer({ ...customer, address: e.target.value })}
                  placeholder="시/구/도로명 주소"
                />
              </div>

              <div className="field">
                <label>상세 주소</label>
                <input
                  value={customer.addressDetail}
                  onChange={(e) => setCustomer({ ...customer, addressDetail: e.target.value })}
                  placeholder="동/호수"
                />
              </div>

              <div className="field">
                <label>배송 요청사항</label>
                <input
                  value={customer.deliveryNote}
                  onChange={(e) => setCustomer({ ...customer, deliveryNote: e.target.value })}
                  placeholder="예: 문 앞에 놓아주세요 / 부재 시 경비실"
                />
              </div>

              {error ? (
                <div style={{ color: 'var(--danger)', fontSize: '0.88rem', fontWeight: 600 }}>
                  {error}
                </div>
              ) : null}

              <button type="submit" className="btn btn-apple" disabled={submitting}>
                {submitting ? '주문 처리 중...' : `${formatWon(totalAmount)} 주문 완료하기`}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
