/**
 * 协作室文件与保密设置：共享文件、打开文件（带登录凭证下载）、单个文件的访问权限、
 * 项目可见范围/保密级别/默认文件权限。
 */
import { ref } from 'vue'
import { bridge } from '@/api/bridge'
import { toastError } from '@/utils/feedback'
import { attachmentHeader, attachmentUrl } from '@/utils/deal-workspace'
import { chooseAttachment, uploadAttachment } from './attachments'

export function useWorkspaceFiles({ workspace, runAction }) {
  const fileBusy = ref(false)
  const showSettingsSheet = ref(false)
  const settingsSaving = ref(false)
  const settingsForm = ref({ visibility: 'invited', confidentiality: 'standard', default_file_permission: 'download' })
  const showFilePermissionSheet = ref(false)
  const filePermissionSaving = ref(false)
  const selectedFile = ref(null)
  const filePermissionForm = ref({ access_scope: 'workspace', allow_download: true, grant_user_ids: [] })

  // ---- 共享文件 ----
  function chooseFile() {
    if (fileBusy.value) return
    chooseAttachment((files) => uploadSelected(files))
  }

  async function uploadSelected(files) {
    const file = files?.[0]
    if (!file?.path && !file?.tempFilePath) return
    fileBusy.value = true
    try {
      const attachment = await uploadAttachment(files, '项目文件')
      await runAction((dealId) => bridge.deal.addFile(dealId, { attachment_id: attachment.id, attachment }), {
        failure: '文件上传失败',
        success: '文件已共享'
      })
    } catch (error) {
      toastError(error?.message || '文件上传失败')
    } finally {
      fileBusy.value = false
    }
  }

  /** H5 用 fetch 带凭证取回再预览/新窗口打开；小程序用 downloadFile 后预览图片或打开文档。 */
  function openFile(file) {
    const attachment = file?.attachment || {}
    if (!attachment.id && !attachment.url) return
    const url = attachmentUrl(attachment)
    if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
      window.fetch(url, { headers: attachmentHeader() })
        .then((response) => { if (!response.ok) throw new Error('附件读取失败'); return response.blob() })
        .then((blob) => {
          const localUrl = URL.createObjectURL(blob)
          if (attachment.kind === 'image') uni.previewImage({ urls: [localUrl], current: localUrl })
          else window.open(localUrl, '_blank')
        })
        .catch(() => toastError('文件暂时无法打开'))
      return
    }
    uni.downloadFile({
      url,
      header: attachmentHeader(),
      success: (result) => {
        if (attachment.kind === 'image') uni.previewImage({ urls: [result.tempFilePath], current: result.tempFilePath })
        else uni.openDocument({ filePath: result.tempFilePath, showMenu: true })
      },
      fail: () => toastError('文件暂时无法打开')
    })
  }

  // ---- 单个文件的访问权限 ----
  function openFilePermissionSheet(file) {
    selectedFile.value = file
    filePermissionForm.value = {
      access_scope: file.access_scope || 'workspace',
      allow_download: Boolean(file.permissions?.can_download),
      grant_user_ids: Array.isArray(file.granted_user_ids) ? [...file.granted_user_ids] : []
    }
    showFilePermissionSheet.value = true
  }

  function toggleFileGrant(member) {
    const userId = member.user_id || member.id
    if (!userId) return
    const selected = new Set(filePermissionForm.value.grant_user_ids)
    if (selected.has(userId)) selected.delete(userId)
    else selected.add(userId)
    filePermissionForm.value.grant_user_ids = [...selected]
  }

  async function saveFilePermissions() {
    const file = selectedFile.value
    if (!file || filePermissionSaving.value) return
    if (filePermissionForm.value.access_scope === 'restricted' && !filePermissionForm.value.grant_user_ids.length) {
      return uni.showToast({ title: '请至少授权一位成员', icon: 'none' })
    }
    await runAction((dealId) => bridge.deal.updateFilePermissions(dealId, file._id, filePermissionForm.value), {
      busy: filePermissionSaving,
      failure: '文件权限保存失败',
      success: '文件权限已更新',
      onSuccess: () => { showFilePermissionSheet.value = false }
    })
  }

  // ---- 项目保密设置 ----
  function openSettingsSheet() {
    const settings = workspace.value?.collaboration_settings || {}
    settingsForm.value = {
      visibility: settings.visibility || 'invited',
      confidentiality: settings.confidentiality || 'standard',
      default_file_permission: settings.default_file_permission || 'download'
    }
    showSettingsSheet.value = true
  }

  async function saveSettings() {
    if (settingsSaving.value) return
    await runAction((dealId) => bridge.deal.updateSettings(dealId, settingsForm.value), {
      busy: settingsSaving,
      failure: '项目设置保存失败',
      success: '项目设置已保存',
      onSuccess: () => { showSettingsSheet.value = false }
    })
  }

  return {
    fileBusy,
    chooseFile,
    openFile,
    showFilePermissionSheet,
    filePermissionSaving,
    selectedFile,
    filePermissionForm,
    openFilePermissionSheet,
    toggleFileGrant,
    saveFilePermissions,
    showSettingsSheet,
    settingsSaving,
    settingsForm,
    openSettingsSheet,
    saveSettings
  }
}
