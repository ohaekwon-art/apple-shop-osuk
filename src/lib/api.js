async function requestJson(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || '요청 처리 중 오류가 발생했습니다.');
    err.status = res.status;
    err.code = data.code;
    throw err;
  }
  return data;
}

export function fetchStorefront() {
  return requestJson('/api/storefront');
}

export function createOrder(payload) {
  return requestJson('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function lookupOrder(orderNumber, phone) {
  const params = new URLSearchParams({ orderNumber, phone });
  return requestJson(`/api/orders/lookup?${params.toString()}`);
}

export function verifySellerPin(pin) {
  return requestJson('/api/admin/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin }),
  });
}

function adminHeaders(pin, extra = {}) {
  return {
    'Content-Type': 'application/json',
    'x-seller-pin': pin,
    ...extra,
  };
}

export function fetchAdminSnapshot(pin) {
  return requestJson('/api/admin/snapshot', {
    headers: { 'x-seller-pin': pin },
  });
}

export function createProduct(pin, payload) {
  return requestJson('/api/admin/products', {
    method: 'POST',
    headers: adminHeaders(pin),
    body: JSON.stringify(payload),
  });
}

export function updateProduct(pin, id, patch) {
  return requestJson(`/api/admin/products/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: adminHeaders(pin),
    body: JSON.stringify(patch),
  });
}

export function deleteProduct(pin, id) {
  return requestJson(`/api/admin/products/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { 'x-seller-pin': pin },
  });
}

export function createCategory(pin, payload) {
  return requestJson('/api/admin/categories', {
    method: 'POST',
    headers: adminHeaders(pin),
    body: JSON.stringify(payload),
  });
}

export function updateCategory(pin, id, patch) {
  return requestJson(`/api/admin/categories/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: adminHeaders(pin),
    body: JSON.stringify(patch),
  });
}

export function updateOrderStatus(pin, id, status) {
  return requestJson(`/api/admin/orders/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: adminHeaders(pin),
    body: JSON.stringify({ status }),
  });
}

export function updateSettings(pin, patch) {
  return requestJson('/api/admin/settings', {
    method: 'PATCH',
    headers: adminHeaders(pin),
    body: JSON.stringify(patch),
  });
}

export function uploadImage(pin, { mimeType, dataBase64 }) {
  return requestJson('/api/admin/uploads', {
    method: 'POST',
    headers: adminHeaders(pin),
    body: JSON.stringify({ mimeType, dataBase64 }),
  });
}

export function createComment(payload) {
  return requestJson('/api/comments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function updateFarmStory(pin, patch) {
  return requestJson('/api/admin/story', {
    method: 'PATCH',
    headers: adminHeaders(pin),
    body: JSON.stringify(patch),
  });
}

export function createOwnerComment(pin, payload) {
  return requestJson('/api/admin/comments', {
    method: 'POST',
    headers: adminHeaders(pin),
    body: JSON.stringify(payload),
  });
}

export function deleteComment(pin, id) {
  return requestJson(`/api/admin/comments/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { 'x-seller-pin': pin },
  });
}
