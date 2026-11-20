export function createAdminBridge({ adapt, http, mock }) {
  return {
    access: adapt(() => mock.adminService.access(), () => http.get('/admin/access')),
    metrics: adapt((days) => mock.adminService.metrics(days), (days) => http.get('/admin/metrics', { days })),
    intakes: {
      stats: adapt(() => mock.adminService.intakes.stats(), () => http.get('/admin/intakes/stats')),
      list: adapt((params) => mock.adminService.intakes.list(params), (params) => http.get('/admin/intakes', params)),
      detail: adapt((id) => mock.adminService.intakes.detail(id), (id) => http.get(`/admin/intakes/${id}`)),
      review: adapt((id, status, note) => mock.adminService.intakes.review(id, status, note), (id, status, note) => http.put(`/admin/intakes/${id}/review`, { status, note }))
    },
    demands: {
      list: adapt((p) => mock.adminService.demands.list(p), (p) => http.get('/admin/demands', p)),
      updateStatus: adapt((id, status) => mock.adminService.demands.updateStatus(id, status), (id, status) => http.put(`/admin/demands/${id}/status`, { status })),
      updateFlags: adapt((id, flags) => mock.adminService.demands.updateFlags(id, flags), (id, flags) => http.put(`/admin/demands/${id}/flags`, flags)),
      delete: adapt((id) => mock.adminService.demands.delete(id), (id) => http.delete(`/admin/demands/${id}`))
    },
    leads: {
      list: adapt((p) => mock.adminService.leads.list(p), (p) => http.get('/admin/leads', p)),
      updateStatus: adapt((id, status) => mock.adminService.leads.updateStatus(id, status), (id, status) => http.put(`/admin/leads/${id}/status`, { status })),
      updateNote: adapt((id, admin_note) => mock.adminService.leads.updateNote(id, admin_note), (id, admin_note) => http.put(`/admin/leads/${id}/note`, { admin_note }))
    },
    orders: {
      list: adapt((p) => mock.adminService.orders.list(p), (p) => http.get('/admin/orders', p)),
      updateStatus: adapt((id, status) => mock.adminService.orders.updateStatus(id, status), (id, status) => http.put(`/admin/orders/${id}/status`, { status })),
      updateRemark: adapt((id, remark) => mock.adminService.orders.updateRemark(id, remark), (id, remark) => http.put(`/admin/orders/${id}/remark`, { remark }))
    },
    users: {
      list: adapt((p) => mock.adminService.users.list(p), (p) => http.get('/admin/users', p)),
      updateStatus: adapt((id, status) => mock.adminService.users.updateStatus(id, status), (id, status) => http.put(`/admin/users/${id}/status`, { status })),
      updateRole: adapt((id, role) => mock.adminService.users.updateRole(id, role), (id, role) => http.put(`/admin/users/${id}/role`, { role })),
      updateAdminRole: adapt((id, role) => ({ user_id: id, role }), (id, role) => http.put(`/admin/users/${id}/admin-role`, { role }))
    },
    providers: {
      list: adapt((p) => mock.adminService.providers.list(p), (p) => http.get('/admin/providers', p)),
      review: adapt((id, status, note) => mock.adminService.providers.review(id, status, note), (id, status, note) => http.put(`/admin/providers/${id}/verification`, { status, note }))
    },
    products: {
      list: adapt((p) => mock.adminService.products.list(p), (p) => http.get('/admin/products', p)),
      create: adapt((d) => mock.adminService.products.create(d), (d) => http.post('/admin/products', d)),
      update: adapt((id, d) => mock.adminService.products.update(id, d), (id, d) => http.put(`/admin/products/${id}`, d)),
      delete: adapt((id) => mock.adminService.products.delete(id), (id) => http.delete(`/admin/products/${id}`))
    },
    resources: {
      list: adapt((p) => mock.adminService.resources.list(p), (p) => http.get('/admin/resources', p)),
      create: adapt((d) => mock.adminService.resources.create(d), (d) => http.post('/admin/resources', d)),
      update: adapt((id, d) => mock.adminService.resources.update(id, d), (id, d) => http.put(`/admin/resources/${id}`, d)),
      delete: adapt((id) => mock.adminService.resources.delete(id), (id) => http.delete(`/admin/resources/${id}`))
    },
    categories: {
      list: adapt((p) => mock.adminService.categories.list(p), (p) => http.get('/admin/categories', p)),
      create: adapt((d) => mock.adminService.categories.create(d), (d) => http.post('/admin/categories', d)),
      update: adapt((id, d) => mock.adminService.categories.update(id, d), (id, d) => http.put(`/admin/categories/${id}`, d)),
      delete: adapt((id) => mock.adminService.categories.delete(id), (id) => http.delete(`/admin/categories/${id}`))
    },
    banners: {
      list: adapt(() => mock.adminService.banners.list(), () => http.get('/admin/banners')),
      create: adapt((d) => mock.adminService.banners.create(d), (d) => http.post('/admin/banners', d)),
      update: adapt((id, d) => mock.adminService.banners.update(id, d), (id, d) => http.put(`/admin/banners/${id}`, d)),
      delete: adapt((id) => mock.adminService.banners.delete(id), (id) => http.delete(`/admin/banners/${id}`))
    },
    campaigns: {
      list: adapt(() => mock.adminService.campaigns.list(), () => http.get('/admin/campaigns')),
      create: adapt((d) => mock.adminService.campaigns.create(d), (d) => http.post('/admin/campaigns', d)),
      update: adapt((id, d) => mock.adminService.campaigns.update(id, d), (id, d) => http.put(`/admin/campaigns/${id}`, d)),
      delete: adapt((id) => mock.adminService.campaigns.delete(id), (id) => http.delete(`/admin/campaigns/${id}`))
    },
    news: {
      list: adapt(() => mock.adminService.news.list(), () => http.get('/admin/news')),
      create: adapt((d) => mock.adminService.news.create(d), (d) => http.post('/admin/news', d)),
      update: adapt((id, d) => mock.adminService.news.update(id, d), (id, d) => http.put(`/admin/news/${id}`, d)),
      delete: adapt((id) => mock.adminService.news.delete(id), (id) => http.delete(`/admin/news/${id}`))
    },
    system: {
      get: adapt(() => mock.adminService.system.get(), () => http.get('/admin/system-config')),
      update: adapt((d) => mock.adminService.system.update(d), (d) => http.put('/admin/system-config', d))
    },
    reports: {
      list: adapt((p) => mock.adminService.reports.list(p), (p) => http.get('/admin/reports', p)),
      update: adapt((id, data) => mock.adminService.reports.update(id, data), (id, data) => http.put(`/admin/reports/${id}`, data))
    },
    appeals: {
      list: adapt((p) => mock.adminService.appeals.list(p), (p) => http.get('/admin/appeals', p)),
      update: adapt((id, data) => mock.adminService.appeals.update(id, data), (id, data) => http.put(`/admin/appeals/${id}`, data))
    },
    auditLogs: {
      list: adapt((p) => mock.adminService.auditLogs.list(p), (p) => http.get('/admin/audit-logs', p))
    },
    production: {
      readiness: adapt(() => mock.adminService.production.readiness(), () => http.get('/admin/production-readiness'))
    }
  }
}
