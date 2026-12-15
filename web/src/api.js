async function request(url, opts = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  health: () => request('/api/health'),

  // Tasks
  getTasks: () => request('/api/tasks'),
  createTask: (body) => request('/api/tasks/create', { method: 'POST', body: JSON.stringify(body) }),
  updateTask: (body) => request('/api/tasks/update', { method: 'PATCH', body: JSON.stringify(body) }),

  // Daily & Files
  getDaily: (date) => request(`/api/daily?date=${encodeURIComponent(date)}`),
  ensureDaily: (date) => request('/api/daily/ensure', { method: 'POST', body: JSON.stringify({ date }) }),
  captureDaily: (date, text) => request('/api/daily/capture', { method: 'POST', body: JSON.stringify({ date, text }) }),
  getFile: (path) => request(`/api/file?path=${encodeURIComponent(path)}`),
  saveFile: (path, content) => request('/api/file', { method: 'PUT', body: JSON.stringify({ path, content }) }),

  // Option B: Timeline
  getMonthOverview: (year, month) => request(`/api/timeline/month?year=${year}&month=${month}`),
  getDayDetail: (date) => request(`/api/timeline/day?date=${encodeURIComponent(date)}`),
  getWeekDetail: (weekStart) => request(`/api/timeline/week?weekStart=${encodeURIComponent(weekStart)}`),
  searchTimeScoped: (body) => request('/api/timeline/search', { method: 'POST', body: JSON.stringify(body) }),

  // Projects, Docs, Reports
  getCatalog: () => request('/api/workspace/catalog'),
  createProject: (body) => request('/api/projects/create', { method: 'POST', body: JSON.stringify(body) }),
  uploadDoc: (name, base64) => request('/api/docs/upload', { method: 'POST', body: JSON.stringify({ name, base64 }) }),

  // SAG-Wiki
  sagSearch: (query, mode = 'fast', limit = 10) =>
    request('/api/sag/search', { method: 'POST', body: JSON.stringify({ query, mode, limit }) }),

  // Git Guard
  getGitHistory: (limit = 20) => request(`/api/git/history?limit=${limit}`),
  getGitDiff: (hash) => request(`/api/git/diff?hash=${encodeURIComponent(hash)}`),
  snapshot: (reason) => request('/api/git/snapshot', { method: 'POST', body: JSON.stringify({ reason }) }),
  rollback: (hash) => request('/api/git/rollback', { method: 'POST', body: JSON.stringify({ hash }) }),

  // LLM & AI Workflows
  getLlmSettings: () => request('/api/settings/llm'),
  saveLlmSettings: (body) => request('/api/settings/llm', { method: 'PUT', body: JSON.stringify(body) }),
  testLlmSettings: (body) => request('/api/settings/llm/test', { method: 'POST', body: JSON.stringify(body) }),
  aiOrganize: (date) => request('/api/ai/organize', { method: 'POST', body: JSON.stringify({ date }) }),
  aiReview: (date) => request('/api/ai/review', { method: 'POST', body: JSON.stringify({ date }) }),
  aiWeeklyReport: (weekStart) => request('/api/ai/weekly-report', { method: 'POST', body: JSON.stringify({ weekStart }) }),
  aiChat: (messages, context) => request('/api/ai/chat', { method: 'POST', body: JSON.stringify({ messages, context }) }),
};
