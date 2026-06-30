import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'
import Signup from './Signup.svelte'
import OrganizersHome from './OrganizersHome.svelte'
import OrganizersSubmissions from './OrganizersSubmissions.svelte'
import StatusCheck from './StatusCheck.svelte'
import NotFound from './NotFound.svelte'

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const PAGE_TRANSITION_MS = 260
const animatedPageRoutes = new Set(['/', '/signup'])

function normalizePath(pathname) {
  return pathname.replace(/\/+$/, '') || '/'
}

function isAnimatedRoute(pathname) {
  return animatedPageRoutes.has(normalizePath(pathname))
}

if (!prefersReducedMotion) {
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0) return
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return

    const link = event.target.closest('a[href]')
    if (!link) return
    if (link.target && link.target.toLowerCase() !== '_self') return
    if (link.hasAttribute('download')) return

    const targetUrl = new URL(link.href, window.location.href)
    if (targetUrl.origin !== window.location.origin) return

    const fromPath = normalizePath(window.location.pathname)
    const toPath = normalizePath(targetUrl.pathname)
    if (!isAnimatedRoute(fromPath) || !isAnimatedRoute(toPath)) return

    if (fromPath === toPath) return

    event.preventDefault()
    document.body.classList.add('page-leave')
    window.setTimeout(() => {
      window.location.assign(`${targetUrl.pathname}${targetUrl.search}${targetUrl.hash}`)
    }, PAGE_TRANSITION_MS)
  })
} else {
  document.body.classList.remove('page-leave')
}

window.addEventListener('pageshow', () => {
  document.body.classList.remove('page-leave')
})

const routes = {
  '/': App,
  '/signup': Signup,
  '/admin': OrganizersHome,
  '/admin/submissions': OrganizersSubmissions,
  '/status': StatusCheck,
}

const pathname = window.location.pathname.replace(/\/+$/, '') || '/'
const Page = routes[pathname] ?? NotFound

const app = mount(Page, {
  target: document.getElementById('app'),
})

export default app
