'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchStorefront } from '../lib/api';
import { BuyerStorefront } from './BuyerStorefront';
import { CartDrawer } from './CartDrawer';
import { CheckoutModal } from './CheckoutModal';
import { Header } from './Header';
import { OrderLookupModal } from './OrderLookupModal';
import { ProductDetailModal } from './ProductDetailModal';
import { SellerStudio } from './SellerStudio';

const CART_STORAGE_KEY = 'apple-shop-osuk:cart:v1';

export default function StoreApp() {
  const [storefront, setStorefront] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [mode, setMode] = useState('buyer'); // buyer | seller
  const [sellerPin, setSellerPin] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('all');

  const [detailProduct, setDetailProduct] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutItems, setCheckoutItems] = useState(null);
  const [lookupOpen, setLookupOpen] = useState(false);

  const [cart, setCart] = useState([]);
  const cartLoadedRef = useRef(false);

  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, isError = false) => {
    setToast({ message, isError, id: Date.now() });
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        setCart(JSON.parse(saved));
      }
    } catch {
      // ignore storage errors
    } finally {
      cartLoadedRef.current = true;
    }
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!cartLoadedRef.current) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  const loadStorefront = useCallback(async () => {
    try {
      const data = await fetchStorefront();
      setStorefront(data);
      setLoadError('');
    } catch (err) {
      setLoadError(err.message || '스토어 정보를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStorefront();
  }, [loadStorefront]);

  useEffect(() => {
    const name = storefront?.settings?.storeName;
    if (name) {
      document.title = `${name} | 청정 무주 산지 직송 사과`;
    }
  }, [storefront?.settings?.storeName]);

  function handleAddToCart(product, variant, qty = 1) {
    setCart((prev) => {
      const existing = prev.find(
        (item) => item.productId === product.id && item.variantId === variant.id
      );
      if (existing) {
        const nextQty = Math.min(variant.stock, existing.quantity + qty);
        return prev.map((item) =>
          item.productId === product.id && item.variantId === variant.id
            ? { ...item, quantity: nextQty, maxStock: variant.stock, unitPrice: variant.price }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          productName: product.name,
          variantId: variant.id,
          variantLabel: variant.label,
          unitPrice: variant.price,
          quantity: Math.min(variant.stock, qty),
          maxStock: variant.stock,
        },
      ];
    });
    showToast(`${product.name} (${variant.label})을 장바구니에 담았습니다.`);
  }

  function handleUpdateCartQty(productId, variantId, nextQty) {
    if (nextQty <= 0) {
      handleRemoveCartItem(productId, variantId);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId && item.variantId === variantId
          ? { ...item, quantity: Math.min(item.maxStock, nextQty) }
          : item
      )
    );
  }

  function handleRemoveCartItem(productId, variantId) {
    setCart((prev) =>
      prev.filter((item) => !(item.productId === productId && item.variantId === variantId))
    );
  }

  function handleBuyNow(product, variant, qty) {
    setDetailProduct(null);
    setCheckoutItems([
      {
        productId: product.id,
        productName: product.name,
        variantId: variant.id,
        variantLabel: variant.label,
        unitPrice: variant.price,
        quantity: qty,
        maxStock: variant.stock,
      },
    ]);
  }

  function handleOrderComplete() {
    if (checkoutItems === cart) {
      setCart([]);
    }
    loadStorefront();
  }

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const categories = storefront?.categories || [];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Header
        settings={storefront?.settings}
        mode={mode}
        onChangeMode={setMode}
        categories={categories}
        selectedCategoryId={selectedCategoryId}
        onSelectCategory={setSelectedCategoryId}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        onOpenLookup={() => setLookupOpen(true)}
      />

      <div style={{ flex: 1 }}>
        {loading ? (
          <div className="container" style={{ padding: '60px 0', textAlign: 'center', color: 'var(--text-soft)' }}>
            과수원 진열대를 불러오는 중입니다...
          </div>
        ) : loadError ? (
          <div className="container" style={{ padding: '60px 0' }}>
            <div className="empty-state">
              <h3>스토어를 불러오지 못했습니다</h3>
              <p>{loadError}</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={loadStorefront}>
                다시 시도
              </button>
            </div>
          </div>
        ) : mode === 'buyer' ? (
          <BuyerStorefront
            storefront={storefront}
            selectedCategoryId={selectedCategoryId}
            onSelectProduct={setDetailProduct}
            onAddToCart={handleAddToCart}
            onCommentAdded={loadStorefront}
            onToast={showToast}
          />
        ) : (
          <SellerStudio
            sellerPin={sellerPin}
            onAuthenticated={setSellerPin}
            onStorefrontChanged={loadStorefront}
            onToast={showToast}
          />
        )}
      </div>

      <footer id="farm-info" className="site-footer">
        <div className="container footer-grid">
          <div>
            <div className="footer-brand">
              {storefront?.settings?.storeName || '반딧불 숲속농장'}
            </div>
            <div className="footer-tagline">
              {storefront?.settings?.tagline || '반딧불이의 고장 청정 무주 산지 직송 사과'}
            </div>
            <div className="footer-info-lines">
              <div>
                <span>대표자: {storefront?.settings?.ownerName || '권오석'}</span>
                {storefront?.settings?.businessNumber ? (
                  <span> · 사업자등록번호: {storefront.settings.businessNumber}</span>
                ) : null}
              </div>
              {storefront?.settings?.farmAddress ? (
                <div>주소: {storefront.settings.farmAddress}</div>
              ) : null}
              <div>
                {storefront?.settings?.contactPhone ? (
                  <span>전화: {storefront.settings.contactPhone}</span>
                ) : null}
                {storefront?.settings?.contactEmail ? (
                  <span> · 이메일: {storefront.settings.contactEmail}</span>
                ) : null}
              </div>
              {storefront?.settings?.bankAccount ? (
                <div>입금 계좌: {storefront.settings.bankAccount}</div>
              ) : null}
            </div>
          </div>

          <div className="footer-bottom-row">
            <span style={{ fontSize: '0.78rem', color: 'var(--text-faint)' }}>
              © {new Date().getFullYear()} {storefront?.settings?.storeName || '반딧불 숲속농장'}
            </span>
            <button
              type="button"
              className="owner-discrete-btn"
              onClick={() => {
                setMode((prev) => (prev === 'buyer' ? 'seller' : 'buyer'));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              {mode === 'buyer' ? '농장 관리' : '스토어 보기'}
            </button>
          </div>
        </div>
      </footer>

      <ProductDetailModal
        product={detailProduct}
        category={categories.find((c) => c.id === detailProduct?.categoryId)}
        onClose={() => setDetailProduct(null)}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        settings={storefront?.settings}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onCheckout={() => {
          setCartOpen(false);
          setCheckoutItems(cart);
        }}
      />

      <CheckoutModal
        open={Boolean(checkoutItems)}
        items={checkoutItems || []}
        settings={storefront?.settings}
        onClose={() => setCheckoutItems(null)}
        onOrderComplete={handleOrderComplete}
      />

      <OrderLookupModal
        open={lookupOpen}
        onClose={() => setLookupOpen(false)}
      />

      {toast ? (
        <div className={`toast ${toast.isError ? 'toast-error' : ''}`} role="status">
          {toast.message}
        </div>
      ) : null}
    </div>
  );
}
