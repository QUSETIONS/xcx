import http from '@/utils/request'
// Real API only: gifts, approvals and service requests are never simulated locally.
export const circleApi={
 partners:()=>http.get('/circle/partners'),policy:()=>http.get('/circle/policy'),mine:()=>http.get('/circle/mine'),
 save:(data)=>http.post('/circle/application',data),redeem:(code)=>http.post('/circle/invite/redeem',{code}),
 request:(id,data)=>http.post(`/circle/services/${encodeURIComponent(id)}/request`,data),
 applications:(status='')=>http.get('/admin/circle/applications',status?{status}:{}),
 review:(id,data)=>http.put(`/admin/circle/applications/${encodeURIComponent(id)}/review`,data),
 grant:(id,data)=>http.put(`/admin/circle/members/${encodeURIComponent(id)}`,data),
 createInvite:(data)=>http.post('/admin/circle/invites',data),invites:()=>http.get('/admin/circle/invites'),
 revoke:(id)=>http.put(`/admin/circle/invites/${encodeURIComponent(id)}/revoke`,{}),
 requests:()=>http.get('/admin/circle/requests')
}
