import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { JsonStore } from '../server/storage.mjs';

import { POST as adminAuthPost } from '../src/app/api/admin/auth/route.js';
import { POST as adminCategoriesPost } from '../src/app/api/admin/categories/route.js';
import { DELETE as adminCommentDelete } from '../src/app/api/admin/comments/[id]/route.js';
import { POST as adminCommentsPost } from '../src/app/api/admin/comments/route.js';
import { PATCH as adminOrderPatch } from '../src/app/api/admin/orders/[id]/route.js';
import { POST as adminProductsPost } from '../src/app/api/admin/products/route.js';
import { PATCH as adminSettingsPatch } from '../src/app/api/admin/settings/route.js';
import { GET as adminSnapshotGet } from '../src/app/api/admin/snapshot/route.js';
import { PATCH as adminStoryPatch } from '../src/app/api/admin/story/route.js';
import { POST as adminUploadsPost } from '../src/app/api/admin/uploads/route.js';
import { POST as commentsPost } from '../src/app/api/comments/route.js';
import { GET as orderLookupGet } from '../src/app/api/orders/lookup/route.js';
import { POST as ordersPost } from '../src/app/api/orders/route.js';
import { GET as storefrontGet } from '../src/app/api/storefront/route.js';
import { GET as uploadFileGet } from '../src/app/uploads/[filename]/route.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function makeReq(urlPath, { method = 'GET', body, headers = {} } = {}) {
  const init = {
    method,
    headers: { ...headers },
  };
  if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  return new Request(`http://127.0.0.1:3000${urlPath}`, init);
}

async function createTestStore() {
  const tempDataDir = path.join(
    rootDir,
    '.test-tmp',
    `run-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`
  );
  const store = new JsonStore(tempDataDir);
  await store.init();
  globalThis.__appleShopTestStore = store;

  return {
    store,
    async cleanup() {
      delete globalThis.__appleShopTestStore;
      await fs.rm(tempDataDir, { recursive: true, force: true });
    },
  };
}

test('storefront serves 3 apple varieties without exposing sellerPin', async () => {
  const ctx = await createTestStore();
  try {
    const res = await storefrontGet();
    assert.equal(res.status, 200);
    const data = await res.json();

    assert.equal(data.categories.length, 1);
    assert.equal(data.categories[0].id, 'apples');
    assert.equal(data.products.length, 3);
    assert.equal(data.settings.storeName, '반딧불 숲속농장');
    assert.equal(data.settings.ownerName, '권오석');
    assert.equal(data.settings.sellerPin, undefined);
    assert.ok(data.farmStory?.title);
    assert.ok(Array.isArray(data.comments));
  } finally {
    await ctx.cleanup();
  }
});

test('seller auth, product creation, order placement, stock sync, and cancellation', async () => {
  const ctx = await createTestStore();
  try {
    const unauthRes = await adminSnapshotGet(makeReq('/api/admin/snapshot'));
    assert.equal(unauthRes.status, 401);

    const authOk = await adminAuthPost(
      makeReq('/api/admin/auth', { method: 'POST', body: { pin: '1234' } })
    );
    assert.equal(authOk.status, 200);

    const createRes = await adminProductsPost(
      makeReq('/api/admin/products', {
        method: 'POST',
        headers: { 'x-seller-pin': '1234' },
        body: {
          categoryId: 'apples',
          name: '테스트 피크닉 사과',
          subtitle: '아담한 한입 사과',
          attributes: { cultivar: '피크닉', origin: '전북 무주', sugarBrix: 14.2, acidity: '중간' },
          variants: [{ label: '소포장 2kg', weightKg: 2, grade: '가정용', price: 18000, stock: 2 }],
        },
      })
    );
    assert.equal(createRes.status, 201);
    const { product } = await createRes.json();
    const variantId = product.variants[0].id;

    const failOrderRes = await ordersPost(
      makeReq('/api/orders', {
        method: 'POST',
        body: {
          items: [{ productId: product.id, variantId, quantity: 3 }],
          customer: { name: '테스터', phone: '010-1111-2222', address: '서울시 중구' },
        },
      })
    );
    assert.equal(failOrderRes.status, 409);

    const okOrderRes = await ordersPost(
      makeReq('/api/orders', {
        method: 'POST',
        body: {
          items: [{ productId: product.id, variantId, quantity: 2 }],
          customer: { name: '테스터', phone: '010-1111-2222', address: '서울시 중구' },
          paymentMethod: 'card_mock',
        },
      })
    );
    assert.equal(okOrderRes.status, 201);
    const { order } = await okOrderRes.json();
    assert.equal(order.subtotal, 36000);
    assert.equal(order.shippingFee, 3500);
    assert.equal(order.totalAmount, 39500);
    assert.equal(order.status, 'confirmed');

    const sfData = await (await storefrontGet()).json();
    const updatedProduct = sfData.products.find((p) => p.id === product.id);
    assert.equal(updatedProduct.status, 'soldout');
    assert.equal(updatedProduct.variants[0].stock, 0);

    const lookupRes = await orderLookupGet(
      makeReq(`/api/orders/lookup?orderNumber=${encodeURIComponent(order.orderNumber)}&phone=2222`)
    );
    assert.equal(lookupRes.status, 200);
    const lookupData = await lookupRes.json();
    assert.equal(lookupData.order.id, order.id);

    const cancelRes = await adminOrderPatch(
      makeReq(`/api/admin/orders/${order.id}`, {
        method: 'PATCH',
        headers: { 'x-seller-pin': '1234' },
        body: { status: 'cancelled' },
      }),
      { params: Promise.resolve({ id: order.id }) }
    );
    assert.equal(cancelRes.status, 200);

    const sfAfterCancel = await (await storefrontGet()).json();
    const restoredProduct = sfAfterCancel.products.find((p) => p.id === product.id);
    assert.equal(restoredProduct.status, 'active');
    assert.equal(restoredProduct.variants[0].stock, 2);
  } finally {
    await ctx.cleanup();
  }
});

