import { useState } from 'react';
import { MapPin, ShoppingBag, Sparkles } from 'lucide-react';
import { formatWon } from '../lib/format';

export function ProductCard({ product, onSelectProduct, onAddToCart }) {
  const activeVariants = product.variants.filter((v) => v.isActive);
  const firstAvailable = activeVariants.find((v) => v.stock > 0) || activeVariants[0];
  const [selectedVariantId, setSelectedVariantId] = useState(firstAvailable?.id || '');

  const currentVariant =
    activeVariants.find((v) => v.id === selectedVariantId) || firstAvailable;
  const isSoldOut =
    product.status === 'soldout' || !activeVariants.some((v) => v.stock > 0);

  const attrs = product.attributes || {};

  function handleQuickAdd(e) {
    e.stopPropagation();
    if (!currentVariant || isSoldOut || currentVariant.stock <= 0) return;
    onAddToCart(product, currentVariant, 1);
  }

  return (
    <article className="product-card">
      <div className="product-media" onClick={() => onSelectProduct(product)}>
        <img src={product.imageUrl || '/images/apples/fuji.svg'} alt={product.name} />
        <div className="badge-stack">
          {attrs.cultivar ? (
            <span className="badge badge-apple">{attrs.cultivar}</span>
          ) : null}
          {(product.badges || []).slice(0, 2).map((badge) => (
            <span key={badge} className="badge">
              {badge}
            </span>
          ))}
        </div>
        {isSoldOut ? <div className="soldout-overlay">일시 품절</div> : null}
      </div>

      <div className="product-body">
        <div className="product-meta-line">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <MapPin size={13} />
            {attrs.origin || '산지 직송'}
          </span>
          {attrs.harvestWindow ? <span>{attrs.harvestWindow}</span> : null}
        </div>

        <h3 className="product-title" onClick={() => onSelectProduct(product)}>
          {product.name}
        </h3>

        {product.subtitle ? (
          <p className="product-subtitle">{product.subtitle}</p>
        ) : null}

        <div className="taste-pills">
          {attrs.sugarBrix ? (
            <span className="taste-pill">
              <Sparkles size={11} style={{ display: 'inline', marginRight: 3 }} />
              당도 {attrs.sugarBrix}° Brix
            </span>
          ) : null}
          {attrs.acidity ? (
            <span className="taste-pill">산도 {attrs.acidity}</span>
          ) : null}
        </div>

        {activeVariants.length > 0 ? (
          <select
            className="variant-mini-select"
            aria-label={`${product.name} 옵션 선택`}
            value={currentVariant?.id || ''}
            onChange={(e) => setSelectedVariantId(e.target.value)}
            disabled={isSoldOut}
          >
            {activeVariants.map((v) => (
              <option key={v.id} value={v.id} disabled={v.stock <= 0}>
                {v.label} — {formatWon(v.price)}
                {v.stock <= 0 ? ' (품절)' : v.stock <= 5 ? ` (잔여 ${v.stock})` : ''}
              </option>
            ))}
          </select>
        ) : null}

        <div className="product-footer">
          <div className="price-block">
            {currentVariant?.compareAtPrice ? (
              <span className="price-compare">
                {formatWon(currentVariant.compareAtPrice)}
              </span>
            ) : null}
            <span className="price-current">
              {currentVariant ? formatWon(currentVariant.price) : '-'}
            </span>
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => onSelectProduct(product)}
            >
              상세
            </button>
            <button
              type="button"
              className="btn btn-apple btn-sm"
              onClick={handleQuickAdd}
              disabled={isSoldOut || !currentVariant || currentVariant.stock <= 0}
            >
              <ShoppingBag size={14} />
              담기
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
