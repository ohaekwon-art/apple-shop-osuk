import { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  Edit3,
  FolderPlus,
  Layers,
  Lock,
  MessageSquare,
  Minus,
  Package,
  Plus,
  RefreshCw,
  Settings,
  ShoppingCart,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  createCategory,
  createOwnerComment,
  createProduct,
  deleteComment,
  deleteProduct,
  fetchAdminSnapshot,
  updateCategory,
  updateFarmStory,
  updateOrderStatus,
  updateProduct,
  updateSettings,
  uploadImage,
  verifySellerPin,
} from '../lib/api';
import {
  formatDateTime,
  formatWon,
  ORDER_STATUS_META,
  PRODUCT_STATUS_LABELS,
} from '../lib/format';
import { SellerProductModal } from './SellerProductModal';

export function SellerStudio({
  sellerPin,
  onAuthenticated,
  onStorefrontChanged,
  onToast,
}) {
  const [pinInput, setPinInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState('products'); // products | orders | categories | settings
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryDesc, setNewCategoryDesc] = useState('');
  const [settingsForm, setSettingsForm] = useState(null);
  const [storyForm, setStoryForm] = useState({ title: '', body: '', images: [] });
  const [storyUploading, setStoryUploading] = useState(false);
  const [ownerCommentText, setOwnerCommentText] = useState('');

  async function loadSnapshot(activePin = sellerPin) {
    if (!activePin) return;
    setLoading(true);
    try {
      const data = await fetchAdminSnapshot(activePin);
      setSnapshot(data);
      setSettingsForm({
        storeName: data.settings.storeName || '',
        tagline: data.settings.tagline || '',
        noticeBanner: data.settings.noticeBanner || '',
        heroTitle: data.settings.heroTitle || '',
        heroSubtitle: data.settings.heroSubtitle || '',
        freeShippingThreshold: data.settings.freeShippingThreshold ?? 50000,
        shippingFee: data.settings.shippingFee ?? 3500,
        ownerName: data.settings.ownerName || '',
        farmAddress: data.settings.farmAddress || '',
        businessNumber: data.settings.businessNumber || '',
        contactPhone: data.settings.contactPhone || '',
        contactEmail: data.settings.contactEmail || '',
        bankAccount: data.settings.bankAccount || '',
        sellerPin: '',
      });
      setStoryForm({
        title: data.farmStory?.title || '반딧불 숲속농장은요...',
        body: data.farmStory?.body || '',
        images: data.farmStory?.images || [],
      });
    } catch (err) {
      if (err.status === 401) {
        onAuthenticated('');
      } else {
        onToast(err.message || '관리 데이터를 불러오지 못했습니다.', true);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (sellerPin) {
      loadSnapshot(sellerPin);
    }
  }, [sellerPin]);

  async function handlePinSubmit(e) {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      await verifySellerPin(pinInput);
      onAuthenticated(pinInput);
      setPinInput('');
    } catch (err) {
      setAuthError(err.message || 'PIN 번호를 확인해 주세요.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function refreshAll() {
    await loadSnapshot(sellerPin);
    await onStorefrontChanged();
  }

  async function handleSaveProduct(payload, editingId) {
    if (editingId) {
      await updateProduct(sellerPin, editingId, payload);
      onToast('상품 정보가 수정되었습니다.');
    } else {
      await createProduct(sellerPin, payload);
      onToast('새 사과 상품이 등록되었습니다.');
    }
    await refreshAll();
  }

  async function handleQuickStockChange(product, variantId, delta) {
    const nextVariants = product.variants.map((v) =>
      v.id === variantId ? { ...v, stock: Math.max(0, v.stock + delta) } : v
    );
    try {
      await updateProduct(sellerPin, product.id, { variants: nextVariants });
      await refreshAll();
    } catch (err) {
      onToast(err.message, true);
    }
  }

  async function handleQuickStatusChange(product, nextStatus) {
    try {
      await updateProduct(sellerPin, product.id, { status: nextStatus });
      onToast(`${product.name} 상태를 "${PRODUCT_STATUS_LABELS[nextStatus]}"로 변경했습니다.`);
      await refreshAll();
    } catch (err) {
      onToast(err.message, true);
    }
  }

  async function handleDeleteProduct(product) {
    if (!window.confirm(`"${product.name}" 상품을 삭제할까요?`)) return;
    try {
      await deleteProduct(sellerPin, product.id);
      onToast('상품이 삭제되었습니다.');
      await refreshAll();
    } catch (err) {
      onToast(err.message, true);
    }
  }

  async function handleOrderStatus(orderId, nextStatus) {
    try {
      await updateOrderStatus(sellerPin, orderId, nextStatus);
      const label = ORDER_STATUS_META[nextStatus]?.label || nextStatus;
      onToast(`주문 상태를 "${label}"(으)로 변경했습니다.`);
      await refreshAll();
    } catch (err) {
      onToast(err.message, true);
    }
  }

  async function handleAddTemplateCategory(tpl) {
    try {
      await createCategory(sellerPin, {
        slug: tpl.slug,
        name: tpl.name,
        description: tpl.description,
        active: true,
        attributeSchema: tpl.attributeSchema,
      });
      onToast(`"${tpl.name}" 카테고리가 추가되었습니다.`);
      await refreshAll();
    } catch (err) {
      onToast(err.message, true);
    }
  }

  async function handleCreateCustomCategory(e) {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      await createCategory(sellerPin, {
        name: newCategoryName,
        description: newCategoryDesc,
        active: true,
      });
      setNewCategoryName('');
      setNewCategoryDesc('');
      onToast('새 카테고리가 추가되었습니다.');
      await refreshAll();
    } catch (err) {
      onToast(err.message, true);
    }
  }

  async function handleToggleCategory(cat) {
    try {
      await updateCategory(sellerPin, cat.id, { active: !cat.active });
      onToast(`"${cat.name}" 카테고리를 ${cat.active ? '비활성화' : '활성화'}했습니다.`);
      await refreshAll();
    } catch (err) {
      onToast(err.message, true);
    }
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    try {
      const patch = {
        storeName: settingsForm.storeName,
        tagline: settingsForm.tagline,
        noticeBanner: settingsForm.noticeBanner,
        heroTitle: settingsForm.heroTitle,
        heroSubtitle: settingsForm.heroSubtitle,
        freeShippingThreshold: Number(settingsForm.freeShippingThreshold),
        shippingFee: Number(settingsForm.shippingFee),
        ownerName: settingsForm.ownerName,
        farmAddress: settingsForm.farmAddress,
        businessNumber: settingsForm.businessNumber,
        contactPhone: settingsForm.contactPhone,
        contactEmail: settingsForm.contactEmail,
        bankAccount: settingsForm.bankAccount,
      };
      const newPin = settingsForm.sellerPin.trim();
      if (newPin) patch.sellerPin = newPin;

      await updateSettings(sellerPin, patch);
      if (newPin) {
        onAuthenticated(newPin);
      }
      onToast('상점 및 과수원 정보가 저장되었습니다.');
      await refreshAll();
    } catch (err) {
      onToast(err.message, true);
    }
  }

  async function handleStoryImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setStoryUploading(true);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = await uploadImage(sellerPin, { mimeType: file.type, dataBase64: dataUrl });
      setStoryForm((prev) => ({ ...prev, images: [...prev.images, res.url] }));
      onToast('사진이 추가되었습니다. 아래 "스토리 저장하기"를 눌러 반영하세요.');
    } catch (err) {
      onToast(err.message || '사진 업로드에 실패했습니다.', true);
    } finally {
      setStoryUploading(false);
    }
  }

  async function handleSaveStory(e) {
    e.preventDefault();
    try {
      await updateFarmStory(sellerPin, storyForm);
      onToast('농장 스토리가 저장되었습니다.');
      await refreshAll();
    } catch (err) {
      onToast(err.message, true);
    }
  }

  async function handlePostOwnerComment(e) {
    e.preventDefault();
    if (!ownerCommentText.trim()) return;
    try {
      await createOwnerComment(sellerPin, {
        author: snapshot?.settings?.ownerName || '농장주',
        content: ownerCommentText,
      });
      setOwnerCommentText('');
      onToast('농장주 댓글이 등록되었습니다.');
      await refreshAll();
    } catch (err) {
      onToast(err.message, true);
    }
  }

  async function handleDeleteComment(id) {
    try {
      await deleteComment(sellerPin, id);
      onToast('댓글이 삭제되었습니다.');
      await refreshAll();
    } catch (err) {
      onToast(err.message, true);
    }
  }

  if (!sellerPin) {
    return (
      <main className="container seller-shell">
        <div className="panel-card" style={{ maxWidth: 420, margin: '48px auto', textAlign: 'center' }}>
          <div
            style={{
              width: 54,
              height: 54,
              borderRadius: 16,
              background: 'var(--orchard-soft)',
              color: 'var(--orchard)',
              display: 'grid',
              placeItems: 'center',
              margin: '0 auto 14px',
            }}
          >
            <Lock size={24} />
          </div>
          <h2 style={{ margin: '0 0 8px' }}>사과 주인장 모드 잠금 해제</h2>
          <p style={{ margin: '0 0 18px', fontSize: '0.9rem', color: 'var(--text-soft)' }}>
            상품 등록, 재고 조절, 주문 확인을 위해 PIN 번호를 입력해 주세요.
            <br />
            <span style={{ fontSize: '0.82rem', color: 'var(--orchard)', fontWeight: 700 }}>
              (초기 PIN: 1234 · 설정 탭에서 변경 가능)
            </span>
          </p>

          <form className="form-grid" onSubmit={handlePinSubmit}>
            <div className="field">
              <input
                type="password"
                autoFocus
                required
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="PIN 번호 입력"
                style={{ textAlign: 'center', letterSpacing: '0.2em', fontWeight: 700 }}
              />
            </div>
            {authError ? (
              <div style={{ color: 'var(--danger)', fontSize: '0.86rem', fontWeight: 700 }}>
                {authError}
              </div>
            ) : null}
            <button type="submit" className="btn btn-primary" disabled={authBusy}>
              {authBusy ? '확인 중...' : '주인장 모드 들어가기'}
            </button>
          </form>
        </div>
      </main>
    );
  }

  if (!snapshot && loading) {
    return (
      <main className="container seller-shell">
        <div className="panel-card" style={{ textAlign: 'center', padding: 48 }}>
          판매자 데이터를 불러오는 중입니다...
        </div>
      </main>
    );
  }

  const metrics = snapshot?.metrics || {};
  const products = snapshot?.products || [];
  const orders = snapshot?.orders || [];
  const categories = snapshot?.categories || [];
  const templates = snapshot?.categoryTemplates || [];

  const filteredOrders =
    orderStatusFilter === 'all'
      ? orders
      : orders.filter((o) => o.status === orderStatusFilter);

  return (
    <main className="container seller-shell">
      <div className="seller-banner">
        <div>
          <div style={{ fontSize: '0.8rem', opacity: 0.84, marginBottom: 4 }}>
            ORCHARD OWNER STUDIO
          </div>
          <h1 style={{ margin: 0, fontSize: '1.45rem' }}>
            사과 주인장 관리 스튜디오
          </h1>
          <div style={{ fontSize: '0.88rem', opacity: 0.88, marginTop: 4 }}>
            품종별 사과 등록·재고 조정부터 주문 발송, 향후 카테고리 확장까지 한 곳에서 관리하세요.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            style={{ background: 'rgba(255,255,255,0.14)', color: '#fff', borderColor: 'rgba(255,255,255,0.28)' }}
            onClick={() => loadSnapshot()}
          >
            <RefreshCw size={15} /> 새로고침
          </button>
          <button
            type="button"
            className="btn btn-apple btn-sm"
            onClick={() => {
              setEditingProduct(null);
              setProductModalOpen(true);
            }}
          >
            <Plus size={16} /> 새 사과 올리기
          </button>
        </div>
      </div>

      <section className="metrics-grid">
        <div className="metric-card">
          <div className="metric-label">판매중 품종</div>
          <div className="metric-value">
            {metrics.activeProducts ?? 0}
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-soft)', marginLeft: 4 }}>
              / {metrics.totalProducts ?? 0}종
            </span>
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-label">발송 대기 주문</div>
          <div className="metric-value" style={{ color: 'var(--apple)' }}>
            {metrics.pendingFulfillmentCount ?? 0}건
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-label">재고 5박스 이하 품종</div>
          <div className="metric-value" style={{ color: 'var(--honey)' }}>
            {metrics.lowStockProducts ?? 0}종
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-label">누적 주문 금액</div>
          <div className="metric-value" style={{ color: 'var(--orchard)' }}>
            {formatWon(metrics.totalRevenue ?? 0)}
          </div>
        </div>
      </section>

      <div className="seller-tabs">
        <button
          type="button"
          className={`seller-tab ${tab === 'products' ? 'active' : ''}`}
          onClick={() => setTab('products')}
        >
          <Package size={16} /> 상품 · 재고 관리 ({products.length})
        </button>
        <button
          type="button"
          className={`seller-tab ${tab === 'orders' ? 'active' : ''}`}
          onClick={() => setTab('orders')}
        >
          <ShoppingCart size={16} /> 주문 · 발송 관리 ({orders.length})
        </button>
        <button
          type="button"
          className={`seller-tab ${tab === 'story' ? 'active' : ''}`}
          onClick={() => setTab('story')}
        >
          <BookOpen size={16} /> 농장 스토리 · 댓글 ({(snapshot?.comments || []).length})
        </button>
        <button
          type="button"
          className={`seller-tab ${tab === 'categories' ? 'active' : ''}`}
          onClick={() => setTab('categories')}
        >
          <Layers size={16} /> 카테고리 확장 ({categories.length})
        </button>
        <button
          type="button"
          className={`seller-tab ${tab === 'settings' ? 'active' : ''}`}
          onClick={() => setTab('settings')}
        >
          <Settings size={16} /> 상점 · 과수원 정보 설정
        </button>
      </div>

      {tab === 'products' ? (
        <section className="seller-product-list">
          {products.map((product) => (
            <div key={product.id} className="seller-product-row">
              <img
                className="seller-thumb"
                src={product.imageUrl || '/images/apples/fuji.svg'}
                alt={product.name}
              />

              <div>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: '1.05rem' }}>{product.name}</strong>
                  {product.attributes?.cultivar ? (
                    <span className="badge badge-apple">{product.attributes.cultivar}</span>
                  ) : null}
                  <span className="badge badge-orchard">
                    {categories.find((c) => c.id === product.categoryId)?.name || product.categoryId}
                  </span>
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-soft)', marginTop: 3 }}>
                  {product.attributes?.origin || '-'} · 당도 {product.attributes?.sugarBrix || '-'}° Brix
                </div>

                <div className="stock-chip-list">
                  {product.variants.map((v) => (
                    <div key={v.id} className="stock-chip">
                      <span>
                        <strong>{v.label}</strong> ({formatWon(v.price)})
                      </span>
                      <div className="stepper-mini">
                        <button
                          type="button"
                          onClick={() => handleQuickStockChange(product, v.id, -1)}
                          title="재고 1 감소"
                        >
                          <Minus size={12} />
                        </button>
                        <strong style={{ minWidth: 28, textAlign: 'center', color: v.stock <= 5 ? 'var(--apple)' : 'var(--text)' }}>
                          {v.stock}개
                        </strong>
                        <button
                          type="button"
                          onClick={() => handleQuickStockChange(product, v.id, 1)}
                          title="재고 1 증가"
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-end' }}>
                <select
                  className="select-control"
                  style={{ padding: '6px 10px', fontSize: '0.83rem' }}
                  value={product.status}
                  onChange={(e) => handleQuickStatusChange(product, e.target.value)}
                >
                  <option value="active">판매중</option>
                  <option value="soldout">품절</option>
                  <option value="hidden">숨김</option>
                </select>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setEditingProduct(product);
                      setProductModalOpen(true);
                    }}
                  >
                    <Edit3 size={14} /> 수정
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDeleteProduct(product)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </section>
      ) : null}

      {tab === 'orders' ? (
        <section style={{ display: 'grid', gap: 14 }}>
          <div className="chip-row">
            <button
              type="button"
              className={`chip ${orderStatusFilter === 'all' ? 'active' : ''}`}
              onClick={() => setOrderStatusFilter('all')}
            >
              전체 ({orders.length})
            </button>
            {Object.entries(ORDER_STATUS_META).map(([key, meta]) => {
              const count = orders.filter((o) => o.status === key).length;
              return (
                <button
                  key={key}
                  type="button"
                  className={`chip ${orderStatusFilter === key ? 'active' : ''}`}
                  onClick={() => setOrderStatusFilter(key)}
                >
                  {meta.label} ({count})
                </button>
              );
            })}
          </div>

          {filteredOrders.length === 0 ? (
            <div className="empty-state">해당 상태의 주문이 없습니다.</div>
          ) : (
            filteredOrders.map((order) => {
              const meta = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.pending;
              return (
                <div key={order.id} className="panel-card" style={{ display: 'grid', gap: 10 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '1.02rem' }}>{order.orderNumber}</strong>
                      <span className={`badge ${meta.badgeClass}`}>{meta.label}</span>
                      <span style={{ fontSize: '0.82rem', color: 'var(--text-soft)' }}>
                        {formatDateTime(order.createdAt)}
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {meta.next ? (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleOrderStatus(order.id, meta.next)}
                        >
                          <Check size={14} /> {meta.nextLabel}
                        </button>
                      ) : null}
                      {order.status !== 'cancelled' && order.status !== 'delivered' ? (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleOrderStatus(order.id, 'cancelled')}
                        >
                          주문 취소 (재고 복구)
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <div style={{ display: 'grid', gap: 4, fontSize: '0.88rem', background: 'var(--surface-muted)', padding: 12, borderRadius: 12 }}>
                    {order.items.map((item, idx) => (
                      <div key={idx} style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>{item.productName} · {item.variantLabel} × {item.quantity}</span>
                        <strong>{formatWon(item.lineTotal)}</strong>
                      </div>
                    ))}
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 6, borderTop: '1px solid var(--border)', fontWeight: 800 }}>
                      <span>결제 합계 (배송비 {order.shippingFee === 0 ? '무료' : formatWon(order.shippingFee)})</span>
                      <span style={{ color: 'var(--apple)' }}>{formatWon(order.totalAmount)}</span>
                    </div>
                  </div>

                  <div style={{ fontSize: '0.85rem', color: 'var(--text-soft)' }}>
                    <strong>수령인:</strong> {order.customer.name} ({order.customer.phone}) ·{' '}
                    {order.customer.postalCode ? `[${order.customer.postalCode}] ` : ''}
                    {order.customer.address} {order.customer.addressDetail}
                    {order.customer.deliveryNote ? ` · 메모: "${order.customer.deliveryNote}"` : ''}
                  </div>
                </div>
              );
            })
          )}
        </section>
      ) : null}

      {tab === 'story' ? (
        <section style={{ display: 'grid', gap: 18 }}>
          <div className="panel-card">
            <h3 style={{ marginTop: 0 }}>농장 스토리 · 사진 관리</h3>
            <form className="form-grid" onSubmit={handleSaveStory}>
              <div className="field">
                <label>스토리 제목</label>
                <input
                  required
                  value={storyForm.title}
                  onChange={(e) => setStoryForm({ ...storyForm, title: e.target.value })}
                  placeholder="예: 반딧불 숲속농장은요..."
                />
              </div>
              <div className="field">
                <label>농장 소개 · 이야기</label>
                <textarea
                  rows={5}
                  value={storyForm.body}
                  onChange={(e) => setStoryForm({ ...storyForm, body: e.target.value })}
                  placeholder="과수원 풍경, 재배 방식, 인사말 등을 자유롭게 적어보세요."
                />
              </div>

              <div className="attr-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                  <span className="attr-label" style={{ fontWeight: 700 }}>
                    농장 사진 ({storyForm.images.length}장)
                  </span>
                  <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                    <Upload size={14} />
                    {storyUploading ? '업로드 중...' : '과수원 사진 추가'}
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={handleStoryImageUpload}
                    />
                  </label>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  {storyForm.images.map((url, idx) => (
                    <div
                      key={idx}
                      style={{
                        position: 'relative',
                        width: 130,
                        height: 92,
                        borderRadius: 10,
                        overflow: 'hidden',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <img src={url} alt={`농장 사진 ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <button
                        type="button"
                        onClick={() =>
                          setStoryForm((prev) => ({
                            ...prev,
                            images: prev.images.filter((_, i) => i !== idx),
                          }))
                        }
                        style={{
                          position: 'absolute',
                          top: 4,
                          right: 4,
                          width: 24,
                          height: 24,
                          borderRadius: 999,
                          border: 'none',
                          background: 'rgba(0,0,0,0.65)',
                          color: '#fff',
                          display: 'grid',
                          placeItems: 'center',
                        }}
                        aria-label="사진 삭제"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <button type="submit" className="btn btn-primary">
                  스토리 저장하기
                </button>
              </div>
            </form>
          </div>

          <div className="panel-card">
            <h3 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <MessageSquare size={18} /> 댓글 관리 ({(snapshot?.comments || []).length})
            </h3>
            <form
              onSubmit={handlePostOwnerComment}
              style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}
            >
              <input
                required
                value={ownerCommentText}
                onChange={(e) => setOwnerCommentText(e.target.value)}
                placeholder="농장주 이름으로 답글이나 공지 댓글을 남겨보세요."
                style={{
                  flex: 1,
                  minWidth: 220,
                  padding: '9px 12px',
                  borderRadius: 10,
                  border: '1px solid var(--border-strong)',
                }}
              />
              <button type="submit" className="btn btn-primary btn-sm">
                농장주 댓글 달기
              </button>
            </form>

            <div className="comment-list">
              {(snapshot?.comments || []).map((cmt) => (
                <div key={cmt.id} className={`comment-item ${cmt.isOwner ? 'comment-owner' : ''}`}>
                  <div className="comment-meta">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <strong>{cmt.author}</strong>
                      {cmt.isOwner ? <span className="badge badge-orchard">농장주</span> : null}
                      <span style={{ fontSize: '0.76rem', color: 'var(--text-faint)' }}>
                        {formatDateTime(cmt.createdAt)}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => handleDeleteComment(cmt.id)}
                    >
                      <Trash2 size={13} /> 삭제
                    </button>
                  </div>
                  <div className="comment-text">{cmt.content}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {tab === 'categories' ? (
        <section style={{ display: 'grid', gap: 18 }}>
          <div className="panel-card">
            <h3 style={{ marginTop: 0 }}>현재 등록된 카테고리</h3>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-soft)', marginTop: 4 }}>
              활성 카테고리가 1개(<code>사과</code>)일 때는 구매자 화면 상단이 사과 전용으로 간결하게 유지됩니다.
              추후 2개 이상 활성화하면 구매자 상단에 카테고리 전환 탭이 자동으로 열립니다.
            </p>
            <div style={{ display: 'grid', gap: 10 }}>
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 12,
                    padding: '12px 14px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong>{cat.name}</strong>
                      <span className={`badge ${cat.active ? 'badge-orchard' : 'badge-honey'}`}>
                        {cat.active ? '노출 중' : '비활성'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-soft)', marginTop: 2 }}>
                      {cat.description || '설명 없음'} · 전용 속성 {(cat.attributeSchema || []).length}개
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => handleToggleCategory(cat)}
                  >
                    {cat.active ? '비활성화' : '활성화'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="panel-card">
            <h3 style={{ marginTop: 0 }}>추천 확장 카테고리 원클릭 추가</h3>
            <div style={{ display: 'grid', gap: 10, marginBottom: 18 }}>
              {templates
                .filter((tpl) => !categories.some((c) => c.slug === tpl.slug))
                .map((tpl) => (
                  <div
                    key={tpl.slug}
                    style={{
                      border: '1px dashed var(--border-strong)',
                      borderRadius: 12,
                      padding: '12px 14px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                    }}
                  >
                    <div>
                      <strong>{tpl.name}</strong>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-soft)' }}>{tpl.description}</div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleAddTemplateCategory(tpl)}
                    >
                      <FolderPlus size={14} /> 바로 추가
                    </button>
                  </div>
                ))}
            </div>

            <form className="form-grid" onSubmit={handleCreateCustomCategory}>
              <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>직접 새 카테고리 만들기</div>
              <div className="form-row-2">
                <div className="field">
                  <label>카테고리명 *</label>
                  <input
                    required
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="예: 선물 세트, 제철 곶감"
                  />
                </div>
                <div className="field">
                  <label>설명</label>
                  <input
                    value={newCategoryDesc}
                    onChange={(e) => setNewCategoryDesc(e.target.value)}
                    placeholder="한 줄 설명"
                  />
                </div>
              </div>
              <div>
                <button type="submit" className="btn btn-outline btn-sm">
                  <Plus size={14} /> 카테고리 생성
                </button>
              </div>
            </form>
          </div>
        </section>
      ) : null}

      {tab === 'settings' && settingsForm ? (
        <section className="panel-card">
          <h3 style={{ marginTop: 0 }}>상점 · 메인 문구 · 과수원 정보 설정</h3>
          <form className="form-grid" onSubmit={handleSaveSettings}>
            <div className="form-row-2">
              <div className="field">
                <label>과수원(상점) 이름 *</label>
                <input
                  required
                  value={settingsForm.storeName}
                  onChange={(e) => setSettingsForm({ ...settingsForm, storeName: e.target.value })}
                />
              </div>
              <div className="field">
                <label>상단 한 줄 소개</label>
                <input
                  value={settingsForm.tagline}
                  onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
                />
              </div>
            </div>

            <div className="field">
              <label>메인 배너 큰 문구 (줄바꿈 가능) *</label>
              <textarea
                rows={2}
                required
                value={settingsForm.heroTitle}
                onChange={(e) => setSettingsForm({ ...settingsForm, heroTitle: e.target.value })}
              />
            </div>

            <div className="field">
              <label>메인 문구 아래 설명 문구 (예: 단체 선물 안내)</label>
              <input
                value={settingsForm.heroSubtitle}
                onChange={(e) => setSettingsForm({ ...settingsForm, heroSubtitle: e.target.value })}
                placeholder="단체 설 선물 예약은 별도 문의 (아래 전화나 이메일 이용)"
              />
            </div>

            <div className="field">
              <label>최상단 공지 바 문구</label>
              <input
                value={settingsForm.noticeBanner}
                onChange={(e) => setSettingsForm({ ...settingsForm, noticeBanner: e.target.value })}
              />
            </div>

            <div className="attr-box">
              <div className="attr-label" style={{ fontWeight: 700, marginBottom: 10 }}>
                하단(푸터) 표시 과수원 · 사업자 정보
              </div>
              <div className="form-grid">
                <div className="form-row-2">
                  <div className="field">
                    <label>대표자 이름 *</label>
                    <input
                      required
                      value={settingsForm.ownerName}
                      onChange={(e) => setSettingsForm({ ...settingsForm, ownerName: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>사업자등록번호</label>
                    <input
                      value={settingsForm.businessNumber}
                      onChange={(e) => setSettingsForm({ ...settingsForm, businessNumber: e.target.value })}
                    />
                  </div>
                </div>

                <div className="field">
                  <label>과수원 주소</label>
                  <input
                    value={settingsForm.farmAddress}
                    onChange={(e) => setSettingsForm({ ...settingsForm, farmAddress: e.target.value })}
                  />
                </div>

                <div className="form-row-2">
                  <div className="field">
                    <label>전화번호</label>
                    <input
                      value={settingsForm.contactPhone}
                      onChange={(e) => setSettingsForm({ ...settingsForm, contactPhone: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>이메일</label>
                    <input
                      type="email"
                      value={settingsForm.contactEmail}
                      onChange={(e) => setSettingsForm({ ...settingsForm, contactEmail: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="form-row-2">
              <div className="field">
                <label>무료배송 기준 금액 (원)</label>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={settingsForm.freeShippingThreshold}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, freeShippingThreshold: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>기본 배송비 (원)</label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={settingsForm.shippingFee}
                  onChange={(e) => setSettingsForm({ ...settingsForm, shippingFee: e.target.value })}
                />
              </div>
            </div>

            <div className="form-row-2">
              <div className="field">
                <label>무통장 입금 계좌 안내 *</label>
                <input
                  required
                  value={settingsForm.bankAccount}
                  onChange={(e) => setSettingsForm({ ...settingsForm, bankAccount: e.target.value })}
                />
              </div>
              <div className="field">
                <label>주인장 모드 PIN 변경 (변경 시에만 입력)</label>
                <input
                  type="password"
                  placeholder="4~12자리 새 PIN"
                  value={settingsForm.sellerPin}
                  onChange={(e) => setSettingsForm({ ...settingsForm, sellerPin: e.target.value })}
                />
              </div>
            </div>

            <div>
              <button type="submit" className="btn btn-primary">
                설정 저장하기
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <SellerProductModal
        open={productModalOpen}
        pin={sellerPin}
        categories={categories}
        editingProduct={editingProduct}
        onClose={() => setProductModalOpen(false)}
        onSave={handleSaveProduct}
      />
    </main>
  );
}