test('category expansion and upload serving', async () => {
  const ctx = await createTestStore();
  try {
    const catRes = await adminCategoriesPost(
      makeReq('/api/admin/categories', {
        method: 'POST',
        headers: { 'x-seller-pin': '1234' },
        body: {
          slug: 'apple-juice',
          name: '사과즙',
          description: '100% 착즙 사과즙',
        },
      })
    );
    assert.equal(catRes.status, 201);

    const sfData = await (await storefrontGet()).json();
    assert.equal(sfData.categories.length, 2);

    const pngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const uploadRes = await adminUploadsPost(
      makeReq('/api/admin/uploads', {
        method: 'POST',
        headers: { 'x-seller-pin': '1234' },
        body: { mimeType: 'image/png', dataBase64: pngBase64 },
      })
    );
    assert.equal(uploadRes.status, 201);
    const { url } = await uploadRes.json();
    assert.ok(url.startsWith('/uploads/'));

    const filename = url.slice('/uploads/'.length);
    const fileRes = await uploadFileGet(makeReq(url), {
      params: Promise.resolve({ filename }),
    });
    assert.equal(fileRes.status, 200);
  } finally {
    await ctx.cleanup();
  }
});

test('farm story, visitor comments, owner reply, and settings update', async () => {
  const ctx = await createTestStore();
  try {
    const settingsRes = await adminSettingsPatch(
      makeReq('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'x-seller-pin': '1234' },
        body: {
          heroSubtitle: '설 단체 주문 전화 문의 환영',
          ownerName: '권오석',
          contactPhone: '063-322-0000',
        },
      })
    );
    assert.equal(settingsRes.status, 200);

    const storyRes = await adminStoryPatch(
      makeReq('/api/admin/story', {
        method: 'PATCH',
        headers: { 'x-seller-pin': '1234' },
        body: {
          title: '반딧불 숲속농장은요...',
          body: '청정 무주에서 오늘도 정성을 다합니다.',
          images: ['/images/orchard-story.svg'],
        },
      })
    );
    assert.equal(storyRes.status, 200);

    const cmtRes = await commentsPost(
      makeReq('/api/comments', {
        method: 'POST',
        body: { author: '방문자', content: '감홍사과 주문했어요!' },
      })
    );
    assert.equal(cmtRes.status, 201);
    const { comment } = await cmtRes.json();
    assert.equal(comment.isOwner, false);

    const ownerCmtRes = await adminCommentsPost(
      makeReq('/api/admin/comments', {
        method: 'POST',
        headers: { 'x-seller-pin': '1234' },
        body: { content: '감사합니다! 맛있게 보내드릴게요.' },
      })
    );
    assert.equal(ownerCmtRes.status, 201);
    const { comment: ownerComment } = await ownerCmtRes.json();
    assert.equal(ownerComment.isOwner, true);
    assert.equal(ownerComment.author, '권오석');

    const delRes = await adminCommentDelete(
      makeReq(`/api/admin/comments/${comment.id}`, {
        method: 'DELETE',
        headers: { 'x-seller-pin': '1234' },
      }),
      { params: Promise.resolve({ id: comment.id }) }
    );
    assert.equal(delRes.status, 200);

    const sfData = await (await storefrontGet()).json();
    assert.equal(sfData.settings.heroSubtitle, '설 단체 주문 전화 문의 환영');
    assert.equal(sfData.settings.contactPhone, '063-322-0000');
    assert.equal(sfData.farmStory.body, '청정 무주에서 오늘도 정성을 다합니다.');
    assert.ok(!sfData.comments.some((c) => c.id === comment.id));
    assert.ok(sfData.comments.some((c) => c.id === ownerComment.id));
  } finally {
    await ctx.cleanup();
  }
});
