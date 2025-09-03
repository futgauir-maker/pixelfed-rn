/**
 * Central API Layer - Replacement for direct Pixelfed server connections
 * طبقة API مركزية - بديل للاتصال المباشر بخوادم Pixelfed
 */

import centralApiService, { CentralApiResponse } from 'src/services/aws-central-api'
import { CENTRAL_API_ENDPOINTS } from 'src/config/aws-config'
import { Storage } from 'src/state/cache'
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

/**
 * تحويل استجابة الخدمة المركزية إلى تنسيق متوافق مع الكود الحالي
 */
function handleCentralResponse<T>(response: CentralApiResponse<T>): T {
  if (!response.success) {
    throw new Error(response.error?.message || 'API request failed')
  }
  return response.data as T
}

/**
 * تحويل استجابة مقسمة إلى صفحات
 */
function handlePaginatedResponse<T>(response: CentralApiResponse<T>): PaginatedStatus {
  if (!response.success) {
    throw new Error(response.error?.message || 'API request failed')
  }
  
  return {
    data: response.data as T,
    nextPage: response.pagination?.nextPage,
    prevPage: response.pagination?.prevPage,
  } as PaginatedStatus
}

// ===== Authentication Functions =====

export async function verifyCredentials(): Promise<Account> {
  const response = await centralApiService.verifyToken()
  return handleCentralResponse<Account>(response)
}

// ===== Search Functions =====

export async function searchQuery(query: string) {
  if (!query || query.trim() === '') return []
  
  const response = await centralApiService.globalSearch(query)
  const data = handleCentralResponse(response)
  
  // تحويل البيانات إلى التنسيق المتوقع
  let mapd = [
    ...data.statuses?.slice(0, 1).map((a: any) => {
      a._type = 'status'
      return a
    }) || [],
    ...data.accounts?.slice(0, 2).map((a: any) => {
      a._type = 'account'
      return a
    }) || [],
    ...data.hashtags?.slice(0, 6).map((a: any) => {
      a._type = 'hashtag'
      return a
    }) || [],
    ...data.accounts?.slice(2).map((a: any) => {
      a._type = 'account'
      return a
    }) || [],
    ...data.hashtags?.slice(6).map((a: any) => {
      a._type = 'hashtag'
      return a
    }) || [],
  ]
  return mapd
}

export async function searchHashtagQuery(query: string) {
  if (!query || query.trim() === '') return []
  
  const response = await centralApiService.globalSearch(query, 'hashtags')
  const data = handleCentralResponse(response)
  return data.hashtags || []
}

// ===== Timeline Functions =====

export async function fetchHomeFeed({ pageParam = false }): Promise<PaginatedStatus> {
  const params: any = { limit: 20, _pe: 1 }
  if (pageParam) {
    params.max_id = pageParam
  }
  
  const response = await centralApiService.get(CENTRAL_API_ENDPOINTS.POSTS.TIMELINE, params)
  return handlePaginatedResponse<Status[]>(response)
}

export async function fetchNetworkFeed({ pageParam = false }): Promise<PaginatedStatus> {
  const params: any = { limit: 20, _pe: 1, type: 'public' }
  if (pageParam) {
    params.max_id = pageParam
  }
  
  const response = await centralApiService.get(CENTRAL_API_ENDPOINTS.POSTS.TIMELINE, params)
  return handlePaginatedResponse<Status[]>(response)
}

// ===== Notifications =====

export async function fetchNotifications({ queryKey, pageParam = false }) {
  const filterMap = {
    likes: 'favourite',
    follows: 'follow',
    mentions: 'mention',
    reblogs: 'reblog',
  }
  
  const params: any = {}
  if (queryKey[1] !== 'all') {
    params.types = [filterMap[queryKey[1]]]
  }
  if (pageParam) {
    params.max_id = pageParam
  }
  
  const response = await centralApiService.get(CENTRAL_API_ENDPOINTS.NOTIFICATIONS.LIST, params)
  return handlePaginatedResponse(response)
}

// ===== Account Functions =====

export async function getAccountById(id: string): Promise<Account> {
  const response = await centralApiService.get(`${CENTRAL_API_ENDPOINTS.USERS.PROFILE}/${id}`, { _pe: 1 })
  return handleCentralResponse<Account>(response)
}

export async function getAccountByUsername(username: string): Promise<Account> {
  const response = await centralApiService.get(`${CENTRAL_API_ENDPOINTS.USERS.SEARCH}`, { 
    username,
    _pe: 1 
  })
  const data = handleCentralResponse(response)
  
  if (Array.isArray(data) && data.length === 0) {
    throw new Error(`Account "${username}" not found`)
  }
  return Array.isArray(data) ? data[0] : data
}

