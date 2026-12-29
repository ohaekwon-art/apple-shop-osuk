import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createInitialSeedData, DEFAULT_APPLE_ATTRIBUTE_SCHEMA } from './seed.mjs';

export const ORDER_STATUSES = ['pending', 'confirmed', 'packing', 'shipped', 'delivered', 'cancelled'];
export const PRODUCT_STATUSES = ['active', 'soldout', 'hidden'];

const ALLOWED_IMAGE_MIME = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/svg+xml': '.svg',
};

export class AppError extends Error {
  constructor(message, statusCode = 400, code = 'BAD_REQUEST') {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

function slugify(input, fallbackPrefix = 'item') {
  const cleaned = String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9가-힣\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  if (cleaned) return cleaned;
  return `${fallbackPrefix}-${crypto.randomBytes(3).toString('hex')}`;
}

function normalizePhone(phone) {
  return String(phone || '').replace(/[^0-9]/g, '');
}

function ensureNonEmptyString(val, fieldLabel) {
  const trimmed = String(val ?? '').trim();
  if (!trimmed) {
    throw new AppError(`${fieldLabel}을(를) 입력해 주세요.`, 400, 'VALIDATION_ERROR');
  }
  return trimmed;
}

function ensureNonNegativeInt(val, fieldLabel) {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0 || !Number.isInteger(num)) {
    throw new AppError(`${fieldLabel}은(는) 0 이상의 정수여야 합니다.`, 400, 'VALIDATION_ERROR');
  }
  return num;
}

function normalizeVariants(rawVariants) {
  if (!Array.isArray(rawVariants) || rawVariants.length === 0) {
    throw new AppError('최소 1개 이상의 판매 옵션(중량/등급/가격)이 필요합니다.', 400, 'VALIDATION_ERROR');
  }

  const seenIds = new Set();
  return rawVariants.map((variant, idx) => {
    const label = ensureNonEmptyString(variant.label, `옵션 ${idx + 1} 이름`);
    const price = ensureNonNegativeInt(variant.price, `${label} 가격`);
    const stock = ensureNonNegativeInt(variant.stock ?? 0, `${label} 재고`);
    const weightKg = variant.weightKg !== undefined && variant.weightKg !== null && variant.weightKg !== ''
      ? Number(variant.weightKg)
      : null;

    if (weightKg !== null && (!Number.isFinite(weightKg) || weightKg <= 0)) {
      throw new AppError(`${label} 중량(kg)은 0보다 커야 합니다.`, 400, 'VALIDATION_ERROR');
    }

    let compareAtPrice = null;
    if (variant.compareAtPrice !== undefined && variant.compareAtPrice !== null && variant.compareAtPrice !== '') {
      compareAtPrice = ensureNonNegativeInt(variant.compareAtPrice, `${label} 정상가`);
      if (compareAtPrice <= price) {
        compareAtPrice = null;
      }
    }

    let id = String(variant.id || '').trim();
    if (!id || seenIds.has(id)) {
      id = `${slugify(label, 'opt')}-${crypto.randomBytes(2).toString('hex')}`;
    }
    seenIds.add(id);

    return {
      id,
      label,
      weightKg,
      grade: String(variant.grade || '').trim() || '일반',
      price,
      compareAtPrice,
      stock,
      isActive: variant.isActive !== false,
    };
  });
}

function syncProductStockStatus(product) {
  if (product.status === 'hidden') return product;
  const hasAvailableVariant = product.variants.some((v) => v.isActive && v.stock > 0);
  product.status = hasAvailableVariant ? 'active' : 'soldout';
  return product;
}

export class JsonStore {
  constructor(dataDir, options = {}) {
    this.dataDir = dataDir;
    this.inlineUploads = Boolean(options.inlineUploads);
    this.storeFile = path.join(dataDir, 'store.json');
    this.uploadsDir = path.join(dataDir, 'uploads');
    this._lock = Promise.resolve();
    this._data = null;
  }

