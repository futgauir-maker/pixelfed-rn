// تم ترحيل جميع دوال API إلى النظام المركزي
// يرجى استخدام api-central.ts بدلاً من هذا الملف

import type {
  Account,
  OpenServersResponse,
  PaginatedStatus,
  Relationship,
  RelationshipFromFollowAPIResponse,
  Status,
  UploadV2Params,
  UploadV2ResponseOrError,
} from './api-types'

// استيراد الدوال من النظام المركزي
import * as CentralAPI from './api-central'

// إعادة تصدير جميع الدوال من النظام المركزي للتوافق مع الكود الحالي
export const {
  searchQuery,
  searchHashtagQuery,
  fetchHomeFeed,
  fetchNetworkFeed,
  fetchNotifications,
  getAccountById,
  getAccountByUsername,
  getAccountFollowers,
  getAccountFollowing,
  followAccountById,
  unfollowAccountById,
  getAccountRelationship,
  getAccountStatusesById,
  getStatusById,
  likeStatus,
  unlikeStatus,
  reblogStatus,
  unreblogStatus,
  deleteStatus,
  postComment,
  getStatusRepliesById,
  getStatusLikes,
  getStatusReblogs,
  getOpenServers,
  getRegisterServers,
  uploadMedia,
  getConfig,
  getComposeSettings,
  getHashtagByName,
  getHashtagByNameFeed,
  getHashtagRelated,
  getTrendingHashtags,
  getTrendingPopularAccounts,
  getTrendingPopularPosts,
  getTrendingPopularPostsMonthly,
  getTrendingPopularPostsYearly,
  getConversations,
  getMutualFollowers,
  report,
  selfPost,
  selfGet,
  selfDelete,
  verifyCredentials
} = CentralAPI

// تحذير للمطورين
if (__DEV__) {
  console.warn(
    '⚠️  DEPRECATED: src/lib/api.ts is deprecated. ' +
    'All functions have been migrated to the centralized AWS system. ' +
    'Please use src/lib/api-central.ts directly for new code.'
  )
}