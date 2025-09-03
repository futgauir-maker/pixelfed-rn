/**
 * AWS Central API Service
 * خدمة مركزية للتعامل مع جميع استدعاءات API عبر AWS
 */

import { Storage } from 'src/state/cache'
import { AWS_CONFIG, CENTRAL_API_ENDPOINTS, CENTRAL_API_ERRORS, REQUEST_TIMEOUT } from 'src/config/aws-config'
import { randomKey } from 'src/lib/randomKey'

export interface CentralApiResponse<T = any> {
  success: boolean
  data?: T
  error?: {
    code: string
    message: string
    details?: any
  }
  pagination?: {
    nextPage?: string
    prevPage?: string
    total?: number
  }
}

export interface CentralApiRequest {
  endpoint: string
  method: 'GET' | 'POST' | 'PUT' | 'DELETE'
  data?: any
  headers?: Record<string, string>
  timeout?: number
  requiresAuth?: boolean
}

export class AWSCentralApiService {
  private baseUrl: string
  private apiKey?: string
  private defaultHeaders: Record<string, string>

  constructor() {
    this.baseUrl = AWS_CONFIG.apiGatewayUrl
    this.apiKey = AWS_CONFIG.apiKey
    this.defaultHeaders = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'X-Client-Version': '1.0.0',
      'X-Platform': 'react-native',
    }

