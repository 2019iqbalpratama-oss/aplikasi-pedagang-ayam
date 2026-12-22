// ============================================================================
// API Client — Sistem Dagang Ayam
// - Jika VITE_API_URL diisi: pakai URL tersebut
// - Jika kosong di production (Vercel): otomatis pakai relative path "/api"
//   (satu domain dengan Vercel, bebas CORS)
// - Jika kosong di development lokal: fallback ke "http://localhost:3001/api"
// ============================================================================

const rawApiUrl = import.meta.env.VITE_API_URL?.trim();

export const API_BASE_URL = (
  rawApiUrl || (import.meta.env.PROD ? '/api' : 'http://localhost:3001/api')
).replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, status, isNetworkError = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.isNetworkError = isNetworkError;
  }
}

async function request(path, options = {}) {
  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
  } catch {
    throw new ApiError(
      'Tidak dapat terhubung ke server API.',
      0,
      true
    );
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const message =
      (data && data.message) || `Permintaan gagal dengan status ${response.status}.`;
    throw new ApiError(message, response.status, false);
  }

  return data;
}

export const api = {
  checkHealth() {
    return request('/health');
  },

  fetchPublicUsers() {
    return request('/users/public');
  },

  login(id_user, pin) {
    return request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ id_user, pin }),
    });
  },

  fetchItems() {
    return request('/items');
  },

  updateItemPrices(prices, updatedBy = 'ADM-001') {
    return request('/admin/items/prices', {
      method: 'PUT',
      body: JSON.stringify({ prices, updated_by: updatedBy }),
    });
  },

  fetchTodayTransactions(idUser) {
    const query = idUser ? `?id_user=${encodeURIComponent(idUser)}` : '';
    return request(`/transactions/today${query}`);
  },

  createTransaction(payload) {
    return request('/transactions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  settleTransaction(idTransaksi) {
    return request(`/transactions/${encodeURIComponent(idTransaksi)}/settle`, {
      method: 'PATCH',
    });
  },

  voidTransaction(idTransaksi, reason, voidedBy = 'ADM-001') {
    return request(`/admin/transactions/${encodeURIComponent(idTransaksi)}/void`, {
      method: 'PATCH',
      body: JSON.stringify({ reason, voided_by: voidedBy }),
    });
  },

  fetchMonthlyReport({ month, category = 'semua', userId = '' } = {}) {
    const params = new URLSearchParams();
    if (month) params.set('month', month);
    if (category) params.set('category', category);
    if (userId && userId !== 'ALL') params.set('userId', userId);
    const qs = params.toString();
    return request(`/admin/reports/monthly${qs ? `?${qs}` : ''}`);
  },

  fetchAdminUsers() {
    return request('/admin/users');
  },

  createMerchant({ nama, pin, role = 'pedagang', custom_price_per_kg = null, custom_price_per_pcs = null }) {
    return request('/admin/users', {
      method: 'POST',
      body: JSON.stringify({
        nama,
        pin,
        role,
        custom_price_per_kg,
        custom_price_per_pcs,
      }),
    });
  },

  updateUser(idUser, payload) {
    return request(`/admin/users/${encodeURIComponent(idUser)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  toggleUserStatus(idUser) {
    return request(`/admin/users/${encodeURIComponent(idUser)}/status`, {
      method: 'PATCH',
    });
  },
};

export default api;
