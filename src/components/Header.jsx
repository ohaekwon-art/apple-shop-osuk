import { Apple, ArrowLeft, ClipboardList, ShoppingBag } from 'lucide-react';

export function Header({
  settings,
  mode,
  onChangeMode,
  categories,
  selectedCategoryId,
  onSelectCategory,
  cartCount,
  onOpenCart,
  onOpenLookup,
}) {
  const showCategoryTabs = mode === 'buyer' && categories.length > 1;

  return (
    <header className="site-header">
      {settings?.noticeBanner ? (
        <div className="notice-bar">{settings.noticeBanner}</div>
      ) : null}

      <div className="container header-inner">
        <button
          type="button"
          className="brand-btn"
          onClick={() => onChangeMode('buyer')}
        >
          <span className="brand-mark">
            <Apple size={22} strokeWidth={2.2} />
          </span>
          <span>
            <div className="brand-title">{settings?.storeName || '반딧불 숲속농장'}</div>
            <div className="brand-sub">{settings?.tagline || '청정 무주 산지 직송 사과'}</div>
          </span>
        </button>

        <div className="header-actions">
          {mode === 'buyer' ? (
            <>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={onOpenLookup}
              >
                <ClipboardList size={16} />
                주문조회
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onOpenCart}
              >
                <ShoppingBag size={16} />
                장바구니
                {cartCount > 0 ? <span className="cart-badge">{cartCount}</span> : null}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => onChangeMode('buyer')}
            >
              <ArrowLeft size={15} />
              스토어로 돌아가기
            </button>
          )}
        </div>
      </div>

      {showCategoryTabs ? (
        <nav className="category-nav" aria-label="상품 카테고리">
          <div className="container category-nav-inner">
            <button
              type="button"
              className={`cat-tab ${selectedCategoryId === 'all' ? 'active' : ''}`}
              onClick={() => onSelectCategory('all')}
            >
              전체
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`cat-tab ${selectedCategoryId === cat.id ? 'active' : ''}`}
                onClick={() => onSelectCategory(cat.id)}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </nav>
      ) : null}
    </header>
  );
}
