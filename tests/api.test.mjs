import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createRequestHandler } from '../server/app.mjs';
import { JsonStore } from '../server/storage.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

async function createTestServer() {
  const tempDataDir = path.join(rootDir, '.test-tmp', `run-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`);
  const store = new JsonStore(tempDataDir);
  await store.init();
  const handler = createRequestHandler({
    store,
    publicDir: path.join(rootDir, 'public'),
    distDir: null,
  });

  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    baseUrl,
    async cleanup() {
      await new Promise((resolve) => server.close(resolve));
      await fs.rm(tempDataDir, { recursive: true, force: true });
    },
  };
}

test('storefront serves apple varieties without exposing sellerPin', async () => {
  const ctx = await createTestServer();
  try {
    const res = await fetch(`${ctx.baseUrl}/api/storefront`);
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
  const ctx = await createTestServer();
  try {
    // 1. Reject unauthorized admin access
    const unauthRes = await fetch(`${ctx.baseUrl}/api/admin/snapshot`);
    assert.equal(unauthRes.status, 401);

    // 2. Verify PIN
    const authOk = await fetch(`${ctx.baseUrl}/api/admin/auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '1234' }),
    });
    assert.equal(authOk.status, 200);

    // 3. Create new apple product with stock=2
    const createRes = await fetch(`${ctx.baseUrl}/api/admin/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-seller-pin': '1234' },
      body: JSON.stringify({
        categoryId: 'apples',
        name: '테스트 피크닉 사과',
        subtitle: '아담한 한입 사과',
        attributes: { cultivar: '피크닉', origin: '경북 예천', sugarBrix: 14.2, acidity: '중간' },
        variants: [
          { label: '소포장 2kg', weightKg: 2, grade: '가정용', price: 18000, stock: 2 },
        ],
      }),
    });
    assert.equal(createRes.status, 201);
    const { product } = await createRes.json();
    const variantId = product.variants[0].id;

    // 4. Ordering 3 units fails due to insufficient stock
    const failOrderRes = await fetch(`${ctx.baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ productId: product.id, variantId, quantity: 3 }],
        customer: { name: '테스터', phone: '010-1111-2222', address: '서울시 중구' },
      }),
    });
    assert.equal(failOrderRes.status, 409);

    // 5. Ordering all 2 units succeeds and includes shipping fee (36,000 < 50,000)
    const okOrderRes = await fetch(`${ctx.baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ productId: product.id, variantId, quantity: 2 }],
        customer: { name: '테스터', phone: '010-1111-2222', address: '서울시 중구' },
        paymentMethod: 'card_mock',
      }),
    });
    assert.equal(okOrderRes.status, 201);
    const { order } = await okOrderRes.json();
    assert.equal(order.subtotal, 36000);
    assert.equal(order.shippingFee, 3500);
    assert.equal(order.totalAmount, 39500);
    assert.equal(order.status, 'confirmed');

    // 6. Product automatically turns soldout in storefront
    const sfRes = await fetch(`${ctx.baseUrl}/api/storefront`);
    const sfData = await sfRes.json();
    const updatedProduct = sfData.products.find((p) => p.id === product.id);
    assert.equal(updatedProduct.status, 'soldout');
    assert.equal(updatedProduct.variants[0].stock, 0);

    // 7. Order lookup with last 4 digits works
    const lookupRes = await fetch(
      `${ctx.baseUrl}/api/orders/lookup?orderNumber=${encodeURIComponent(order.orderNumber)}&phone=2222`
    );
    assert.equal(lookupRes.status, 200);
    const lookupData = await lookupRes.json();
    assert.equal(lookupData.order.id, order.id);

    // 8. Cancelling order restores stock and sets product back to active
    const cancelRes = await fetch(`${ctx.baseUrl}/api/admin/orders/${order.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-seller-pin': '1234' },
      body: JSON.stringify({ status: 'cancelled' }),
    });
    assert.equal(cancelRes.status, 200);

    const sfAfterCancel = await (await fetch(`${ctx.baseUrl}/api/storefront`)).json();
    const restoredProduct = sfAfterCancel.products.find((p) => p.id === product.id);
    assert.equal(restoredProduct.status, 'active');
    assert.equal(restoredProduct.variants[0].stock, 2);
  } finally {
    await ctx.cleanup();
  }
});

test('category expansion and upload validation', async () => {
  const ctx = await createTestServer();
  try {
    // Expand with a new category
    const catRes = await fetch(`${ctx.baseUrl}/api/admin/categories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-seller-pin': '1234' },
      body: JSON.stringify({
        slug: 'apple-juice',
        name: '사과즙',
        description: '100% 착즙 사과즙',
      }),
    });
    assert.equal(catRes.status, 201);

    const sfRes = await fetch(`${ctx.baseUrl}/api/storefront`);
    const sfData = await sfRes.json();
    assert.equal(sfData.categories.length, 2);

    // Upload valid 1x1 PNG
    const pngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const uploadRes = await fetch(`${ctx.baseUrl}/api/admin/uploads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-seller-pin': '1234' },
      body: JSON.stringify({ mimeType: 'image/png', dataBase64: pngBase64 }),
    });
    assert.equal(uploadRes.status, 201);
    const { url } = await uploadRes.json();
    assert.ok(url.startsWith('/uploads/'));

    const fileRes = await fetch(`${ctx.baseUrl}${url}`);
    assert.equal(fileRes.status, 200);
  } finally {
    await ctx.cleanup();
  }
});

test('farm story, visitor comments, owner reply, and settings update', async () => {
  const ctx = await createTestServer();
  try {
    // Update settings including heroSubtitle and ownerName
    const settingsRes = await fetch(`${ctx.baseUrl}/api/admin/settings`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-seller-pin': '1234' },
      body: JSON.stringify({
        heroSubtitle: '설 단체 주문 전화 문의 환영',
        ownerName: '권오석',
        contactPhone: '063-322-0000',
      }),
    });
    assert.equal(settingsRes.status, 200);

    // Update farm story
    const storyRes = await fetch(`${ctx.baseUrl}/api/admin/story`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-seller-pin': '1234' },
      body: JSON.stringify({
        title: '반딧불 숲속농장은요...',
        body: '청정 무주에서 오늘도 정성을 다합니다.',
        images: ['/images/orchard-story.svg'],
      }),
    });
    assert.equal(storyRes.status, 200);

    // Public visitor comment
    const cmtRes = await fetch(`${ctx.baseUrl}/api/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ author: '방문자', content: '감홍사과 주문했어요!' }),
    });
    assert.equal(cmtRes.status, 201);
    const { comment } = await cmtRes.json();
    assert.equal(comment.isOwner, false);

    // Owner reply
    const ownerCmtRes = await fetch(`${ctx.baseUrl}/api/admin/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-seller-pin': '1234' },
      body: JSON.stringify({ content: '감사합니다! 맛있게 보내드릴게요.' }),
    });
    assert.equal(ownerCmtRes.status, 201);
    const { comment: ownerComment } = await ownerCmtRes.json();
    assert.equal(ownerComment.isOwner, true);
    assert.equal(ownerComment.author, '권오석');

    // Delete visitor comment
    const delRes = await fetch(`${ctx.baseUrl}/api/admin/comments/${comment.id}`, {
      method: 'DELETE',
      headers: { 'x-seller-pin': '1234' },
    });
    assert.equal(delRes.status, 200);

    const sfData = await (await fetch(`${ctx.baseUrl}/api/storefront`)).json();
    assert.equal(sfData.settings.heroSubtitle, '설 단체 주문 전화 문의 환영');
    assert.equal(sfData.settings.contactPhone, '063-322-0000');
    assert.equal(sfData.farmStory.body, '청정 무주에서 오늘도 정성을 다합니다.');
    assert.ok(!sfData.comments.some((c) => c.id === comment.id));
    assert.ok(sfData.comments.some((c) => c.id === ownerComment.id));
  } finally {
    await ctx.cleanup();
  }
});
