// Native mini-program share card: no Official Account credentials or H5 SDK.
export const MEDIA_INVITATION_WEB_URL = 'https://www.mediamatch.cn/media-invite/?v=20261023'
export const MEDIA_INVITATION_PATH = '/pages/invitation/index'
export const MEDIA_INVITATION_IMAGE = '/pages/invitation/static/dongshi-share.png'
export function mediaInvitationShare() {
  return { title: '东石传媒｜诚邀传媒同行与品牌伙伴', path: MEDIA_INVITATION_PATH, imageUrl: MEDIA_INVITATION_IMAGE }
}