export async function getAccountFollowers(id: string, cursor?: string) {
  const params: any = { limit: 20, _pe: 1 }
  if (cursor) {
    params.cursor = cursor
  }
  
  const response = await centralApiService.get(`${CENTRAL_API_ENDPOINTS.USERS.FOLLOWERS}/${id}`, params)
  return handlePaginatedResponse(response)
}

export async function getAccountFollowing(id: string, cursor?: string) {
  const params: any = { limit: 20, _pe: 1 }
  if (cursor) {
    params.cursor = cursor
  }
  
  const response = await centralApiService.get(`${CENTRAL_API_ENDPOINTS.USERS.FOLLOWING}/${id}`, params)
  return handlePaginatedResponse(response)
}

export async function followAccountById(id: string): Promise<RelationshipFromFollowAPIResponse> {
  const response = await centralApiService.post(`${CENTRAL_API_ENDPOINTS.USERS.PROFILE}/${id}/follow`)
  return handleCentralResponse<RelationshipFromFollowAPIResponse>(response)
}

export async function unfollowAccountById(id: string): Promise<RelationshipFromFollowAPIResponse> {
  const response = await centralApiService.post(`${CENTRAL_API_ENDPOINTS.USERS.PROFILE}/${id}/unfollow`)
  return handleCentralResponse<RelationshipFromFollowAPIResponse>(response)
}

export async function getAccountRelationship({ queryKey }): Promise<Relationship> {
  const response = await centralApiService.get(`${CENTRAL_API_ENDPOINTS.USERS.PROFILE}/${queryKey[1]}/relationship`, { _pe: 1 })
  const data = handleCentralResponse(response)
  return Array.isArray(data) ? data[0] : data
}

interface getAccountStatusesByIdParameters {
  only_media?: true
  pinned?: true
  exclude_replies?: true
  media_type?: 'photo' | 'video'
  limit?: number
  max_id?: number
  since_id?: number
  min_id?: number
}

export async function getAccountStatusesById(
  id: string,
  parameters: getAccountStatusesByIdParameters
): Promise<Status[]> {
  const params = { _pe: 1, ...parameters }
  const response = await centralApiService.get(`${CENTRAL_API_ENDPOINTS.USERS.PROFILE}/${id}/statuses`, params)
  return handleCentralResponse<Status[]>(response)
}

// ===== Status Functions =====

export async function getStatusById(id: string): Promise<Status> {
  const response = await centralApiService.get(`${CENTRAL_API_ENDPOINTS.POSTS.TIMELINE}/${id}`, { _pe: 1 })
  return handleCentralResponse<Status>(response)
}

export async function likeStatus({ id }: { id: string }): Promise<Status> {
  const response = await centralApiService.post(`${CENTRAL_API_ENDPOINTS.POSTS.LIKE}/${id}`)
  return handleCentralResponse<Status>(response)
}

export async function unlikeStatus({ id }: { id: string }): Promise<Status> {
  const response = await centralApiService.post(`${CENTRAL_API_ENDPOINTS.POSTS.UNLIKE}/${id}`)
  return handleCentralResponse<Status>(response)
}

export async function reblogStatus({ id }: { id: string }): Promise<Status> {
  const response = await centralApiService.post(`${CENTRAL_API_ENDPOINTS.POSTS.SHARE}/${id}`)
  return handleCentralResponse<Status>(response)
}

export async function unreblogStatus({ id }: { id: string }): Promise<Status> {
  const response = await centralApiService.delete(`${CENTRAL_API_ENDPOINTS.POSTS.SHARE}/${id}`)
  return handleCentralResponse<Status>(response)
}

export async function deleteStatus({ id }: { id: string }): Promise<void> {
  const response = await centralApiService.delete(`${CENTRAL_API_ENDPOINTS.POSTS.DELETE}/${id}`)
  handleCentralResponse(response)
}

export async function postComment({ postId, commentText, scope = 'public', cw = false }) {
  const data = {
    in_reply_to_id: postId,
    status: commentText,
    visibility: scope,
    sensitive: cw,
  }
  
  const response = await centralApiService.post(CENTRAL_API_ENDPOINTS.POSTS.CREATE, data)
  return handleCentralResponse(response)
}

export async function getStatusRepliesById(id: string, page?: string) {
  const params: any = { _pe: 1 }
  if (page) {
    params.max_id = page
  }
  
  const response = await centralApiService.get(`${CENTRAL_API_ENDPOINTS.POSTS.TIMELINE}/${id}/context`, params)
  const data = handlePaginatedResponse(response)
  
  // تحويل البيانات إلى التنسيق المتوقع
  return {
    ...data,
    data: data.data?.descendants || []
  }
}

export async function getStatusLikes(id: string, cursor?: string) {
  const params: any = { limit: 20, _pe: 1 }
  if (cursor) {
    params.cursor = cursor
  }
  
  const response = await centralApiService.get(`${CENTRAL_API_ENDPOINTS.POSTS.TIMELINE}/${id}/favourited_by`, params)
  return handlePaginatedResponse(response)
}

