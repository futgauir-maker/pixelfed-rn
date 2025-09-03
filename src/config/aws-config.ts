/**
 * AWS Configuration for Centralized Pixelfed API Management
 * يحتوي على جميع إعدادات AWS للنظام المركزي
 */

import ENV_CONFIG from './environment'

export interface AWSConfig {
  region: string
  apiGatewayUrl: string
  apiKey?: string
  cognitoUserPoolId?: string
  cognitoClientId?: string
}

export interface PixelfedServerConfig {
  id: string
  name: string
  hostname: string
  isActive: boolean
  lastHealthCheck?: Date
}

// AWS Configuration - استخدام إعدادات البيئة
export const AWS_CONFIG: AWSConfig = {
  region: ENV_CONFIG.AWS_REGION,
  apiGatewayUrl: ENV_CONFIG.AWS_API_GATEWAY_URL,
  apiKey: ENV_CONFIG.AWS_API_KEY,
  cognitoUserPoolId: ENV_CONFIG.AWS_COGNITO_USER_POOL_ID,
  cognitoClientId: ENV_CONFIG.AWS_COGNITO_CLIENT_ID,
}

// Central API Endpoints
export const CENTRAL_API_ENDPOINTS = {
  // Authentication endpoints
  AUTH: {
    LOGIN: '/auth/login',
    LOGOUT: '/auth/logout',
    REFRESH: '/auth/refresh',
    VERIFY: '/auth/verify',
    REGISTER: '/auth/register',
  },
  
  // User management
  USERS: {
    PROFILE: '/users/profile',
    FOLLOWERS: '/users/followers',
    FOLLOWING: '/users/following',
    SEARCH: '/users/search',
  },
  
  // Posts and content
  POSTS: {
    TIMELINE: '/posts/timeline',
    CREATE: '/posts/create',
    DELETE: '/posts/delete',
    LIKE: '/posts/like',
    UNLIKE: '/posts/unlike',
    COMMENT: '/posts/comment',
    SHARE: '/posts/share',
  },
  
  // Media handling
  MEDIA: {
    UPLOAD: '/media/upload',
    PROCESS: '/media/process',
    DELETE: '/media/delete',
  },
  
  // Notifications
  NOTIFICATIONS: {
    LIST: '/notifications/list',
    MARK_READ: '/notifications/mark-read',
    SETTINGS: '/notifications/settings',
  },
  
  // Server management
  SERVERS: {
    LIST: '/servers/list',
    STATUS: '/servers/status',
    REGISTER: '/servers/register',
  },
  
  // Search and discovery
  SEARCH: {
    GLOBAL: '/search/global',
    HASHTAGS: '/search/hashtags',
    USERS: '/search/users',
    POSTS: '/search/posts',
  }
}

// Error codes for centralized error handling
export const CENTRAL_API_ERRORS = {
  AUTHENTICATION_FAILED: 'AUTH_001',
  SERVER_UNAVAILABLE: 'SERVER_001',
  RATE_LIMIT_EXCEEDED: 'RATE_001',
  INVALID_REQUEST: 'REQ_001',
  INTERNAL_ERROR: 'INT_001',
}

// Default request timeout
export const REQUEST_TIMEOUT = 30000 // 30 seconds

// Cache configuration
export const CACHE_CONFIG = {
  USER_PROFILE: 300, // 5 minutes
  POSTS: 60, // 1 minute
  SERVERS_LIST: 3600, // 1 hour
}