/**
 * Central API Service Tests
 * اختبارات الخدمة المركزية
 */

import centralApiService from '../src/services/aws-central-api'
import { CENTRAL_API_ENDPOINTS } from '../src/config/aws-config'

// Mock fetch for testing
global.fetch = jest.fn()

describe('Central API Service', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('Authentication', () => {
    it('should login successfully', async () => {
      const mockResponse = {
        success: true,
        data: {
          token: 'test-token',
          user: { id: '1', username: 'testuser' }
        }
      }

      ;(fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse
      })

      const result = await centralApiService.login({
        username: 'testuser',
        password: 'password',
        server: 'pixelfed.social'
      })

      expect(result.success).toBe(true)
      expect(result.data?.token).toBe('test-token')
    })

    it('should handle login failure', async () => {
      const mockResponse = {
        success: false,
        error: { message: 'Invalid credentials' }
      }

      ;(fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => mockResponse
      })

      const result = await centralApiService.login({
        username: 'testuser',
        password: 'wrongpassword',
        server: 'pixelfed.social'
      })

      expect(result.success).toBe(false)
      expect(result.error?.message).toBe('Invalid credentials')
    })

    it('should verify token successfully', async () => {
      const mockResponse = {
        success: true,
        data: { id: '1', username: 'testuser' }
      }

      ;(fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse
      })

      const result = await centralApiService.verifyToken()

      expect(result.success).toBe(true)
      expect(result.data?.username).toBe('testuser')
    })
  })

  describe('API Requests', () => {
    it('should make GET request successfully', async () => {
      const mockData = { posts: [] }
      const mockResponse = {
        success: true,
        data: mockData
      }

      ;(fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse
      })

      const result = await centralApiService.get('/posts/timeline')

      expect(result.success).toBe(true)
      expect(result.data).toEqual(mockData)
    })

    it('should make POST request successfully', async () => {
      const mockData = { id: '123', content: 'Test post' }
      const mockResponse = {
        success: true,
        data: mockData
      }

      ;(fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse
      })

      const result = await centralApiService.post('/posts', {
        content: 'Test post'
      })

      expect(result.success).toBe(true)
      expect(result.data).toEqual(mockData)
    })

    it('should handle network errors', async () => {
      ;(fetch as jest.Mock).mockRejectedValueOnce(new Error('Network error'))

      const result = await centralApiService.get('/posts/timeline')

      expect(result.success).toBe(false)
      expect(result.error?.message).toBe('Network error')
    })
  })

  describe('File Upload', () => {
    it('should upload file successfully', async () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' })
      const mockResponse = {
        success: true,
        data: { id: 'media-123', url: 'https://example.com/media.jpg' }
      }

      ;(fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse
      })

      const result = await centralApiService.uploadFile(mockFile, {
        description: 'Test image'
      })

      expect(result.success).toBe(true)
      expect(result.data?.id).toBe('media-123')
    })
  })

  describe('Error Handling', () => {
    it('should handle 401 unauthorized', async () => {
      ;(fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ error: 'Unauthorized' })
      })

      const result = await centralApiService.get('/protected-endpoint')

      expect(result.success).toBe(false)
      expect(result.error?.code).toBe(401)
    })

    it('should handle 500 server error', async () => {
      ;(fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ error: 'Internal server error' })
      })

      const result = await centralApiService.get('/posts/timeline')

      expect(result.success).toBe(false)
      expect(result.error?.code).toBe(500)
    })
  })

  describe('Configuration', () => {
    it('should use correct base URL', () => {
      expect(centralApiService['baseUrl']).toBeDefined()
    })

    it('should have all required endpoints', () => {
      expect(CENTRAL_API_ENDPOINTS.AUTH.LOGIN).toBeDefined()
      expect(CENTRAL_API_ENDPOINTS.AUTH.LOGOUT).toBeDefined()
      expect(CENTRAL_API_ENDPOINTS.AUTH.VERIFY).toBeDefined()
      expect(CENTRAL_API_ENDPOINTS.POSTS.TIMELINE).toBeDefined()
      expect(CENTRAL_API_ENDPOINTS.POSTS.CREATE).toBeDefined()
      expect(CENTRAL_API_ENDPOINTS.USERS.PROFILE).toBeDefined()
    })
  })
})

describe('Integration Tests', () => {
  it('should complete full authentication flow', async () => {
    // Mock successful login
    ;(fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: { token: 'test-token', user: { id: '1' } }
        })
      })
      // Mock successful token verification
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: { id: '1', username: 'testuser' }
        })
      })

    // Login
    const loginResult = await centralApiService.login({
      username: 'testuser',
      password: 'password',
      server: 'pixelfed.social'
    })

    expect(loginResult.success).toBe(true)

    // Verify token
    const verifyResult = await centralApiService.verifyToken()
    expect(verifyResult.success).toBe(true)
  })
})