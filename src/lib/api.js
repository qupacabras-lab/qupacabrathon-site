import { supabase } from './supabase.js'

export const API_URL = import.meta.env.VITE_API_URL ?? ''

// A production build MUST be given the backend base URL via VITE_API_URL. Without it,
// requests would silently hit relative (same-origin) paths that do not exist on the
// static GitHub Pages host. Surface this loudly so it is caught before launch.
export const API_MISCONFIGURED = Boolean(import.meta.env.PROD) && !import.meta.env.VITE_API_URL

if (API_MISCONFIGURED) {
  console.error(
    'VITE_API_URL is not set for this production build — API requests will fail. ' +
      'Set the VITE_API_URL GitHub Actions secret and rebuild.',
  )
}

export async function fetchWithTimeout(url, options = {}, ms = 10000) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), ms)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timeout)
  }
}

export async function authedFetch(url, options = {}) {
  if (API_MISCONFIGURED) {
    throw new Error('The app is missing its backend URL (VITE_API_URL). Please contact the organizers.')
  }
  const { data: { session } } = await supabase.auth.getSession()
  const headers = { ...options.headers }
  if (session?.access_token) {
    headers.Authorization = `Bearer ${session.access_token}`
  }
  return fetchWithTimeout(`${API_URL}${url}`, { ...options, headers })
}
