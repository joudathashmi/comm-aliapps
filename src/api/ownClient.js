const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const TOKEN_KEY = 'v16_access_token';

export function getApiUrl() {
  return API_URL.replace(/\/$/, '');
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
  }
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${getApiUrl()}${path}`, {
    ...options,
    headers,
  });

  let data = null;
  const text = await res.text();
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) {
    const err = new Error(data?.message || data?.error || res.statusText || 'Request failed');
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

function createEntityApi(entityName) {
  return {
    async list(order, limit) {
      const params = new URLSearchParams();
      if (order) params.set('order', order);
      if (limit != null) params.set('limit', String(limit));
      const qs = params.toString();
      return api(`/api/entities/${entityName}${qs ? `?${qs}` : ''}`);
    },
    async filter(filter = {}, order, limit) {
      return api(`/api/entities/${entityName}/filter`, {
        method: 'POST',
        body: JSON.stringify({ filter, order, limit }),
      });
    },
    async get(id) {
      return api(`/api/entities/${entityName}/${id}`);
    },
    async create(data) {
      return api(`/api/entities/${entityName}`, {
        method: 'POST',
        body: JSON.stringify(data || {}),
      });
    },
    async update(id, data) {
      return api(`/api/entities/${entityName}/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data || {}),
      });
    },
    async delete(id) {
      return api(`/api/entities/${entityName}/${id}`, { method: 'DELETE' });
    },
    async deleteMany(filter) {
      return api(`/api/entities/${entityName}/delete-many`, {
        method: 'POST',
        body: JSON.stringify({ filter }),
      });
    },
    async bulkUpdate(updates) {
      return api(`/api/entities/${entityName}/bulk-update`, {
        method: 'POST',
        body: JSON.stringify({ updates }),
      });
    },
    subscribe(_handler) {
      // Realtime not implemented yet — return no-op unsubscribe
      return () => {};
    },
  };
}

const entityProxy = new Proxy(
  {},
  {
    get(_target, prop) {
      if (typeof prop !== 'string') return undefined;
      return createEntityApi(prop);
    },
  },
);

export const ownClient = {
  entities: entityProxy,
  auth: {
    async me() {
      return api('/api/auth/me');
    },
    async updateMe(data) {
      return api('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify(data || {}),
      });
    },
    async login(email, password) {
      const result = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setToken(result.accessToken || result.token);
      return result;
    },
    async register(data) {
      const result = await api('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(data || {}),
      });
      setToken(result.accessToken || result.token);
      return result;
    },
    logout(redirectUrl) {
      clearToken();
      api('/api/auth/logout', { method: 'POST' }).catch(() => {});
      if (redirectUrl !== false) {
        const target = typeof redirectUrl === 'string' ? redirectUrl : '/login';
        window.location.href = target.startsWith('http') ? '/login' : '/login';
      }
    },
    redirectToLogin() {
      window.location.href = '/login';
    },
    isAuthenticated() {
      return Boolean(getToken());
    },
  },
  functions: {
    async invoke(name, payload = {}) {
      // Mirror Base44 SDK: function JSON body is exposed as `.data`
      const result = await api(`/api/functions/${name}`, {
        method: 'POST',
        body: JSON.stringify(payload || {}),
      });
      return { data: result };
    },
  },
  integrations: {
    Core: {
      async UploadFile({ file }) {
        const form = new FormData();
        form.append('file', file);
        return api('/api/uploads', { method: 'POST', body: form });
      },
      async UploadPrivateFile({ file }) {
        const form = new FormData();
        form.append('file', file);
        return api('/api/uploads', { method: 'POST', body: form });
      },
      async SendEmail(payload) {
        return api('/api/integrations/core/send-email', {
          method: 'POST',
          body: JSON.stringify(payload || {}),
        });
      },
      async SendSMS(payload) {
        return api('/api/integrations/core/send-sms', {
          method: 'POST',
          body: JSON.stringify(payload || {}),
        });
      },
      async InvokeLLM() {
        return { stub: true, message: 'LLM not configured on own backend' };
      },
      async GenerateImage() {
        return { stub: true, message: 'Image generation not configured' };
      },
      async ExtractDataFromUploadedFile() {
        return { stub: true, data: {} };
      },
    },
  },
  appLogs: {
    async logUserInApp(_pageName) {
      return { ok: true };
    },
  },
};

export default ownClient;
