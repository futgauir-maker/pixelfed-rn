import { Storage } from 'src/state/cache'
import { randomKey } from './randomKey'
import centralApiService, { CentralApiResponse } from 'src/services/aws-central-api'

type ApiRequestOptions = {
  idempotency?: true
  searchParams?: Record<string, string | number | boolean>
}

// Global logout function that can be set by AuthProvider
let globalLogoutFunction: (() => void) | null = null

export function setGlobalLogoutFunction(logoutFn: () => void) {
  globalLogoutFunction = logoutFn
}

export class ApiContext {
  constructor(
    public readonly instanceHostName: string = 'central',
    public readonly token: string = ''
  ) {
    // في النظام المركزي، لا نحتاج إلى instanceHostName أو token محددين
    // سيتم إدارة كل شيء عبر الخدمة المركزية
  }

  private handleUnauthorized() {
    // Clear credentials cache since we got unauthorized
    Storage.delete('app.credentials_verified_at')
    Storage.delete('central.token')
    Storage.delete('central.user')

    // Trigger logout if available
    if (globalLogoutFunction) {
      globalLogoutFunction()
    }
  }

  async request(
    path: string,
    fetch_options: RequestInit,
    options?: ApiRequestOptions
  ): Promise<Response> {
    // استخدام الخدمة المركزية بدلاً من الاتصال المباشر
    const method = (fetch_options.method || 'GET') as 'GET' | 'POST' | 'PUT' | 'DELETE'
    let data: any = undefined
    
    if (fetch_options.body) {
      try {
        data = JSON.parse(fetch_options.body as string)
      } catch {
        data = fetch_options.body
      }
    }

    // إضافة معاملات البحث إلى البيانات للطلبات GET
    if (method === 'GET' && options?.searchParams) {
      data = { ...data, ...options.searchParams }
    }

    try {
      const response = await centralApiService.request({
        endpoint: path,
        method,
        data,
        headers: fetch_options.headers as Record<string, string>,
        requiresAuth: true
      })

      if (!response.success) {
        if (response.error?.code === 'AUTH_001') {
          this.handleUnauthorized()
          throw new Error('Authentication failed - user has been logged out')
        }
        throw new Error(response.error?.message || 'API request failed')
      }

      // إنشاء استجابة متوافقة مع Response API
      const mockResponse = {
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => response.data,
        text: async () => JSON.stringify(response.data),
        headers: new Headers(),
      } as Response

      return mockResponse

    } catch (error) {
      // إنشاء استجابة خطأ متوافقة
      const errorResponse = {
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        json: async () => ({ error: error instanceof Error ? error.message : 'Unknown error' }),
        text: async () => JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
        headers: new Headers(),
      } as Response

      return errorResponse
    }
  }

  /** request in json data and gets back json data */
  async jsonRequest(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    path: string,
    data = {},
    searchParams: ApiRequestOptions['searchParams'] = {}
  ) {
    // استخدام الخدمة المركزية مباشرة
    const response = await centralApiService.request({
      endpoint: path,
      method,
      data: method === 'GET' ? { ...data, ...searchParams } : data,
      requiresAuth: true
    })

    if (!response.success) {
      if (response.error?.code === 'AUTH_001') {
        this.handleUnauthorized()
        throw new Error('Authentication failed - user has been logged out')
      }
      throw new Error(response.error?.message || 'API request failed')
    }

    return response.data
  }

  async get(url: string, searchParams: ApiRequestOptions['searchParams'] = {}) {
    const response = await centralApiService.get(url, searchParams)
    
    if (!response.success) {
      if (response.error?.code === 'AUTH_001') {
        this.handleUnauthorized()
        throw new Error('Authentication failed - user has been logged out')
      }
      throw new Error(response.error?.message || 'API request failed')
    }

    return response.data
  }
}

export function ContextFromStorage(): ApiContext {
  // في النظام المركزي، لا نحتاج للتحقق من instance أو token محددين
  // الخدمة المركزية ستتولى إدارة المصادقة
  return new ApiContext()
}
// For debugging
;(global as any).API = ContextFromStorage
