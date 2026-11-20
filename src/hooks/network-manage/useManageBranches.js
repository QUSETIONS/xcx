/**
 * 社群运营台：分会的新建、编辑和删除（有成员的分会由服务端拒绝删除）。
 */
import { reactive, ref } from 'vue'
import { bridge } from '@/api/bridge'
import { toastError } from '@/utils/feedback'

const emptyBranch = () => ({ name: '', city: '', intro: '' })

export function useManageBranches({ groupId, branches }) {
  const branchSaving = ref(false)
  const editingBranchId = ref('')
  const branchForm = reactive(emptyBranch())

  function resetBranch() {
    editingBranchId.value = ''
    Object.assign(branchForm, emptyBranch())
  }

  function editBranch(branch) {
    editingBranchId.value = branch.id
    Object.assign(branchForm, { name: branch.name || '', city: branch.city || '', intro: branch.intro || '' })
  }

  async function saveBranch() {
    if (branchSaving.value || !branchForm.name.trim()) return
    branchSaving.value = true
    try {
      const editing = !!editingBranchId.value
      const branchId = editingBranchId.value
      const result = editing
        ? await bridge.network.updateBranch(groupId.value, branchId, { ...branchForm })
        : await bridge.network.createBranch(groupId.value, { ...branchForm })
      if (editing) branches.value = branches.value.map((item) => (item.id === branchId ? result : item))
      else branches.value.push(result)
      resetBranch()
      uni.showToast({ title: editing ? '分会已保存' : '分会已创建', icon: 'success' })
    } catch {
      toastError('分会保存失败')
    } finally {
      branchSaving.value = false
    }
  }

  function removeBranch(branch) {
    uni.showModal({
      title: '删除分会？',
      content: '有成员的分会不能删除，删除后不会影响社群本身。',
      confirmText: '确认删除',
      confirmColor: '#9E3B3B',
      success: async ({ confirm }) => {
        if (!confirm) return
        try {
          await bridge.network.deleteBranch(groupId.value, branch.id)
          branches.value = branches.value.filter((item) => item.id !== branch.id)
          uni.showToast({ title: '分会已删除', icon: 'none' })
        } catch {
          toastError('分会删除失败')
        }
      }
    })
  }

  return { branchSaving, editingBranchId, branchForm, resetBranch, editBranch, saveBranch, removeBranch }
}
