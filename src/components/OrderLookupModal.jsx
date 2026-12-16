import { useState } from 'react';
import { Search, X } from 'lucide-react';
import { lookupOrder } from '../lib/api';
import { formatDateTime, formatWon, ORDER_STATUS_META } from '../lib/format';

export function OrderLookupModal({ open, onClose }) {
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  async function handleSearch(e) {
    e.preventDefault();
    setError('');
    setOrder(null);
    setLoading(true);
    try {
      const res = await lookupOrder(orderNumber, phone);
      setOrder(res.order);
    } catch (err) {
      setError(err.message || '주문을 찾지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }

  const statusMeta = order ? ORDER_STATUS_META[order.status] || ORDER_STATUS_META.pending : null;

  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal modal-sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>내 주문 조회</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <form className="form-grid" onSubmit={handleSearch}>
            <div className="field">
              <label>주문번호</label>
              <input
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="예: OSK-20261216-0001"
              />
            </div>
            <div className="field">
              <label>주문자 연락처 (전체 또는 뒷 4자리)</label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="예: 010-4820-1928 또는 1928"
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <Search size={16} />
              {loading ? '조회 중...' : '주문 내역 확인'}
            </button>
          </form>

          {error ? (
            <div style={{ marginTop: 14, color: 'var(--danger)', fontSize: '0.88rem', fontWeight: 600 }}>
              {error}
            </div>
          ) : null}

          {order ? (
            <div className="attr-box" style={{ marginTop: 18, display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>{order.orderNumber}</strong>
                <span className={`badge ${statusMeta.badgeClass}`}>{statusMeta.label}</span>
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-soft)' }}>
                주문일시: {formatDateTime(order.createdAt)}
              </div>
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 8, display: 'grid', gap: 4, fontSize: '0.86rem' }}>
                {order.items.map((item, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>{item.productName} ({item.variantLabel}) × {item.quantity}</span>
                    <span>{formatWon(item.lineTotal)}</span>
                  </div>
                ))}
              </div>
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 8, display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                <span>총 금액</span>
                <span>{formatWon(order.totalAmount)}</span>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
