/** Low-level fetch wrapper for the PinPoint Express backend. */

const RAW_URL = (import.meta.env.VITE_API_URL as string | undefined)?.trim()
const FORCE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'

/** Base URL without a trailing slash, e.g. https://mern.pinpointgolf.xyz */
export const API_URL = FORCE_MOCK || !RAW_URL ? null : RAW_URL.replace(/\/+$/, '')
export const USING_MOCK = API_URL === null

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message)
  }
  /** The route doesn't exist on the server yet (controller not implemented). */
  get notImplemented() {
    return this.status === 404 || this.status === 405 || this.status === 501
  }
}

export const UNAUTHORIZED_EVENT = 'pinpoint:unauthorized'

type TokenGetter = () => string | null
let getToken: TokenGetter = () => null
export function setTokenGetter(fn: TokenGetter) {
  getToken = fn
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown
  /** Attach the JWT as `Authorization: Bearer <token>` (default true). */
  auth?: boolean
}

export async function request<T>(path: string, { body, auth = true, headers, ...init }: RequestOptions = {}): Promise<T> {
  if (!API_URL) throw new ApiError('No API URL configured', 0)
  const token = auth ? getToken() : null

  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError("Can't reach the PinPoint server. Check your connection and try again.", 0)
  }

  const text = await res.text()
  let data: unknown = undefined
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = undefined // e.g. Express' default HTML 404 page
    }
  }

  if (!res.ok) {
    // The backend responds with `{ error: string }`.
    const payload = (data ?? {}) as { error?: string; message?: string }
    const message = payload.error || payload.message || defaultMessage(res.status)
    if (res.status === 401 && token) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
    throw new ApiError(message, res.status)
  }
  return data as T
}

function defaultMessage(status: number) {
  if (status === 401) return 'Your session has expired. Please sign in again.'
  if (status === 404) return 'Not found.'
  if (status >= 500) return 'The server ran into a problem. Please try again.'
  return `Request failed (${status}).`
}

/** Decode a JWT payload without verifying it (verification happens on the server). */
export function decodeJwt(token: string): { sub?: string; exp?: number } | null {
  try {
    const part = token.split('.')[1]
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'))
    return JSON.parse(json)
  } catch {
    return null
  }
}

/** Unwrap list responses that may be `[...]` or `{ courses: [...] }` style. */
export function unwrapList<T>(data: unknown, key: string): T[] {
  if (Array.isArray(data)) return data as T[]
  const inner = (data as Record<string, unknown> | undefined)?.[key]
  return Array.isArray(inner) ? (inner as T[]) : []
}

/** Unwrap item responses that may be `{...}` or `{ round: {...} }` style. */
export function unwrapItem<T>(data: unknown, key: string): T {
  const inner = (data as Record<string, unknown> | undefined)?.[key]
  return (inner && typeof inner === 'object' ? inner : data) as T
}
