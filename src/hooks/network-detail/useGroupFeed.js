/**
 * 社群详情：动态流——发布、筛选排序、点赞、评论、采纳回答，以及单条动态的更多菜单（复制、举报、少看）。
 */
import { computed, ref } from 'vue'
import { bridge } from '@/api/bridge'
import { toastError } from '@/utils/feedback'
import { addPending, removePending } from '@/utils/network-detail'

export function useGroupFeed({ group, groupId }) {
  const postContent = ref('')
  const postType = ref('collab')
  const postFilter = ref('all')
  const feedSort = ref('latest')
  const posting = ref(false)
  const likingPostIds = ref(new Set())
  const activeCommentPostId = ref('')
  const comments = ref([])
  const commentsLoading = ref(false)
  const commentDraft = ref('')
  const commenting = ref(false)

  const visiblePosts = computed(() => {
    const list = (group.value?.posts || []).filter(
      (post) => postFilter.value === 'all' || (post.post_type || post.postType || 'general') === postFilter.value
    )
    return [...list].sort((a, b) =>
      feedSort.value === 'hot'
        ? Number(b.like_count || 0) - Number(a.like_count || 0)
        : new Date(b.created_at || 0) - new Date(a.created_at || 0)
    )
  })

  function toggleFeedSort() {
    feedSort.value = feedSort.value === 'latest' ? 'hot' : 'latest'
  }

  function postBusy(post) {
    return !!post?._id && likingPostIds.value.has(post._id)
  }

  async function createPost() {
    const content = postContent.value.trim()
    if (!content || posting.value) return
    posting.value = true
    try {
      const post = await bridge.network.createPost(groupId.value, content, postType.value)
      if (post) group.value.posts = [post, ...(group.value.posts || [])]
      group.value.activity_count = Number(group.value.activity_count || 0) + 1
      postContent.value = ''
      uni.showToast({ title: '动态已发布', icon: 'success' })
    } catch {
      toastError('发布失败，请稍后重试')
    } finally {
      posting.value = false
    }
  }

  async function likePost(post) {
    if (!post?._id || postBusy(post)) return
    addPending(likingPostIds, post._id)
    try {
      const result = await bridge.network.likePost(groupId.value, post._id)
      post.like_count = result?.count ?? post.like_count
      post.liked = !!result?.liked
    } catch {
      toastError('点赞失败，请稍后重试')
    } finally {
      removePending(likingPostIds, post._id)
    }
  }

  /** 同一时间只展开一条动态的评论；再点一次收起并清空草稿。 */
  async function toggleComments(post) {
    if (activeCommentPostId.value === post._id) {
      activeCommentPostId.value = ''
      comments.value = []
      commentDraft.value = ''
      return
    }
    activeCommentPostId.value = post._id
    commentsLoading.value = true
    try {
      const result = await bridge.network.comments(groupId.value, post._id)
      comments.value = result?.list || []
    } catch {
      toastError('评论加载失败，请稍后重试')
    } finally {
      commentsLoading.value = false
    }
  }

  async function submitComment(post) {
    const content = commentDraft.value.trim()
    if (!content || commenting.value) return
    commenting.value = true
    try {
      const comment = await bridge.network.createComment(groupId.value, post._id, content)
      if (comment) comments.value = [...comments.value, comment]
      post.comment_count = Number(post.comment_count || 0) + 1
      commentDraft.value = ''
      uni.showToast({ title: '已回复', icon: 'success' })
    } catch {
      toastError('评论失败，请稍后重试')
    } finally {
      commenting.value = false
    }
  }

  async function acceptAnswer(post, comment) {
    if (!post?._id || !comment?._id) return
    try {
      const updated = await bridge.network.acceptAnswer(groupId.value, post._id, comment._id)
      if (updated) Object.assign(post, updated)
      uni.showToast({ title: '已采纳这条回答', icon: 'success' })
    } catch (error) {
      toastError(error?.message || '采纳失败，请稍后重试')
    }
  }

  async function reportPost(post) {
    try {
      await bridge.governance.report({
        target_type: 'network_post',
        target_id: post._id,
        reason: 'other',
        detail: '用户从群内动态菜单发起举报'
      })
      uni.showToast({ title: '已提交举报', icon: 'none' })
    } catch {
      toastError('举报提交失败')
    }
  }

  /** 少看这个人：静音 30 天，并立即从当前列表移除其动态。 */
  async function muteAuthor(post) {
    try {
      await bridge.governance.mute({ target_type: 'user', target_id: post.author.id, duration_days: 30 })
      group.value.posts = (group.value.posts || []).filter((item) => item.author?.id !== post.author.id)
      uni.showToast({ title: '已减少这类内容', icon: 'none' })
    } catch {
      toastError('操作失败')
    }
  }

  function showPostMenu(post) {
    uni.showActionSheet({
      itemList: ['复制动态', '举报内容', '少看这个人的动态'],
      success: async ({ tapIndex }) => {
        if (tapIndex === 0) {
          uni.setClipboardData({
            data: post.content,
            success: () => uni.showToast({ title: '已复制', icon: 'none' })
          })
        }
        if (tapIndex === 1) await reportPost(post)
        if (tapIndex === 2 && post.author?.id) await muteAuthor(post)
      }
    })
  }

  return {
    postContent,
    postType,
    postFilter,
    feedSort,
    posting,
    visiblePosts,
    activeCommentPostId,
    comments,
    commentsLoading,
    commentDraft,
    commenting,
    toggleFeedSort,
    postBusy,
    createPost,
    likePost,
    toggleComments,
    submitComment,
    acceptAnswer,
    showPostMenu
  }
}
