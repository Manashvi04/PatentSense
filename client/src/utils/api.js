const API_URL = ''; // Handled via Vite proxy in development

const getHeaders = () => {
  const token = localStorage.getItem('token');
  const headers = {
    'Content-Type': 'application/json'
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

const handleResponse = async (response) => {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('json')) {
    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('API endpoint not found. Restart the PatentSense server and try again.');
      }
      throw new Error(`Request failed with status ${response.status}. The server returned an unexpected response.`);
    }
    throw new Error('The server returned an unexpected response. Please try again.');
  }
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data;
};

// ─── Auth API ────────────────────────────────────────────────────────────────
export const authAPI = {
  login: async (email, password) => {
    const res = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await handleResponse(res);
    if (data.token) {
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
    }
    return data;
  },

  completeTwoFactor: async (challengeToken, code) => {
    const res = await fetch(`${API_URL}/api/auth/two-factor/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengeToken, code })
    });
    const data = await handleResponse(res);
    if (data.token) {
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
    }
    return data;
  },

  requestPasswordReset: async (email) => {
    const res = await fetch(`${API_URL}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    return handleResponse(res);
  },

  resetPassword: async (token, newPassword) => {
    const res = await fetch(`${API_URL}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, newPassword })
    });
    return handleResponse(res);
  },

  getTwoFactorStatus: async () => {
    const res = await fetch(`${API_URL}/api/auth/two-factor/status`, { headers: getHeaders() });
    return handleResponse(res);
  },

  setupTwoFactor: async (currentPassword) => {
    const res = await fetch(`${API_URL}/api/auth/two-factor/setup`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ currentPassword })
    });
    return handleResponse(res);
  },

  enableTwoFactor: async (currentPassword, code) => {
    const res = await fetch(`${API_URL}/api/auth/two-factor/enable`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ currentPassword, code })
    });
    return handleResponse(res);
  },

  disableTwoFactor: async (currentPassword, code) => {
    const res = await fetch(`${API_URL}/api/auth/two-factor/disable`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ currentPassword, code })
    });
    return handleResponse(res);
  },

  deleteAccount: async (currentPassword) => {
    const res = await fetch(`${API_URL}/api/auth/account`, {
      method: 'DELETE',
      headers: getHeaders(),
      body: JSON.stringify({ currentPassword })
    });
    return handleResponse(res);
  },

  register: async (email, password, fullName) => {
    const res = await fetch(`${API_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, fullName })
    });
    const data = await handleResponse(res);
    if (data.token) {
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
    }
    return data;
  },

  getMe: async () => {
    const res = await fetch(`${API_URL}/api/auth/me`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  updateProfile: async (fullName, organization, researchInterests) => {
    const res = await fetch(`${API_URL}/api/auth/profile`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ fullName, organization, researchInterests })
    });
    const data = await handleResponse(res);
    if (data.user) {
      localStorage.setItem('user', JSON.stringify(data.user));
    }
    return data;
  },

  updatePreferences: async (theme, notifications, language) => {
    const res = await fetch(`${API_URL}/api/auth/preferences`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ theme, notifications, language })
    });
    return handleResponse(res);
  },

  changePassword: async (currentPassword, newPassword) => {
    const res = await fetch(`${API_URL}/api/auth/change-password`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ currentPassword, newPassword })
    });
    return handleResponse(res);
  },

  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },

  getUser: () => {
    const user = localStorage.getItem('user');
    return user ? JSON.parse(user) : null;
  },

  isAuthenticated: () => {
    return !!localStorage.getItem('token');
  }
};

// ─── Analysis API ─────────────────────────────────────────────────────────────
export const analysisAPI = {
  submit: async (title, abstract, description, technologyDomain, keywords, claims = '', referencePatentId) => {
    const res = await fetch(`${API_URL}/api/analysis/submit`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ title, abstract, claims, description, technologyDomain, keywords, referencePatentId })
    });
    return handleResponse(res);
  },

  submitUpload: async (file, technologyDomain, keywords = [], referencePatentId) => {
    const headers = {};
    const token = localStorage.getItem('token');
    if (token) headers.Authorization = `Bearer ${token}`;
    const formData = new FormData();
    formData.append('document', file);
    if (technologyDomain) formData.append('technologyDomain', technologyDomain);
    formData.append('keywords', JSON.stringify(keywords));
    if (referencePatentId) formData.append('referencePatentId', String(referencePatentId));
    const res = await fetch(`${API_URL}/api/analysis/upload`, {
      method: 'POST',
      headers,
      body: formData
    });
    return handleResponse(res);
  },

  getHistory: async () => {
    const res = await fetch(`${API_URL}/api/analysis/history`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  getRecord: async (id) => {
    const res = await fetch(`${API_URL}/api/analysis/history/${id}`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  deleteRecord: async (id) => {
    const res = await fetch(`${API_URL}/api/analysis/history/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  toggleFavorite: async (id, isFavorite) => {
    const res = await fetch(`${API_URL}/api/analysis/history/${id}/favorite`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ isFavorite })
    });
    return handleResponse(res);
  },

  getStats: async () => {
    const res = await fetch(`${API_URL}/api/analysis/stats`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  getPatents: async (search = '', category = '') => {
    let url = `${API_URL}/api/analysis/patents`;
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (category) params.append('category', category);
    
    const queryString = params.toString();
    if (queryString) {
      url += `?${queryString}`;
    }

    const res = await fetch(url, {
      headers: getHeaders()
    });
    return handleResponse(res);
  }
};

// ─── Saved Patents API ────────────────────────────────────────────────────────
export const savedPatentsAPI = {
  getAll: async () => {
    const res = await fetch(`${API_URL}/api/saved-patents`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  save: async (patentId) => {
    const res = await fetch(`${API_URL}/api/saved-patents/${patentId}`, {
      method: 'POST',
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  remove: async (patentId) => {
    const res = await fetch(`${API_URL}/api/saved-patents/${patentId}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  checkSaved: async (patentId) => {
    const res = await fetch(`${API_URL}/api/saved-patents/check/${patentId}`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  }
};

// ─── Admin API ────────────────────────────────────────────────────────────────
export const adminAPI = {
  getStats: async () => {
    const res = await fetch(`${API_URL}/api/admin/stats`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  getUsers: async () => {
    const res = await fetch(`${API_URL}/api/admin/users`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  updateUserRole: async (userId, role) => {
    const res = await fetch(`${API_URL}/api/admin/users/${userId}/role`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ role })
    });
    return handleResponse(res);
  },

  deleteUser: async (userId) => {
    const res = await fetch(`${API_URL}/api/admin/users/${userId}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  getLogs: async () => {
    const res = await fetch(`${API_URL}/api/admin/logs`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  getFeedback: async () => {
    const res = await fetch(`${API_URL}/api/admin/feedback`, {
      headers: getHeaders()
    });
    return handleResponse(res);
  },

  submitFeedback: async (message) => {
    const res = await fetch(`${API_URL}/api/admin/feedback`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ message })
    });
    return handleResponse(res);
  }
};
