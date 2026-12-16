import { useMemo, useState } from 'react';
import { Leaf, MessageSquare, Search, Send, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { createComment } from '../lib/api';
import { formatDateTime, formatWon } from '../lib/format';
import { ProductCard } from './ProductCard';

export function BuyerStorefront({
  storefront,
  selectedCategoryId,
  onSelectProduct,
  onAddToCart,
  onCommentAdded,
  onToast,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCultivar, setSelectedCultivar] = useState('all');
  const [tasteFilter, setTasteFilter] = useState('all'); // all | sweet | tangy | gift | instock
  const [sortBy, setSortBy] = useState('featured');

  const [commentAuthor, setCommentAuthor] = useState('');
  const [commentContent, setCommentContent] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);

  const categoryProducts = useMemo(() => {
    const all = storefront?.products || [];
    if (selectedCategoryId === 'all') return all;
    return all.filter((p) => p.categoryId === selectedCategoryId);
  }, [storefront?.products, selectedCategoryId]);

  const cultivarOptions = useMemo(() => {
    const set = new Set();
    for (const p of categoryProducts) {
      const c = p.attributes?.cultivar;
      if (c) set.add(c);
    }
    return Array.from(set);
  }, [categoryProducts]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = categoryProducts.filter((p) => {
      const attrs = p.attributes || {};
      if (selectedCultivar !== 'all' && attrs.cultivar !== selectedCultivar) {
        return false;
      }

      if (tasteFilter === 'sweet' && Number(attrs.sugarBrix || 0) < 15 && attrs.acidity !== '낮음') {
        return false;
      }
      if (tasteFilter === 'tangy' && !['중상', '상큼함', '중간'].includes(attrs.acidity)) {
        return false;
      }
      if (tasteFilter === 'gift') {
        const hasGift = p.variants.some((v) => v.isActive && v.grade.includes('선물'));
        if (!hasGift) return false;
      }
      if (tasteFilter === 'instock') {
        const available = p.status === 'active' && p.variants.some((v) => v.isActive && v.stock > 0);
        if (!available) return false;
      }

      if (!q) return true;
      const haystack = [
        p.name,
        p.subtitle,
        p.description,
        attrs.cultivar,
        attrs.origin,
        ...(p.badges || []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    const getMinPrice = (p) => {
      const prices = p.variants.filter((v) => v.isActive).map((v) => v.price);
      return prices.length ? Math.min(...prices) : 0;
    };

    return [...list].sort((a, b) => {
      if (sortBy === 'price_asc') return getMinPrice(a) - getMinPrice(b);
      if (sortBy === 'price_desc') return getMinPrice(b) - getMinPrice(a);
      if (sortBy === 'brix_desc') {
        return Number(b.attributes?.sugarBrix || 0) - Number(a.attributes?.sugarBrix || 0);
      }
      return (a.sortOrder ?? 999) - (b.sortOrder ?? 999);
    });
  }, [categoryProducts, selectedCultivar, tasteFilter, searchQuery, sortBy]);

  const featuredTop = useMemo(
    () => categoryProducts.filter((p) => p.status === 'active').slice(0, 3),
    [categoryProducts]
  );

  const settings = storefront?.settings || {};
  const farmStory = storefront?.farmStory || { title: '반딧불 숲속농장은요...', body: '', images: [] };
  const comments = storefront?.comments || [];
  const heroLines = String(
    settings.heroTitle ||
      '향기롭고 단맛이 좋은 감홍사과,\n반딧불이의 고장 청정 무주에서 자란 사과를 만나보세요.'
  ).split('\n');

  async function handleCommentSubmit(e) {
    e.preventDefault();
    setCommentSubmitting(true);
    try {
      await createComment({ author: commentAuthor, content: commentContent });
      setCommentAuthor('');
      setCommentContent('');
      onToast?.('소중한 댓글이 등록되었습니다.');
      await onCommentAdded?.();
    } catch (err) {
      onToast?.(err.message || '댓글 등록에 실패했습니다.', true);
    } finally {
      setCommentSubmitting(false);
    }
  }

  return (
    <main className="container">
      <section className="hero">
        <div>
          <span className="hero-eyebrow">
            <Leaf size={14} />
            {settings.storeName || '반딧불 숲속농장'} · 청정 무주 산지 직송
          </span>
          <h1>
            {heroLines.map((line, idx) => (
              <span key={idx}>
                {line}
                {idx < heroLines.length - 1 ? <br /> : null}
              </span>
            ))}
          </h1>
          {settings.heroSubtitle ? (
            <p className="hero-subtitle-note">{settings.heroSubtitle}</p>
          ) : null}
          <div className="hero-points">
            <span className="hero-point">
              <Sparkles size={15} /> 당도·식감 품종별 안내
            </span>
            <span className="hero-point">
              <Truck size={15} /> {formatWon(settings.freeShippingThreshold || 50000)} 이상 무료배송
            </span>
            <span className="hero-point">
              <ShieldCheck size={15} /> 당일 선별 산지 직송
            </span>
          </div>
        </div>

        <div className="hero-showcase">
          <div style={{ fontSize: '0.84rem', fontWeight: 700, opacity: 0.9 }}>
            지금 가장 인기 있는 제철 품종
          </div>
          {featuredTop.map((item) => {
            const minPrice = Math.min(...item.variants.filter((v) => v.isActive).map((v) => v.price));
            return (
              <button
                key={item.id}
                type="button"
                className="hero-showcase-row"
                onClick={() => onSelectProduct(item)}
              >
                <div>
                  <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>{item.name}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-soft)' }}>
                    {item.attributes?.origin} · {item.attributes?.sugarBrix}° Brix
                  </div>
                </div>
                <strong style={{ color: 'var(--apple)', fontSize: '0.96rem' }}>
                  {formatWon(minPrice)}~
                </strong>
              </button>
            );
          })}
        </div>
      </section>

      <section className="filter-panel" aria-label="사과 품종 필터">
        <div className="filter-top">
          <div className="search-box">
            <Search size={17} />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="품종명, 산지, 맛 특징으로 검색 (예: 감홍, 부사, 무주)"
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-soft)' }}>
              총 <strong>{filteredProducts.length}</strong>종
            </span>
            <select
              className="select-control"
              aria-label="정렬 기준"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="featured">추천 순</option>
              <option value="brix_desc">당도 높은 순</option>
              <option value="price_asc">낮은 가격 순</option>
              <option value="price_desc">높은 가격 순</option>
            </select>
          </div>
        </div>

        {cultivarOptions.length > 0 ? (
          <div className="chip-row">
            <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-soft)', marginRight: 4 }}>
              품종별:
            </span>
            <button
              type="button"
              className={`chip ${selectedCultivar === 'all' ? 'active' : ''}`}
              onClick={() => setSelectedCultivar('all')}
            >
              전체 품종
            </button>
            {cultivarOptions.map((c) => (
              <button
                key={c}
                type="button"
                className={`chip ${selectedCultivar === c ? 'active' : ''}`}
                onClick={() => setSelectedCultivar(c)}
              >
                {c}
              </button>
            ))}
          </div>
        ) : null}

        <div className="chip-row">
          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-soft)', marginRight: 4 }}>
            취향·용도:
          </span>
          {[
            { id: 'all', label: '전체 보기' },
            { id: 'sweet', label: '달콤·고당도' },
            { id: 'tangy', label: '새콤달콤' },
            { id: 'gift', label: '선물용 가능' },
            { id: 'instock', label: '바로 구매 가능' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`chip ${tasteFilter === tab.id ? 'active-warm' : ''}`}
              onClick={() => setTasteFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {filteredProducts.length === 0 ? (
        <div className="empty-state" style={{ marginBottom: 48 }}>
          <h3 style={{ marginTop: 0 }}>조건에 맞는 사과 품종이 없습니다.</h3>
          <p>검색어나 필터를 초기화해 보세요.</p>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              setSearchQuery('');
              setSelectedCultivar('all');
              setTasteFilter('all');
            }}
          >
            필터 초기화
          </button>
        </div>
      ) : (
        <section className="product-grid" aria-label="판매 상품 목록">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onSelectProduct={onSelectProduct}
              onAddToCart={onAddToCart}
            />
          ))}
        </section>
      )}

      {/* Farm Story & Community Comments */}
      <section id="farm-story" className="story-section" aria-label="농장 이야기 및 방명록">
        <div className="story-card">
          <div className="story-content">
            <span className="badge badge-orchard" style={{ marginBottom: 10 }}>
              농장 이야기
            </span>
            <h2 className="story-title">{farmStory.title || '반딧불 숲속농장은요...'}</h2>
            <div className="story-body">
              {String(farmStory.body || '')
                .split('\n')
                .map((para, idx) =>
                  para.trim() ? <p key={idx}>{para}</p> : <br key={idx} />
                )}
            </div>
          </div>

          {(farmStory.images || []).length > 0 ? (
            <div
              className={`story-gallery ${
                farmStory.images.length === 1 ? 'story-gallery-single' : ''
              }`}
            >
              {farmStory.images.map((imgUrl, idx) => (
                <div key={idx} className="story-photo-wrap">
                  <img src={imgUrl} alt={`반딧불 숲속농장 사진 ${idx + 1}`} />
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div className="comments-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.08rem' }}>
              <MessageSquare size={18} color="var(--orchard)" />
              농장 응원 · 후기 댓글 ({comments.length})
            </h3>
          </div>

          <form className="comment-form" onSubmit={handleCommentSubmit}>
            <div className="comment-form-inputs">
              <input
                required
                maxLength={30}
                value={commentAuthor}
                onChange={(e) => setCommentAuthor(e.target.value)}
                placeholder="이름 또는 닉네임"
              />
              <input
                required
                maxLength={500}
                value={commentContent}
                onChange={(e) => setCommentContent(e.target.value)}
                placeholder="반딧불 숲속농장에 따뜻한 한마디나 문의를 남겨주세요."
              />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={commentSubmitting}>
              <Send size={14} />
              {commentSubmitting ? '등록 중...' : '댓글 올리기'}
            </button>
          </form>

          <div className="comment-list">
            {comments.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-soft)', fontSize: '0.88rem' }}>
                첫 번째 댓글을 남겨주세요!
              </div>
            ) : (
              comments.map((cmt) => (
                <div key={cmt.id} className={`comment-item ${cmt.isOwner ? 'comment-owner' : ''}`}>
                  <div className="comment-meta">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <strong>{cmt.author}</strong>
                      {cmt.isOwner ? (
                        <span className="badge badge-orchard">농장주</span>
                      ) : null}
                    </div>
                    <span style={{ fontSize: '0.76rem', color: 'var(--text-faint)' }}>
                      {formatDateTime(cmt.createdAt)}
                    </span>
                  </div>
                  <div className="comment-text">{cmt.content}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
