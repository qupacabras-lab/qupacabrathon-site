<script>
  import { API_URL, fetchWithTimeout } from './lib/api.js'
  import Layout from './lib/Layout.svelte'

  const params = new URLSearchParams(window.location.search)
  const email = params.get('email') ?? ''
  const sig = params.get('sig') ?? ''
  const exp = params.get('exp') ?? ''

  let result = null
  let error = ''
  let isLoading = false

  async function loadStatus() {
    if (!email || !sig || !exp) {
      error = 'This link is invalid or incomplete. Check your email for the correct link.'
      return
    }

    isLoading = true

    try {
      const response = await fetchWithTimeout(`${API_URL}/api/status?email=${encodeURIComponent(email)}&sig=${encodeURIComponent(sig)}&exp=${encodeURIComponent(exp)}`)
      const data = await response.json().catch(() => ({}))

      if (response.status === 403) {
        error = 'This link has expired. Check your email for the most recent link, or contact the organizers.'
      } else if (response.status === 400) {
        error = 'This link is invalid. Check your email for the correct link.'
      } else if (response.status === 404) {
        error = 'No registration found for this link.'
      } else if (!response.ok) {
        error = data.error ?? 'Something went wrong.'
      } else {
        result = data
      }
    } catch {
      error = 'Unable to reach server.'
    } finally {
      isLoading = false
    }
  }

  loadStatus()
</script>

<Layout class="py-10 px-6 md:px-10">
  <section class="relative z-10 p-8 mx-auto w-full max-w-lg rounded-3xl border shadow-xl md:p-10 border-[#504945] bg-[#32302f]/90 shadow-black/35 backdrop-blur">
    <div class="flex flex-wrap gap-3 justify-between items-center">
      <h1 class="font-['Space_Grotesk',_ui-sans-serif,_sans-serif] text-3xl font-bold text-[#fbf1c7]">Registration Status</h1>
      <a href="/" class="py-1.5 px-3 text-sm font-semibold rounded-lg border transition border-[#665c54] text-[#d5c4a1] hover:border-[#83a598] hover:text-[#83a598]">Back to Home</a>
    </div>

    {#if isLoading}
      <p class="mt-8 text-center text-[#a89984]">Loading...</p>

    {:else if error}
      <div class="py-3 px-4 mt-6 text-sm rounded-xl border border-[#cc241d]/50 bg-[#cc241d]/10 text-[#fb4934]">
        {error}
      </div>

    {:else if result}
      <div class="p-5 mt-6 rounded-2xl border border-[#504945] bg-[#1d2021]/80">
        <p class="text-lg font-semibold text-[#fbf1c7]">{result.name}</p>
        <p class="text-sm text-[#a89984]">{email}</p>

        {#if result.status === 'pending_verification'}
          <div class="flex gap-2 items-center mt-3">
            <span class="inline-block w-2.5 h-2.5 rounded-full bg-[#d79921]"></span>
            <span class="font-medium text-[#fabd2f]">Pending email verification</span>
          </div>
          <p class="mt-2 text-sm text-[#a89984]">Check your inbox for the verification link we sent you.</p>

        {:else if result.status === 'confirmed'}
          <div class="flex gap-2 items-center mt-3">
            <span class="inline-block w-2.5 h-2.5 rounded-full bg-[#98971a]"></span>
            <span class="font-medium text-[#b8bb26]">Registered</span>
          </div>
          <ul class="mt-4 space-y-2 text-sm">
            <li class="flex gap-2 items-center">
              <span class={result.emailVerified ? 'text-[#b8bb26]' : 'text-[#a89984]'}>{result.emailVerified ? '✓' : '○'}</span>
              <span class={result.emailVerified ? 'text-[#ebdbb2]' : 'text-[#a89984]'}>Email verified</span>
            </li>
            <li class="flex gap-2 items-center">
              <span class={result.twoWeeksConfirmed ? 'text-[#b8bb26]' : 'text-[#a89984]'}>{result.twoWeeksConfirmed ? '✓' : '○'}</span>
              <span class={result.twoWeeksConfirmed ? 'text-[#ebdbb2]' : 'text-[#a89984]'}>1-week check-in confirmed</span>
            </li>
            <li class="flex gap-2 items-center">
              <span class={result.twoDaysConfirmed ? 'text-[#b8bb26]' : 'text-[#a89984]'}>{result.twoDaysConfirmed ? '✓' : '○'}</span>
              <span class={result.twoDaysConfirmed ? 'text-[#ebdbb2]' : 'text-[#a89984]'}>1-day check-in confirmed</span>
            </li>
          </ul>

        {:else if result.status === 'waitlisted'}
          <div class="flex gap-2 items-center mt-3">
            <span class="inline-block w-2.5 h-2.5 rounded-full bg-[#b16286]"></span>
            <span class="font-medium text-[#d3869b]">Pending approval</span>
          </div>
          <p class="mt-2 text-sm text-[#a89984]">Your email is verified and your application is awaiting organizer review. You'll be notified if you're accepted.</p>

        {:else}
          <div class="flex gap-2 items-center mt-3">
            <span class="inline-block w-2.5 h-2.5 rounded-full bg-[#a89984]"></span>
            <span class="font-medium text-[#d5c4a1]">Status unavailable</span>
          </div>
          <p class="mt-2 text-sm text-[#a89984]">We couldn't determine your registration status right now. If this keeps happening, please contact the organizers.</p>
        {/if}
      </div>
    {/if}
  </section>
</Layout>