export async function getStatusReblogs(id: string, cursor?: string) {
  const params: any = { limit: 20, _pe: 1 }
  if (cursor) {
    params.cursor = cursor
  }
  
  const response = await centralApiService.get(`${CENTRAL_API_ENDPOINTS.POSTS.TIMELINE}/${id}/reblogged_by`, params)
  return handlePaginatedResponse(response)
}

// ===== Server Functions =====

export async function getOpenServers(): Promise<OpenServersResponse> {
  const response = await centralApiService.getAvailableServers()
  return handleCentralResponse<OpenServersResponse>(response)
}

export async function getRegisterServers(): Promise<OpenServersResponse> {
  const response = await centralApiService.get(CENTRAL_API_ENDPOINTS.SERVERS.REGISTER)
  return handleCentralResponse<OpenServersResponse>(response)
}

// ===== Media Upload =====

export async function uploadMedia(file: any, metadata?: any): Promise<UploadV2ResponseOrError> {
  const response = await centralApiService.uploadFile(file, metadata)
  return handleCentralResponse<UploadV2ResponseOrError>(response)
}

// ===== Configuration =====

export async function getConfig() {
  const response = await centralApiService.get('/config')
  return handleCentralResponse(response)
}

export async function getComposeSettings() {
  const response = await centralApiService.get('/compose/settings')
  return handleCentralResponse(response)
}

// ===== Hashtags =====

export async function getHashtagByName({ queryKey }) {
  const response = await centralApiService.get(`${CENTRAL_API_ENDPOINTS.SEARCH.HASHTAGS}/${queryKey[1]}`, { _pe: 1 })
  return handleCentralResponse(response)
}

export async function getHashtagByNameFeed(id: string, page?: string) {
  const params: any = { _pe: 1 }
  if (page) {
    params.max_id = page
  }
  
  const response = await centralApiService.get(`${CENTRAL_API_ENDPOINTS.SEARCH.HASHTAGS}/${id}/timeline`, params)
  return handlePaginatedResponse(response)
}

export async function getHashtagRelated(id: string) {
  const response = await centralApiService.get(`${CENTRAL_API_ENDPOINTS.SEARCH.HASHTAGS}/${id}/related`)
  return handlePaginatedResponse(response)
}

// ===== Trending =====

export async function getTrendingHashtags() {
  const response = await centralApiService.get('/discover/hashtags')
  return handleCentralResponse(response)
}

export async function getTrendingPopularAccounts() {
  const response = await centralApiService.get('/discover/accounts/popular')
  return handleCentralResponse(response)
}

export async function getTrendingPopularPosts() {
  const response = await centralApiService.get('/discover/posts/trending', { range: 'daily' })
  return handleCentralResponse(response)
}

export async function getTrendingPopularPostsMonthly() {
  const response = await centralApiService.get('/discover/posts/trending', { range: 'monthly' })
  return handleCentralResponse(response)
}

export async function getTrendingPopularPostsYearly() {
  const response = await centralApiService.get('/discover/posts/trending', { range: 'yearly' })
  return handleCentralResponse(response)
}

// ===== Direct Messages =====

export async function getConversations({ pageParam = false }) {
  const params: any = {}
  if (pageParam) {
    params.max_id = pageParam
  }
  
  const response = await centralApiService.get('/conversations', params)
  return handlePaginatedResponse(response)
}

export async function getMutualFollowers() {
  const response = await centralApiService.get('/direct/compose/mutuals')
  return handleCentralResponse(response)
}

// ===== Reports =====

export type NewReport = {
  object_id: string
  report_type: string
  object_type: 'user' | 'post' | 'story'
}

export async function report(reportData: NewReport) {
  const response = await centralApiService.post('/report', reportData)
  return handleCentralResponse(response)
}

// Legacy compatibility functions - تحافظ على التوافق مع الكود الحالي

export async function selfPost<T = any>(
  path: string,
  params: any = {},
  asForm: boolean = false,
  rawRes: boolean = false,
  idempotency: boolean = false,
  appHeader: boolean = false,
  rawForm: boolean = false
): Promise<T> {
  const response = await centralApiService.post(path, params)
  return handleCentralResponse<T>(response)
}

export async function selfGet<T = any>(
  path: string,
  rawRes: boolean = false,
  idempotency: boolean = false,
  appHeader: boolean = false
): Promise<T> {
  const response = await centralApiService.get(path)
  return handleCentralResponse<T>(response)
}

export async function selfDelete<T = any>(
  path: string,
  params: any = {},
  rawRes: boolean = false,
  idempotency: boolean = false
): Promise<T> {
  const response = await centralApiService.delete(path)
  return handleCentralResponse<T>(response)
}