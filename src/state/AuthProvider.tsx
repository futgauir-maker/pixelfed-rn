import { useQuery } from '@tanstack/react-query'
import * as Linking from 'expo-linking'
import { router, useSegments } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import type { ReactNode } from 'react'
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { Alert, Platform } from 'react-native'
import { getAccountById } from 'src/lib/api'
import type { Account, LoginUserResponse } from 'src/lib/api-types'
import { get, loginPreflightCheck, postForm, verifyCredentials } from 'src/requests'
import centralApiService from 'src/services/aws-central-api'
import { setGlobalLogoutFunction } from 'src/lib/api-context'
import { Storage } from './cache'

type User = {
  server: string
  token: string
}

type AuthProvider = {
  isLoading: boolean
  user: User | null
  login: (server: string, enabledScopes: string) => Promise<boolean>
  logout: () => void
  setUser: (newValue: User | null) => void
  userCache: LoginUserResponse | null
  loadUserCacheFromStorage: () => void
  handleRegistration: (server: string, token: string) => void
  invalidateCredentialsCache: () => void
}

// Cache credentials verification for 7 days (in milliseconds)
const CREDENTIALS_CACHE_DURATION = 7 * 24 * 60 * 60 * 1000

function isCredentialsCacheValid(): boolean {
  const lastVerified = Storage.getNumber('central.credentials_verified_at')
  if (!lastVerified) return false

  const now = Date.now()
  return now - lastVerified < CREDENTIALS_CACHE_DURATION
}

function markCredentialsAsVerified(): void {
  Storage.set('central.credentials_verified_at', Date.now())
}

function invalidateCredentialsCache(): void {
  Storage.delete('central.credentials_verified_at')
  Storage.delete('central.token')
  Storage.delete('central.user')
}

function useProtectedRoute(user: User | null, setUser: any, setIsLoading: any) {
  const segments = useSegments()

  useEffect(() => {
    const checkToken = async () => {
      try {
        const centralToken = Storage.getString('central.token')
        const centralUser = Storage.getString('central.user')
        const centralServer = Storage.getString('central.server')

        if (centralToken && centralUser && !user) {
          // Check if we have valid cached credentials
          if (isCredentialsCacheValid()) {
            // Use cached credentials without API call
            setUser({
              server: centralServer || 'central',
              token: centralToken,
            })
            setIsLoading(false)
            return
          }

          // Cache expired or doesn't exist, verify with central service
          try {
            const response = await centralApiService.verifyToken()
            if (response.success && response.data) {
              markCredentialsAsVerified()
              setUser({
                server: centralServer || 'central',
                token: centralToken,
              })
            } else {
              // Invalid credentials
              invalidateCredentialsCache()
              setIsLoading(false)
            }
          } catch (_error) {
            // Network error or server issues - use cached credentials if available
            const lastVerified = Storage.getNumber('central.credentials_verified_at')
            if (lastVerified) {
              setUser({
                server: centralServer || 'central',
                token: centralToken,
              })
            }
            setIsLoading(false)
          }
        } else {
          setIsLoading(false)
        }
      } catch (_error) {
        setIsLoading(false)
      }
    }

    checkToken()

    const inAuthGroup = segments[0] === '(auth)'

    setTimeout(() => {
      setIsLoading(false)
    }, 1000)

    if (!user && inAuthGroup) {
      router.replace('/login')
    } else if (user && !inAuthGroup) {
      router.replace('/(auth)/(tabs)/')
    }
  }, [user, segments, setUser, setIsLoading])
}

export const AuthContext = createContext<AuthProvider>({
  isLoading: true,
  user: null,
  login: () => Promise.resolve(false),
  logout: () => {},
  setUser: (_newValue: User | null) => {},
  userCache: null,
  loadUserCacheFromStorage: () => {},
  handleRegistration: () => {},
  invalidateCredentialsCache: () => {},
})

