/**
 * Environment Configuration Management
 * إدارة إعدادات البيئة للنظام المركزي
 */

import Constants from 'expo-constants'

interface EnvironmentConfig {
  AWS_REGION: string
  AWS_API_GATEWAY_URL: string
  AWS_API_KEY?: string
  AWS_COGNITO_USER_POOL_ID?: string
  AWS_COGNITO_CLIENT_ID?: string
  NODE_ENV: 'development' | 'production' | 'test'
  DEBUG_CENTRAL_API: boolean
}

/**
 * الحصول على قيمة متغير البيئة مع قيمة افتراضية
 */
function getEnvVar(key: string, defaultValue?: string): string | undefined {
  // محاولة الحصول على القيمة من Expo Constants
  const value = Constants.expoConfig?.extra?.[key] || 
                Constants.manifest?.extra?.[key] ||
                process.env[key]
  
  return value || defaultValue
}

/**
 * التحقق من صحة الإعدادات المطلوبة
 */
function validateRequiredConfig(config: Partial<EnvironmentConfig>): void {
  const requiredFields = ['AWS_REGION', 'AWS_API_GATEWAY_URL']
  
  for (const field of requiredFields) {
    if (!config[field as keyof EnvironmentConfig]) {
      throw new Error(`Missing required environment variable: ${field}`)
    }
  }
}

/**
 * تحميل وتحليل إعدادات البيئة
 */
function loadEnvironmentConfig(): EnvironmentConfig {
  const config: Partial<EnvironmentConfig> = {
    AWS_REGION: getEnvVar('AWS_REGION', 'us-east-1'),
    AWS_API_GATEWAY_URL: getEnvVar('AWS_API_GATEWAY_URL', 'https://api.pixelfed-central.aws.com'),
    AWS_API_KEY: getEnvVar('AWS_API_KEY'),
    AWS_COGNITO_USER_POOL_ID: getEnvVar('AWS_COGNITO_USER_POOL_ID'),
    AWS_COGNITO_CLIENT_ID: getEnvVar('AWS_COGNITO_CLIENT_ID'),
    NODE_ENV: (getEnvVar('NODE_ENV', 'development') as EnvironmentConfig['NODE_ENV']),
    DEBUG_CENTRAL_API: getEnvVar('DEBUG_CENTRAL_API', 'false') === 'true',
  }

  // التحقق من الإعدادات المطلوبة
  validateRequiredConfig(config)

  return config as EnvironmentConfig
}

// تحميل الإعدادات
export const ENV_CONFIG = loadEnvironmentConfig()

// دوال مساعدة للوصول السريع للإعدادات
export const isDevelopment = () => ENV_CONFIG.NODE_ENV === 'development'
export const isProduction = () => ENV_CONFIG.NODE_ENV === 'production'
export const isDebugMode = () => ENV_CONFIG.DEBUG_CENTRAL_API

/**
 * طباعة معلومات البيئة (للتطوير فقط)
 */
export function logEnvironmentInfo(): void {
  if (isDevelopment()) {
    console.log('🔧 Environment Configuration:')
    console.log(`   Region: ${ENV_CONFIG.AWS_REGION}`)
    console.log(`   API Gateway: ${ENV_CONFIG.AWS_API_GATEWAY_URL}`)
    console.log(`   Environment: ${ENV_CONFIG.NODE_ENV}`)
    console.log(`   Debug Mode: ${ENV_CONFIG.DEBUG_CENTRAL_API}`)
    console.log(`   API Key: ${ENV_CONFIG.AWS_API_KEY ? '***configured***' : 'not set'}`)
  }
}

export default ENV_CONFIG