    if (this.apiKey) {
      this.defaultHeaders['X-API-Key'] = this.apiKey
    }
  }

  /**
   * إجراء طلب HTTP إلى الخدمة المركزية
   */
  async request<T = any>(config: CentralApiRequest): Promise<CentralApiResponse<T>> {
    const {
      endpoint,
      method,
      data,
      headers = {},
      timeout = REQUEST_TIMEOUT,
      requiresAuth = true
    } = config

    try {
      // إعداد الرؤوس
      const requestHeaders = {
        ...this.defaultHeaders,
        ...headers
      }

      // إضافة رمز المصادقة إذا كان مطلوباً
      if (requiresAuth) {
        const centralToken = Storage.getString('central.token')
        if (centralToken) {
          requestHeaders['Authorization'] = `Bearer ${centralToken}`
        }
      }

      // إضافة مفتاح الإدامة للطلبات POST/PUT/DELETE
      if (['POST', 'PUT', 'DELETE'].includes(method)) {
        requestHeaders['Idempotency-Key'] = randomKey(40)
      }

      // إعداد الطلب
      const requestConfig: RequestInit = {
        method,
        headers: requestHeaders,
        signal: AbortSignal.timeout(timeout)
      }

      if (data && method !== 'GET') {
        requestConfig.body = JSON.stringify(data)
      }

      // إجراء الطلب
      const url = `${this.baseUrl}${endpoint}`
      const response = await fetch(url, requestConfig)

      // معالجة الاستجابة
      const responseData = await response.json()

      if (!response.ok) {
        return {
          success: false,
          error: {
            code: responseData.error_code || CENTRAL_API_ERRORS.INTERNAL_ERROR,
            message: responseData.message || `HTTP ${response.status}`,
            details: responseData
          }
        }
      }

      return {
        success: true,
        data: responseData.data,
        pagination: responseData.pagination
      }

    } catch (error) {
      console.error('Central API Request Error:', error)
      
      return {
        success: false,
        error: {
          code: CENTRAL_API_ERRORS.INTERNAL_ERROR,
          message: error instanceof Error ? error.message : 'Unknown error',
          details: error
        }
      }
    }
  }

  /**
   * طلب GET
   */
  async get<T = any>(endpoint: string, params?: Record<string, any>): Promise<CentralApiResponse<T>> {
    let url = endpoint
    if (params) {
      const searchParams = new URLSearchParams()
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          searchParams.append(key, String(value))
        }
      })
      url += `?${searchParams.toString()}`
    }

    return this.request<T>({
      endpoint: url,
      method: 'GET'
    })
  }

  /**
   * طلب POST
   */
  async post<T = any>(endpoint: string, data?: any): Promise<CentralApiResponse<T>> {
    return this.request<T>({
      endpoint,
      method: 'POST',
      data
    })
  }

  /**
   * طلب PUT
   */
  async put<T = any>(endpoint: string, data?: any): Promise<CentralApiResponse<T>> {
    return this.request<T>({
      endpoint,
      method: 'PUT',
      data
    })
  }

  /**
   * طلب DELETE
   */
  async delete<T = any>(endpoint: string): Promise<CentralApiResponse<T>> {
    return this.request<T>({
      endpoint,
      method: 'DELETE'
    })
  }

  /**
   * رفع ملف
   */
  async uploadFile(file: any, metadata?: Record<string, any>): Promise<CentralApiResponse> {
    const formData = new FormData()
    formData.append('file', file)
    
    if (metadata) {
      Object.entries(metadata).forEach(([key, value]) => {
        formData.append(key, String(value))
      })
    }

    const centralToken = Storage.getString('central.token')
    const headers: Record<string, string> = {
      'Authorization': `Bearer ${centralToken}`,
      'X-Client-Version': '1.0.0',
      'Idempotency-Key': randomKey(40)
    }

    if (this.apiKey) {
      headers['X-API-Key'] = this.apiKey
    }

    try {
      const response = await fetch(`${this.baseUrl}${CENTRAL_API_ENDPOINTS.MEDIA.UPLOAD}`, {
        method: 'POST',
        body: formData,
        headers,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT * 2) // مهلة أطول للرفع
      })

      const responseData = await response.json()

      if (!response.ok) {
        return {
          success: false,
          error: {
            code: responseData.error_code || CENTRAL_API_ERRORS.INTERNAL_ERROR,
            message: responseData.message || `Upload failed: HTTP ${response.status}`,
            details: responseData
          }
        }
      }

      return {
        success: true,
        data: responseData.data
      }

    } catch (error) {
      return {
        success: false,
        error: {
          code: CENTRAL_API_ERRORS.INTERNAL_ERROR,
          message: error instanceof Error ? error.message : 'Upload failed',
          details: error
        }
      }
    }
  }

  /**
   * تسجيل الدخول المركزي
   */
  async login(credentials: { username: string; password: string; server?: string }): Promise<CentralApiResponse> {
    const response = await this.request({
      endpoint: CENTRAL_API_ENDPOINTS.AUTH.LOGIN,
      method: 'POST',
      data: credentials,
      requiresAuth: false
    })

    if (response.success && response.data?.token) {
      // حفظ الرمز المركزي
      Storage.set('central.token', response.data.token)
      Storage.set('central.user', JSON.stringify(response.data.user))
      Storage.set('central.server', response.data.server || 'central')
    }

    return response
  }

  /**
   * تسجيل الخروج المركزي
   */
  async logout(): Promise<CentralApiResponse> {
    const response = await this.post(CENTRAL_API_ENDPOINTS.AUTH.LOGOUT)
    
    // مسح البيانات المحلية
    Storage.delete('central.token')
    Storage.delete('central.user')
    Storage.delete('central.server')
    Storage.delete('app.instance')
    Storage.delete('app.token')

    return response
  }

  /**
   * التحقق من صحة الرمز المميز
   */
  async verifyToken(): Promise<CentralApiResponse> {
    return this.get(CENTRAL_API_ENDPOINTS.AUTH.VERIFY)
  }

  /**
   * الحصول على قائمة الخوادم المتاحة
   */
  async getAvailableServers(): Promise<CentralApiResponse> {
    return this.get(CENTRAL_API_ENDPOINTS.SERVERS.LIST, { requiresAuth: false })
  }

  /**
   * البحث الشامل
   */
  async globalSearch(query: string, type?: 'users' | 'posts' | 'hashtags'): Promise<CentralApiResponse> {
    return this.get(CENTRAL_API_ENDPOINTS.SEARCH.GLOBAL, { 
      q: query, 
      type,
      resolve: 1 
    })
  }
}

// إنشاء مثيل واحد للخدمة
export const centralApiService = new AWSCentralApiService()

// تصدير الخدمة كافتراضي
export default centralApiService