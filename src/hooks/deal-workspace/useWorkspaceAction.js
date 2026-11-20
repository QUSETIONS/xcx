/**
 * 项目协作室的统一写操作。几乎所有接口都返回最新的协作室数据（或 { workspace }），
 * 统一走 runAction：置忙碌 → 调接口 → 用返回值刷新页面 → 关闭面板/提示 → 失败时提示。
 */
import { toastError } from '@/utils/feedback'

export function useWorkspaceAction({ dealId, workspace }) {
  function syncWorkspace(next) {
    if (!next) return
    workspace.value = next.workspace || next
  }

  /**
   * @param {(dealId: string) => Promise<any>} request 写接口
   * @param {{ busy?: import('vue').Ref<boolean>, failure: string, success?: string, onSuccess?: () => void }} options
   *   failure 是接口没给错误信息时的兜底提示；success 有值时成功后弹出该提示；onSuccess 在提示前执行（例如关闭面板）。
   */
  async function runAction(request, { busy, failure, success, onSuccess } = {}) {
    if (busy) busy.value = true
    try {
      syncWorkspace(await request(dealId.value))
      onSuccess?.()
      if (success) uni.showToast({ title: success, icon: 'success' })
    } catch (error) {
      toastError(error?.message || failure)
    } finally {
      if (busy) busy.value = false
    }
  }

  return { syncWorkspace, runAction }
}