  async withLock(fn) {
    const run = this._lock.then(fn, fn);
    this._lock = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  async init() {
    await fs.mkdir(this.dataDir, { recursive: true });
    await fs.mkdir(this.uploadsDir, { recursive: true });

    try {
      const raw = await fs.readFile(this.storeFile, 'utf8');
      this._data = JSON.parse(raw);
      const defaults = createInitialSeedData();
      this._data.settings = { ...defaults.settings, ...(this._data.settings || {}) };
      if (!this._data.farmStory) {
        this._data.farmStory = defaults.farmStory;
      }
      if (!Array.isArray(this._data.comments)) {
        this._data.comments = defaults.comments;
      }
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
      this._data = createInitialSeedData();
      await this._persist();
    }
  }

  async _persist() {
    const tmpFile = `${this.storeFile}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    await fs.writeFile(tmpFile, JSON.stringify(this._data, null, 2), 'utf8');
    await fs.rename(tmpFile, this.storeFile);
  }

  _sanitizePublicSettings(settings) {
    return {
      storeName: settings.storeName,
      tagline: settings.tagline,
      noticeBanner: settings.noticeBanner,
      heroTitle: settings.heroTitle,
      heroSubtitle: settings.heroSubtitle,
      freeShippingThreshold: settings.freeShippingThreshold,
      shippingFee: settings.shippingFee,
      ownerName: settings.ownerName,
      farmAddress: settings.farmAddress,
      businessNumber: settings.businessNumber,
      contactPhone: settings.contactPhone,
      contactEmail: settings.contactEmail,
      bankAccount: settings.bankAccount,
    };
  }

  async getPublicStorefront() {
    const activeCategories = this._data.categories
      .filter((c) => c.active)
      .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
    const activeCatIds = new Set(activeCategories.map((c) => c.id));

    const products = this._data.products
      .filter((p) => p.status !== 'hidden' && activeCatIds.has(p.categoryId))
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));

    const comments = [...(this._data.comments || [])].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );

    return {
      settings: this._sanitizePublicSettings(this._data.settings),
      categories: activeCategories,
      products,
      farmStory: this._data.farmStory,
      comments,
    };
  }

  async verifySellerPin(pin) {
    return String(pin ?? '') === String(this._data.settings.sellerPin ?? '1234');
  }

  async getAdminSnapshot() {
    const categories = [...this._data.categories].sort(
      (a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99)
    );
    const products = [...this._data.products].sort(
      (a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999)
    );
    const orders = [...this._data.orders].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );

    const activeOrders = orders.filter((o) => o.status !== 'cancelled');
    const pendingFulfillmentCount = orders.filter((o) =>
      ['pending', 'confirmed', 'packing'].includes(o.status)
    ).length;
    const totalRevenue = activeOrders.reduce((acc, o) => acc + o.totalAmount, 0);
    const lowStockProducts = products.filter(
      (p) =>
        p.status !== 'hidden' &&
        p.variants.some((v) => v.isActive && v.stock > 0 && v.stock <= 5)
    ).length;

    const comments = [...(this._data.comments || [])].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );

    return {
      settings: this._data.settings,
      categories,
      products,
      orders,
      farmStory: this._data.farmStory,
      comments,
      metrics: {
        totalProducts: products.length,
        activeProducts: products.filter((p) => p.status === 'active').length,
        soldoutProducts: products.filter((p) => p.status === 'soldout').length,
        lowStockProducts,
        totalOrders: orders.length,
        pendingFulfillmentCount,
        totalRevenue,
      },
    };
  }

  async createCategory(payload) {
    return this.withLock(async () => {
      const name = ensureNonEmptyString(payload.name, '카테고리 이름');
      const slug = slugify(payload.slug || name, 'cat');
      if (this._data.categories.some((c) => c.slug === slug || c.id === slug)) {
        throw new AppError('이미 같은 이름 또는 슬러그의 카테고리가 있습니다.', 409, 'DUPLICATE');
      }

      const now = new Date().toISOString();
      const category = {
        id: slug,
        slug,
        name,
        description: String(payload.description || '').trim(),
        active: payload.active !== false,
        sortOrder: Number(payload.sortOrder) || this._data.categories.length + 1,
        attributeSchema:
          Array.isArray(payload.attributeSchema) && payload.attributeSchema.length > 0
            ? payload.attributeSchema
            : DEFAULT_APPLE_ATTRIBUTE_SCHEMA,
        createdAt: now,
        updatedAt: now,
      };

      this._data.categories.push(category);
      await this._persist();
      return category;
    });
  }

  async updateCategory(id, patch) {
    return this.withLock(async () => {
      const cat = this._data.categories.find((c) => c.id === id);
      if (!cat) {
        throw new AppError('카테고리를 찾을 수 없습니다.', 404, 'NOT_FOUND');
      }
      if (patch.name !== undefined) {
        cat.name = ensureNonEmptyString(patch.name, '카테고리 이름');
      }
      if (patch.description !== undefined) {
        cat.description = String(patch.description || '').trim();
      }
      if (patch.active !== undefined) {
        if (!patch.active && this._data.categories.filter((c) => c.active).length <= 1 && cat.active) {
          throw new AppError('최소 1개의 활성 카테고리는 유지되어야 합니다.', 400, 'VALIDATION_ERROR');
        }
        cat.active = Boolean(patch.active);
      }
      if (patch.sortOrder !== undefined) {
        cat.sortOrder = Number(patch.sortOrder) || cat.sortOrder;
      }
      if (Array.isArray(patch.attributeSchema)) {
        cat.attributeSchema = patch.attributeSchema;
      }
      cat.updatedAt = new Date().toISOString();
      await this._persist();
      return cat;
    });
  }

  async createProduct(payload) {
    return this.withLock(async () => {
      const categoryId = String(payload.categoryId || 'apples').trim();
      const category = this._data.categories.find((c) => c.id === categoryId);
      if (!category) {
        throw new AppError('선택한 카테고리를 찾을 수 없습니다.', 400, 'VALIDATION_ERROR');
      }

      const name = ensureNonEmptyString(payload.name, '상품명');
      const variants = normalizeVariants(payload.variants);
      const now = new Date().toISOString();
      const baseSlug = slugify(name, 'apple');
      const uniqueId = this._data.products.some((p) => p.id === baseSlug)
        ? `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`
        : baseSlug;

      const requestedStatus = PRODUCT_STATUSES.includes(payload.status) ? payload.status : 'active';

      const product = {
        id: uniqueId,
        categoryId,
        name,
        subtitle: String(payload.subtitle || '').trim(),
        description: String(payload.description || '').trim(),
        badges: Array.isArray(payload.badges)
          ? payload.badges.map((b) => String(b).trim()).filter(Boolean)
          : [],
        imageUrl: String(payload.imageUrl || '/images/apples/fuji.svg').trim(),
        status: requestedStatus,
        featured: Boolean(payload.featured),
        sortOrder: Number(payload.sortOrder) || this._data.products.length + 1,
        attributes: payload.attributes && typeof payload.attributes === 'object' ? { ...payload.attributes } : {},
        variants,
        createdAt: now,
        updatedAt: now,
      };

      if (product.status !== 'hidden') {
        syncProductStockStatus(product);
      }

      this._data.products.push(product);
      await this._persist();
      return product;
    });
  }

  async updateProduct(id, patch) {
    return this.withLock(async () => {
      const product = this._data.products.find((p) => p.id === id);
      if (!product) {
        throw new AppError('상품을 찾을 수 없습니다.', 404, 'NOT_FOUND');
      }

      if (patch.categoryId !== undefined) {
        const categoryExists = this._data.categories.some((c) => c.id === patch.categoryId);
        if (!categoryExists) {
          throw new AppError('유효하지 않은 카테고리입니다.', 400, 'VALIDATION_ERROR');
        }
        product.categoryId = patch.categoryId;
      }
      if (patch.name !== undefined) {
        product.name = ensureNonEmptyString(patch.name, '상품명');
      }
      if (patch.subtitle !== undefined) {
        product.subtitle = String(patch.subtitle || '').trim();
      }
      if (patch.description !== undefined) {
        product.description = String(patch.description || '').trim();
      }
      if (patch.badges !== undefined) {
        product.badges = Array.isArray(patch.badges)
          ? patch.badges.map((b) => String(b).trim()).filter(Boolean)
          : [];
      }
      if (patch.imageUrl !== undefined) {
        product.imageUrl = String(patch.imageUrl || '/images/apples/fuji.svg').trim();
      }
      if (patch.featured !== undefined) {
        product.featured = Boolean(patch.featured);
      }
      if (patch.sortOrder !== undefined) {
        product.sortOrder = Number(patch.sortOrder) || product.sortOrder;
      }
      if (patch.attributes !== undefined && typeof patch.attributes === 'object') {
        product.attributes = { ...product.attributes, ...patch.attributes };
      }
      if (patch.variants !== undefined) {
        product.variants = normalizeVariants(patch.variants);
      }
      if (patch.status !== undefined) {
        if (!PRODUCT_STATUSES.includes(patch.status)) {
          throw new AppError('유효하지 않은 상품 상태입니다.', 400, 'VALIDATION_ERROR');
        }
        product.status = patch.status;
      }

      // Keep active/soldout synchronized with actual available stock unless hidden
      if (product.status !== 'hidden') {
        const hasStock = product.variants.some((v) => v.isActive && v.stock > 0);
        if (patch.status === 'soldout') {
          product.status = 'soldout';
        } else if (patch.variants !== undefined || patch.status === 'active') {
          product.status = hasStock ? 'active' : 'soldout';
        }
      }

      product.updatedAt = new Date().toISOString();
      await this._persist();
      return product;
    });
  }

  async deleteProduct(id) {
    return this.withLock(async () => {
      const idx = this._data.products.findIndex((p) => p.id === id);
      if (idx === -1) {
        throw new AppError('삭제할 상품을 찾을 수 없습니다.', 404, 'NOT_FOUND');
      }
      const [removed] = this._data.products.splice(idx, 1);
      await this._persist();
      return removed;
    });
  }

  async createOrder(payload) {
    return this.withLock(async () => {
      const rawItems = payload?.items;
      if (!Array.isArray(rawItems) || rawItems.length === 0) {
        throw new AppError('주문할 상품이 비어 있습니다.', 400, 'VALIDATION_ERROR');
      }

      const customerInput = payload?.customer || {};
      const customer = {
        name: ensureNonEmptyString(customerInput.name, '수령인 이름'),
        phone: ensureNonEmptyString(customerInput.phone, '연락처'),
        postalCode: String(customerInput.postalCode || '').trim(),
        address: ensureNonEmptyString(customerInput.address, '배송지 주소'),
        addressDetail: String(customerInput.addressDetail || '').trim(),
        deliveryNote: String(customerInput.deliveryNote || '').trim(),
      };

      // Merge duplicate productId + variantId lines cleanly before stock verification
      const mergedLines = new Map();
      for (const rawItem of rawItems) {
        const productId = ensureNonEmptyString(rawItem.productId, '상품 ID');
        const variantId = ensureNonEmptyString(rawItem.variantId, '옵션 ID');
        const quantity = ensureNonNegativeInt(rawItem.quantity, '수량');
        if (quantity < 1) {
          throw new AppError('주문 수량은 1개 이상이어야 합니다.', 400, 'VALIDATION_ERROR');
        }
        const key = `${productId}::${variantId}`;
        mergedLines.set(key, (mergedLines.get(key) || 0) + quantity);
      }

      const orderItems = [];
      const stockMutations = [];

      for (const [key, quantity] of mergedLines.entries()) {
        const [productId, variantId] = key.split('::');
        const product = this._data.products.find((p) => p.id === productId);
        if (!product || product.status !== 'active') {
          throw new AppError('현재 판매 중이 아닌 상품이 포함되어 있습니다.', 400, 'UNAVAILABLE_PRODUCT');
        }
        const variant = product.variants.find((v) => v.id === variantId && v.isActive);
        if (!variant) {
          throw new AppError(`${product.name}의 선택한 옵션을 찾을 수 없습니다.`, 400, 'UNAVAILABLE_VARIANT');
        }
        if (variant.stock < quantity) {
          throw new AppError(
            `${product.name} (${variant.label})의 재고가 부족합니다. (남은 수량: ${variant.stock}개)`,
            409,
            'INSUFFICIENT_STOCK'
          );
        }

        const lineTotal = variant.price * quantity;
        orderItems.push({
          productId: product.id,
          productName: product.name,
          cultivar: product.attributes?.cultivar || '',
          variantId: variant.id,
          variantLabel: variant.label,
          unitPrice: variant.price,
          quantity,
          lineTotal,
        });
        stockMutations.push({ product, variant, quantity });
      }

      // Apply stock deductions atomically
      const now = new Date().toISOString();
      for (const { product, variant, quantity } of stockMutations) {
        variant.stock -= quantity;
        syncProductStockStatus(product);
        product.updatedAt = now;
      }

      const subtotal = orderItems.reduce((sum, item) => sum + item.lineTotal, 0);
      const { freeShippingThreshold, shippingFee } = this._data.settings;
      const calculatedShipping = subtotal >= freeShippingThreshold ? 0 : shippingFee;
      const totalAmount = subtotal + calculatedShipping;

      const dateTag = now.slice(0, 10).replace(/-/g, '');
      const seq = String(this._data.orders.length + 1).padStart(4, '0');
      const paymentMethod = payload.paymentMethod === 'card_mock' ? 'card_mock' : 'bank_transfer';

      const order = {
        id: `ord-${crypto.randomUUID()}`,
        orderNumber: `OSK-${dateTag}-${seq}`,
        status: paymentMethod === 'card_mock' ? 'confirmed' : 'pending',
        items: orderItems,
        subtotal,
        shippingFee: calculatedShipping,
        totalAmount,
        paymentMethod,
        customer,
        createdAt: now,
        updatedAt: now,
      };

      this._data.orders.push(order);
      await this._persist();

      return {
        order,
        bankAccount: this._data.settings.bankAccount,
      };
    });
  }

  async lookupOrder({ orderNumber, phone }) {
    const cleanOrderNo = String(orderNumber || '').trim().toUpperCase();
    const cleanPhone = normalizePhone(phone);
    if (!cleanOrderNo || cleanPhone.length < 4) {
      throw new AppError('주문번호와 연락처(또는 뒤 4자리)를 입력해 주세요.', 400, 'VALIDATION_ERROR');
    }

    const order = this._data.orders.find((o) => {
      if (o.orderNumber.toUpperCase() !== cleanOrderNo) return false;
      const storedPhone = normalizePhone(o.customer?.phone);
      return storedPhone === cleanPhone || storedPhone.endsWith(cleanPhone);
    });

    if (!order) {
      throw new AppError('일치하는 주문 내역을 찾을 수 없습니다.', 404, 'NOT_FOUND');
    }
    return order;
  }

  async updateOrderStatus(orderId, nextStatus) {
    return this.withLock(async () => {
      if (!ORDER_STATUSES.includes(nextStatus)) {
        throw new AppError('유효하지 않은 주문 상태입니다.', 400, 'VALIDATION_ERROR');
      }
      const order = this._data.orders.find((o) => o.id === orderId);
      if (!order) {
        throw new AppError('주문을 찾을 수 없습니다.', 404, 'NOT_FOUND');
      }

      const prevStatus = order.status;
      if (prevStatus === nextStatus) return order;

      const now = new Date().toISOString();
      // Restore stock when transitioning into cancelled; deduct if reopening from cancelled
      if (prevStatus !== 'cancelled' && nextStatus === 'cancelled') {
        for (const item of order.items) {
          const product = this._data.products.find((p) => p.id === item.productId);
          const variant = product?.variants.find((v) => v.id === item.variantId);
          if (variant) {
            variant.stock += item.quantity;
            syncProductStockStatus(product);
            product.updatedAt = now;
          }
        }
      } else if (prevStatus === 'cancelled' && nextStatus !== 'cancelled') {
        for (const item of order.items) {
          const product = this._data.products.find((p) => p.id === item.productId);
          const variant = product?.variants.find((v) => v.id === item.variantId);
          if (!variant || variant.stock < item.quantity) {
            throw new AppError('재고가 부족하여 취소된 주문을 복원할 수 없습니다.', 409, 'INSUFFICIENT_STOCK');
          }
        }
        for (const item of order.items) {
          const product = this._data.products.find((p) => p.id === item.productId);
          const variant = product?.variants.find((v) => v.id === item.variantId);
          variant.stock -= item.quantity;
          syncProductStockStatus(product);
          product.updatedAt = now;
        }
      }

      order.status = nextStatus;
      order.updatedAt = now;
      await this._persist();
      return order;
    });
  }

  async updateSettings(patch) {
    return this.withLock(async () => {
      const s = this._data.settings;
      if (patch.storeName !== undefined) {
        s.storeName = ensureNonEmptyString(patch.storeName, '상점 이름');
      }
      if (patch.tagline !== undefined) {
        s.tagline = String(patch.tagline || '').trim();
      }
      if (patch.noticeBanner !== undefined) {
        s.noticeBanner = String(patch.noticeBanner || '').trim();
      }
      if (patch.heroTitle !== undefined) {
        s.heroTitle = ensureNonEmptyString(patch.heroTitle, '메인 문구');
      }
      if (patch.heroSubtitle !== undefined) {
        s.heroSubtitle = String(patch.heroSubtitle || '').trim();
      }
      if (patch.freeShippingThreshold !== undefined) {
        s.freeShippingThreshold = ensureNonNegativeInt(patch.freeShippingThreshold, '무료배송 기준 금액');
      }
      if (patch.shippingFee !== undefined) {
        s.shippingFee = ensureNonNegativeInt(patch.shippingFee, '기본 배송비');
      }
      if (patch.ownerName !== undefined) {
        s.ownerName = ensureNonEmptyString(patch.ownerName, '대표자 이름');
      }
      if (patch.farmAddress !== undefined) {
        s.farmAddress = String(patch.farmAddress || '').trim();
      }
      if (patch.businessNumber !== undefined) {
        s.businessNumber = String(patch.businessNumber || '').trim();
      }
      if (patch.contactPhone !== undefined) {
        s.contactPhone = String(patch.contactPhone || '').trim();
      }
      if (patch.contactEmail !== undefined) {
        s.contactEmail = String(patch.contactEmail || '').trim();
      }
      if (patch.bankAccount !== undefined) {
        s.bankAccount = ensureNonEmptyString(patch.bankAccount, '입금 계좌 안내');
      }
      if (patch.sellerPin !== undefined && String(patch.sellerPin).trim() !== '') {
        const pin = String(patch.sellerPin).trim();
        if (pin.length < 4 || pin.length > 12) {
          throw new AppError('판매자 PIN은 4~12자리여야 합니다.', 400, 'VALIDATION_ERROR');
        }
        s.sellerPin = pin;
      }
      s.updatedAt = new Date().toISOString();
      await this._persist();
      return s;
    });
  }

  async updateFarmStory(patch) {
    return this.withLock(async () => {
      const story = this._data.farmStory || { title: '반딧불 숲속농장은요...', body: '', images: [] };
      if (patch.title !== undefined) {
        story.title = ensureNonEmptyString(patch.title, '스토리 제목');
      }
      if (patch.body !== undefined) {
        story.body = String(patch.body || '').trim();
      }
      if (patch.images !== undefined) {
        if (!Array.isArray(patch.images)) {
          throw new AppError('사진 목록 형식이 올바르지 않습니다.', 400, 'VALIDATION_ERROR');
        }
        story.images = patch.images.map((url) => String(url || '').trim()).filter(Boolean);
      }
      story.updatedAt = new Date().toISOString();
      this._data.farmStory = story;
      await this._persist();
      return story;
    });
  }

  async createComment(payload, { isOwner = false } = {}) {
    return this.withLock(async () => {
      const defaultAuthor = isOwner ? this._data.settings.ownerName || '농장주' : '';
      const author = ensureNonEmptyString(payload?.author || defaultAuthor, '작성자 이름').slice(0, 30);
      const content = ensureNonEmptyString(payload?.content, '댓글 내용').slice(0, 500);

      const comment = {
        id: `cmt-${crypto.randomUUID()}`,
        author,
        content,
        isOwner: Boolean(isOwner),
        createdAt: new Date().toISOString(),
      };
      this._data.comments = this._data.comments || [];
      this._data.comments.push(comment);
      await this._persist();
      return comment;
    });
  }

  async deleteComment(id) {
    return this.withLock(async () => {
      const list = this._data.comments || [];
      const idx = list.findIndex((c) => c.id === id);
      if (idx === -1) {
        throw new AppError('삭제할 댓글을 찾을 수 없습니다.', 404, 'NOT_FOUND');
      }
      const [removed] = list.splice(idx, 1);
      await this._persist();
      return removed;
    });
  }

  async saveUpload({ mimeType, dataBase64 }) {
    const ext = ALLOWED_IMAGE_MIME[mimeType];
    if (!ext) {
      throw new AppError('PNG, JPG, WEBP, GIF, SVG 이미지만 업로드할 수 있습니다.', 400, 'INVALID_FILE_TYPE');
    }

    const base64Clean = String(dataBase64 || '').replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(base64Clean, 'base64');
    if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
      throw new AppError('이미지 크기는 5MB 이하여야 합니다.', 400, 'FILE_TOO_LARGE');
    }

    if (this.inlineUploads) {
      return `data:${mimeType};base64,${buffer.toString('base64')}`;
    }

    const filename = `apple-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
    const targetPath = path.join(this.uploadsDir, filename);
    await fs.writeFile(targetPath, buffer);
    return `/uploads/${filename}`;
  }
}
