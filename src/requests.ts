import { Alert } from 'react-native'
import { Storage } from './state/cache'
import { compareSemver } from './utils'
import centralApiService from './services/aws-central-api'
import { CENTRAL_API_ENDPOINTS } from './config/aws-config'

export function objectToForm(obj: { [key: string | number]: any }) {
  let form = new FormData()

  Object.keys(obj).forEach((key) => form.append(key, obj[key]))

  return form
}

export async function postForm(
  url: string,
  data?: { [key: string | number]: any },
  token?: string,
  contentType?: string
) {
  // استخدام الخدمة المركزية لرفع البيانات
  const response = await centralApiService.request({
    endpoint: url,
    method: 'POST',
    data: data ? objectToForm(data) : undefined,
    headers: contentType ? { 'Content-Type': contentType } : {},
    requiresAuth: !!token
  })

  // إنشاء استجابة متوافقة مع Response API
  return {
    ok: response.success,
    status: response.success ? 200 : 500,
    json: async () => response.data || response.error,
    text: async () => JSON.stringify(response.data || response.error),
  } as Response
}

export async function postJson(
  url: string,
  data?: any,
  token?: string,
  customHeaders?: { [key: string]: string }
) {
  // استخدام الخدمة المركزية لإرسال JSON
  const headers = {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
    ...customHeaders
  }

  const response = await centralApiService.request({
    endpoint: url,
    method: 'POST',
    data,
    headers,
    requiresAuth: !!token
  })

  return {
    ok: response.success,
    status: response.success ? 200 : 500,
    json: async () => response.data || response.error,
    text: async () => JSON.stringify(response.data || response.error),
  } as Response
}

export async function post(url: string, token?: string) {
  const response = await centralApiService.request({
    endpoint: url,
    method: 'POST',
    requiresAuth: !!token
  })

  return {
    ok: response.success,
    status: response.success ? 200 : 500,
    json: async () => response.data || response.error,
    text: async () => JSON.stringify(response.data || response.error),
  } as Response
}

export async function get(url: string, token?: string, data?: any) {
  const response = await centralApiService.get(url, data)

  return {
    ok: response.success,
    status: response.success ? 200 : 500,
    json: async () => response.data || response.error,
    text: async () => JSON.stringify(response.data || response.error),
  } as Response
}

export async function getJSON(
  url: string,
  token?: string,
  data?: any,
  customHeaders?: { [key: string]: string }
) {
  const response = await centralApiService.get(url, data)
  
  if (!response.success) {
    throw new Error(response.error?.message || 'Request failed')
  }
  
  return response.data
}

export async function getJsonWithTimeout(
  url: string,
  token?: string,
  data?: any,
  customHeaders?: { [key: string]: string },
  timeout = 5000
): Promise<Response> {
  const response = await centralApiService.request({
    endpoint: url,
    method: 'GET',
    data,
    headers: customHeaders,
    timeout,
    requiresAuth: !!token
  })

  return {
    ok: response.success,
    status: response.success ? 200 : 500,
    json: async () => response.data || response.error,
    text: async () => JSON.stringify(response.data || response.error),
  } as Response
}

export async function loginPreflightCheck(server: string) {
  // في النظام المركزي، سنتحقق من الخادم عبر الخدمة المركزية
  try {
    const response = await centralApiService.get(CENTRAL_API_ENDPOINTS.SERVERS.STATUS, {
      server: server
    })

    if (!response.success) {
      Alert.alert('Error', 'This server is not compatible or is unavailable.')
      return false
    }

    const serverInfo = response.data
    if (!serverInfo || !serverInfo.software) {
      Alert.alert('Error', 'Cannot reach server. Invalid software')
      return false
    }

    const validVersion = compareSemver(serverInfo.software.version, '0.12.3')
    if (validVersion === -1) {
      Alert.alert(
        'Error',
        'Invalid or outdated version, please ask your admin to update.'
      )
      return false
    }

    if (serverInfo.software.name !== 'pixelfed') {
      Alert.alert(
        'Error',
        'Invalid server type, this app is only compatible with Pixelfed'
      )
      return false
    }

    return true
  } catch (_e) {
    Alert.alert('Error', 'This server is not compatible or is unavailable.')
    return false
  }
}

export async function verifyCredentials(domain: string, token: string) {
  // استخدام الخدمة المركزية للتحقق من الهوية
  const response = await centralApiService.verifyToken()
  
  if (!response.success) {
    throw new Error(response.error?.message || 'Verification failed')
  }
  
  return response.data
}

export async function queryApi(endpoint: string, params = null) {
  // استخدام الخدمة المركزية لجميع استعلامات API
  const response = await centralApiService.get(endpoint, params)
  
  if (!response.success) {
    throw new Error(response.error?.message || 'API query failed')
  }
  
  return response.data
}
