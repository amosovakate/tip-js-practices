const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5505/api';

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });

  if (!response.ok) {
    let message = `HTTP ${response.status}`;
    try {
      const data = await response.json();
      if (data?.errors) message = Object.values(data.errors).join('; ');
      else if (data?.error) message = data.error;
    } catch {}
    throw new Error(message);
  }

  if (response.status === 204) return null;
  return response.json();
}

export function fetchTasks(filters = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== '' && value != null) params.set(key, value);
  }
  const query = params.toString();
  return request(`/tasks${query ? `?${query}` : ''}`);
}

export function fetchCategories() {
  return request('/categories');
}

export function createTask(value) {
  return request('/tasks', {
    method: 'POST',
    body: JSON.stringify(value),
  });
}

export function editTask(id, value) {
  return request(`/tasks/${id}`, {
    method: 'PUT',
    body: JSON.stringify(value),
  });
}

export function toggleTaskRequest(id) {
  return request(`/tasks/${id}/toggle`, { method: 'PATCH' });
}

export function deleteTaskRequest(id) {
  return request(`/tasks/${id}`, { method: 'DELETE' });
}