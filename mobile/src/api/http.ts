/**
 * Low-level fetch wrapper for the PinPoint API.
 *
 * - Base URL: set with configureApi({ baseUrl }). On a real iPhone use the live
 *   site or your laptop's LAN IP (http://192.168.x.x:5000), not localhost.
 * - Adds "Authorization: Bearer <token>" when a token is set.
 * - Turns error responses ({ error: "..." }) into ApiError with that message.
 */

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

interface ApiConfig {
  baseUrl: string
  /** Called on any 401 for a request that sent a token (e.g. sign the user out). */
  onUnauthorized?: () => void
}

let config: ApiConfig = { baseUrl: 'https://pinpointgolf.duckdns.org' }
let token: string | null = null

export function configureApi(next: Partial<ApiConfig>) {
  config = { ...config, ...next, baseUrl: (next.baseUrl ?? config.baseUrl).replace(/\/+$/, '') }
}

/**
 * A full URL for a path the server returns, such as a swing video's "/api/videos/…".
 * Full URLs and local files (file://…) are returned as they are.
 */
export function fileUrl(path: string) {
  return /^[a-z][a-z0-9+.-]*:/i.test(path) ? path : `${config.baseUrl}${path}`
}

/** Store the token in memory. Persist it yourself (e.g. expo-secure-store) for "Keep me signed in". */
export function setToken(next: string | null) {
  token = next
}

export function getToken() {
  return token
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export async function request<T>(
  method: Method,
  path: string,
  body?: unknown,
  { auth = true }: { auth?: boolean } = {},
): Promise<T> {
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData
  const sendToken = auth ? token : null

  let res: Response
  try {
    res = await fetch(`${config.baseUrl}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}),
        ...(sendToken ? { Authorization: `Bearer ${sendToken}` } : {}),
      },
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    })
  } catch (e) {
    // Shown in the Metro terminal while developing: the real reason behind the message below
    if (__DEV__) console.warn(`[api] ${method} ${path} failed before a response:`, e)
    throw new ApiError("Can't reach the PinPoint server. Check your connection and try again.", 0)
  }

  if (res.status === 204) return undefined as T

  const text = await res.text()
  let data: unknown
  try {
    data = text ? JSON.parse(text) : undefined
  } catch {
    data = undefined
  }

  if (!res.ok) {
    if (res.status === 401 && sendToken) config.onUnauthorized?.()
    const message = (data as { error?: string } | undefined)?.error ?? defaultMessage(res.status)
    throw new ApiError(message, res.status)
  }
  return data as T
}

function defaultMessage(status: number) {
  if (status === 401) return 'Your session has expired. Please sign in again.'
  if (status === 404) return 'Not found.'
  if (status === 413) return 'That video is too large to upload.'
  if (status === 501) return 'This feature is not available on the server yet.'
  if (status >= 500) return 'The server ran into a problem. Please try again.'
  return `Request failed (${status}).`
}