export function useAuth() {
  if (!useContext(AuthContext)) {
    throw new Error('useAuth must be used within a <AuthProvider />')
  }

  return useContext(AuthContext)
}

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [userCache, setUserCache] = useState<LoginUserResponse | null>(null)

  const loadUserCacheFromStorage = useCallback(() => {
    let saved = Storage.getString('user.profile')
    setUserCache(saved ? JSON.parse(saved) : null)
  }, [])

  useEffect(() => {
    loadUserCacheFromStorage()
  }, [loadUserCacheFromStorage])

  const handleRegistration = async (server: string, token: string) => {
    // في النظام المركزي، سنستخدم الخدمة المركزية للتسجيل
    try {
      const response = await centralApiService.login({
        username: '', // سيتم تمرير البيانات من واجهة التسجيل
        password: '',
        server: server
      })

      if (response.success && response.data) {
        markCredentialsAsVerified()
        setUserCache(response.data.user)
        Storage.set('user.profile', JSON.stringify(response.data.user))
        setUser({
          server: server,
          token: response.data.token,
        })
        return true
      }
    } catch (error) {
      console.error('Registration error:', error)
    }

    return false
  }

  const login = async (server: string, enabledScopes: string) => {
    // في النظام المركزي، سنستخدم OAuth عبر الخدمة المركزية
    const precheck = await loginPreflightCheck(server)
    if (!precheck) {
      return false
    }

    const REDIRECT_URI = Linking.createURL('login')
    
    // إنشاء تطبيق عبر الخدمة المركزية
    try {
      const appResponse = await centralApiService.post('/oauth/apps', {
        client_name: 'Pixelfed for ' + (Platform.OS == 'android' ? 'Android' : 'iOS'),
        redirect_uris: REDIRECT_URI,
        scopes: enabledScopes,
        website: 'https://github.com/pixelfed/pixelfed-rn',
        server: server
      })

      if (!appResponse.success) {
        Alert.alert('Error', 'Failed to create application')
        return false
      }

      const app = appResponse.data
      Storage.set('app.client_id', app.client_id)
      Storage.set('app.client_secret', app.client_secret)
      Storage.set('app.instance', server)
      Storage.set('app.name', app.name)
      Storage.set('app.redirect_uri', app.redirect_uri)

      // فتح جلسة OAuth عبر الخدمة المركزية
      const authUrl = `${centralApiService['baseUrl']}/oauth/authorize` +
        `?client_id=${app.client_id}` +
        `&scope=${enabledScopes.split(' ').join('+')}` +
        `&redirect_uri=${REDIRECT_URI}` +
        `&response_type=code` +
        `&server=${encodeURIComponent(server)}`

      await WebBrowser.openAuthSessionAsync(
        authUrl,
        REDIRECT_URI,
        { showInRecents: true }
      ).then((res) => {
        if (res.type === 'success') {
          return _loginCallback(res.url)
        }
      })

      return true
    } catch (error) {
      console.error('Login error:', error)
      Alert.alert('Error', 'Login failed')
      return false
    }
  }

  const _loginCallback = async (url: any) => {
    const { path, queryParams } = Linking.parse(url)
    const REDIRECT_URI = Linking.createURL('login')

    if (queryParams?.message || queryParams?.error) {
      Alert.alert('Error', queryParams.message || queryParams.error)
      return
    }

    const instance = Storage.getString('app.instance')
    if (!instance) {
      throw new Error('instance missing')
    }

    const clientId = Storage.getString('app.client_id')
    const clientSecret = Storage.getString('app.client_secret')

    try {
      // استخدام الخدمة المركزية للحصول على الرمز المميز
      const tokenResponse = await centralApiService.post('/oauth/token', {
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: REDIRECT_URI,
        grant_type: 'authorization_code',
        code: queryParams?.code,
        scope: 'read write follow push admin:read admin:write',
        server: instance
      })

      if (!tokenResponse.success) {
        Alert.alert('Error', 'Failed to get access token')
        return false
      }

      const token = tokenResponse.data

      // حفظ الرموز المميزة في النظام المركزي
      Storage.set('central.token', token.access_token)
      Storage.set('central.refresh_token', token.refresh_token)
      Storage.set('central.token_created_at', token.created_at)
      Storage.set('central.expires_in', token.expires_in)
      Storage.set('central.server', instance)

      // الحصول على معلومات المستخدم عبر الخدمة المركزية
      const profileResponse = await centralApiService.verifyToken()
      
      if (!profileResponse.success) {
        Alert.alert('Error', 'Failed to get user profile')
        return false
      }

      const profile = profileResponse.data

      Storage.set('user.profile', JSON.stringify(profile))
      Storage.set('central.user', JSON.stringify(profile))
      markCredentialsAsVerified()
      setUserCache(profile)

      setUser({
        server: instance,
        token: token.access_token,
      })

      return true
    } catch (error) {
      console.error('Login callback error:', error)
      Alert.alert('Error', 'Login failed')
      return false
    }
  }

  const logout = async () => {
    setIsLoading(true)
    
    try {
      // إشعار الخدمة المركزية بتسجيل الخروج
      await centralApiService.logout()
    } catch (error) {
      console.error('Logout error:', error)
    }
    
    // مسح جميع البيانات المحلية
    Storage.clearAll()
    setUser(null)
    setUserCache(null)
    setIsLoading(false)
  }

  useProtectedRoute(user, setUser, setIsLoading)

  // إعداد دالة logout العامة للاستخدام في api-context
  useEffect(() => {
    setGlobalLogoutFunction(logout)
  }, [logout])

  return (
    <AuthContext.Provider
      value={{
        isLoading,
        user,
        login,
        logout,
        userCache,
        loadUserCacheFromStorage,
        handleRegistration,
        setUser,
        invalidateCredentialsCache,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useUserCache() {
  const { userCache } = useContext(AuthContext)
  if (!userCache) {
    throw new Error('Error: user info not available')
  }
  return userCache
}

export function useQuerySelfProfile() {
  const { userCache, loadUserCacheFromStorage } = useAuth()
  if (!userCache) {
    throw new Error('userCache not set')
  }

  const {
    data: user,
    isFetching,
    isFetchedAfterMount,
  } = useQuery<Account>({
    queryKey: ['profileById', userCache.id],
    queryFn: () => getAccountById(userCache.id),
    placeholderData: userCache,
  })

  useEffect(() => {
    if (user && isFetchedAfterMount) {
      Storage.set('user.profile', JSON.stringify({ ...userCache, ...user }))
      loadUserCacheFromStorage()
    }
  }, [user, isFetchedAfterMount])

  return { user, isFetching }
}
