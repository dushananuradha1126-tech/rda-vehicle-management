const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, options);
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok) {
    let errMsg = `Request failed (${res.status})`;
    if (contentType.includes('application/json')) {
      const data = await res.json();
      errMsg = data.error || errMsg;
    } else {
      const txt = await res.text().catch(() => '');
      if (txt) errMsg = `${errMsg}: ${txt.slice(0, 160)}`;
    }
    throw new Error(errMsg);
  }
  if (contentType.includes('application/json')) {
    return res.json();
  }
  return res;
}

export const api = {
  getColumns: () => request('/vehicles/columns'),
  getFilters: () => request('/vehicles/filters'),
  getStats: () => request('/vehicles/stats'),
  getBreakdown: (field) => request(`/vehicles/breakdown?field=${encodeURIComponent(field)}`),
  getVehicles: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        qs.set(k, String(v));
      }
    });
    return request(`/vehicles?${qs.toString()}`);
  },
  getVehicleById: (id) => request(`/vehicles/${id}`),
  createVehicle: (data) =>
    request('/vehicles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  updateVehicle: (id, data) =>
    request(`/vehicles/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  deleteVehicle: (id) =>
    request(`/vehicles/${id}`, {
      method: 'DELETE',
    }),
  clearDemoVehicles: () =>
    request('/vehicles/demo/clear', {
      method: 'DELETE',
    }),
  clearAllVehicles: () =>
    request('/vehicles/all/clear', {
      method: 'DELETE',
    }),
  addHistoryEvent: (vehicleId, event) =>
    request(`/vehicles/${vehicleId}/history`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(event),
    }),
  deleteHistoryEvent: (vehicleId, historyId) =>
    request(`/vehicles/${vehicleId}/history/${historyId}`, {
      method: 'DELETE',
    }),
  previewExcel: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return request('/excel/preview', {
      method: 'POST',
      body: formData,
    });
  },
  importExcel: ({ file, selectedSheets, customMappings, duplicateMode, clearDemo }) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('selectedSheets', JSON.stringify(selectedSheets));
    formData.append('customMappings', JSON.stringify(customMappings));
    formData.append('duplicateMode', duplicateMode);
    formData.append('clearDemo', String(clearDemo));
    return request('/excel/import', {
      method: 'POST',
      body: formData,
    });
  },
  getImportBatches: () => request('/excel/batches'),
  getExportUrl: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        qs.set(k, String(v));
      }
    });
    return `${API_BASE}/excel/export?${qs.toString()}`;
  },
  getTemplateUrl: () => `${API_BASE}/excel/template`,
};
