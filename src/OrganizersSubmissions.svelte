<script>
  import { onMount } from 'svelte'
  import { supabase } from './lib/supabase.js'
  import { authedFetch } from './lib/api.js'
  import Layout from './lib/Layout.svelte'

  const SHIRT_SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL']

  let submissions = []
  let submissionsTotal = 0
  let waitlist = []
  let unverified = []
  let email = ''
  let password = ''
  let isUnlocked = false
  let isCheckingAuth = true
  let authError = ''
  let isSigningIn = false
  let organizerRole = null
  $: isAdmin = organizerRole === 'administrator'
  let loadError = ''
  let accessDenied = false
  let searchQuery = ''
  let searchInput = ''
  let searchDebounce
  let verificationFilter = 'all'
  let teamFilter = 'all'
  let isRefreshing = false
  let deleteError = ''
  let isDeletingSubmission = false
  let approvingId = null
  let isSendingTwoWeekReminders = false
  let isSendingTwoDayReminders = false
  let reminderMessage = ''
  let reminderError = ''
  let pendingDeleteId = null
  let pendingDeleteUnverifiedId = null
  let pendingEmailAction = null

  $: filteredSubmissions = submissions.filter((submission) => {
    const normalizedSearch = searchQuery.trim().toLowerCase()
    const teammateText = Array.isArray(submission.teammates) ? submission.teammates.join(' ').toLowerCase() : ''
    const matchesSearch =
      normalizedSearch.length === 0 ||
      submission.fullName.toLowerCase().includes(normalizedSearch) ||
      submission.email.toLowerCase().includes(normalizedSearch) ||
      teammateText.includes(normalizedSearch)

    const matchesVerification =
      verificationFilter === 'all' ||
      (verificationFilter === 'all_verified' && submission.twoWeeksConfirmed && submission.twoDaysConfirmed) ||
      (verificationFilter === 'one_week_verified' && submission.twoWeeksConfirmed)

    const hasTeammates = Array.isArray(submission.teammates) && submission.teammates.length > 0
    const matchesTeam =
      teamFilter === 'all' ||
      (teamFilter === 'solo' && !hasTeammates) ||
      (teamFilter === 'team' && hasTeammates)

    return matchesSearch && matchesVerification && matchesTeam
  })

  $: hasActiveFilters =
    searchInput.trim() !== '' || searchQuery.trim() !== '' || verificationFilter !== 'all' || teamFilter !== 'all'

  $: shirtTally = SHIRT_SIZE_ORDER.map((size) => ({
    size,
    count: submissions.filter((s) => s.shirtSize === size).length,
  })).filter((entry) => entry.count > 0)

  function onSearchInput(value) {
    searchInput = value
    clearTimeout(searchDebounce)
    searchDebounce = setTimeout(() => { searchQuery = value }, 200)
  }

  function clearFilters() {
    clearTimeout(searchDebounce)
    searchInput = ''
    searchQuery = ''
    verificationFilter = 'all'
    teamFilter = 'all'
  }

  onMount(async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        isUnlocked = false
        return
      }

      const didLoad = await fetchSubmissions()
      isUnlocked = didLoad
    } finally {
      isCheckingAuth = false
    }
  })

  function formatTimestamp(value) {
    if (!value) return '—'
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString()
  }

  function formatTeammates(teammates) {
    if (!Array.isArray(teammates) || teammates.length === 0) {
      return 'Solo'
    }

    return teammates
      .map((teammate) => {
        if (typeof teammate === 'string') {
          return teammate
        }

        const name = String(teammate?.name ?? '').trim()
        const email = String(teammate?.email ?? '').trim()

        if (name && email) {
          return `${name} (${email})`
        }

        return name || email || 'Unknown'
      })
      .join(', ')
  }

  async function fetchSubmissions() {
    loadError = ''
    isRefreshing = true

    try {
      const [submissionsResponse, waitlistResponse, unverifiedResponse, meResponse] = await Promise.all([
        authedFetch('/api/submissions'),
        authedFetch('/api/waitlist'),
        authedFetch('/api/unverified'),
        authedFetch('/api/organizers/me'),
      ])

      if (!submissionsResponse.ok || !waitlistResponse.ok || !unverifiedResponse.ok || !meResponse.ok) {
        submissions = []
        waitlist = []
        unverified = []
        if (meResponse.status === 403) {
          // Authenticated but not an organizer: distinct access-denied state,
          // not a silent bounce back to the login form.
          accessDenied = true
          isUnlocked = false
        } else if (
          submissionsResponse.status === 401 ||
          waitlistResponse.status === 401 ||
          unverifiedResponse.status === 401 ||
          meResponse.status === 401
        ) {
          authError = 'Session expired. Please sign in again.'
          isUnlocked = false
        } else {
          loadError = 'Unable to load submissions.'
        }
        return false
      }

      const submissionsData = await submissionsResponse.json()
      const waitlistData = await waitlistResponse.json()
      const unverifiedData = await unverifiedResponse.json()
      const meData = await meResponse.json()
      submissions = Array.isArray(submissionsData.submissions) ? submissionsData.submissions : []
      submissionsTotal = Number.isInteger(submissionsData.total) ? submissionsData.total : submissions.length
      waitlist = Array.isArray(waitlistData.waitlist) ? waitlistData.waitlist : []
      unverified = Array.isArray(unverifiedData.unverified) ? unverifiedData.unverified : []
      organizerRole = meData.role ?? null
      return true
    } catch {
      submissions = []
      waitlist = []
      unverified = []
      loadError = 'Unable to load submissions.'
      return false
    } finally {
      isRefreshing = false
    }
  }

  async function signIn(event) {
    event.preventDefault()
    authError = ''
    accessDenied = false
    isSigningIn = true

    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password })

      if (error) {
        authError = 'Incorrect email or password.'
        return
      }

      const didLoad = await fetchSubmissions()
      if (didLoad) {
        isUnlocked = true
        email = ''
        password = ''
      }
    } catch {
      authError = 'Unable to reach auth server.'
    } finally {
      isSigningIn = false
    }
  }

  async function signOut() {
    await supabase.auth.signOut()
    clearTimeout(searchDebounce)
    isUnlocked = false
    accessDenied = false
    submissions = []
    submissionsTotal = 0
    waitlist = []
    unverified = []
    loadError = ''
    organizerRole = null
    searchQuery = ''
    searchInput = ''
    verificationFilter = 'all'
    teamFilter = 'all'
    approveError = ''
    deleteError = ''
    reminderMessage = ''
    reminderError = ''
    pendingDeleteId = null
    pendingEmailAction = null
    isRefreshing = false
    approvingId = null
    isDeletingSubmission = false
    authError = ''
  }

  let approveError = ''
  let pendingDenyId = null

  async function approveEntry(entry) {
    approveError = ''
    approvingId = entry.id
    try {
      const response = await authedFetch(`/api/waitlist/${entry.id}/approve`, { method: 'POST' })
      if (response.status === 401) {
        authError = 'Session expired. Please sign in again.'
        isUnlocked = false
        return
      }
      if (!response.ok) {
        const data = await response.json()
        approveError = data.error ?? 'Could not approve entry.'
        return
      }
      await fetchSubmissions()
    } catch {
      approveError = 'Could not approve entry.'
    } finally {
      approvingId = null
    }
  }

  async function deleteUnverified(entry) {
    try {
      const response = await authedFetch(`/api/unverified/${entry.id}`, { method: 'DELETE' })
      if (!response.ok) {
        const data = await response.json()
        loadError = data.error ?? 'Could not remove unverified signup.'
        return
      }
      await fetchSubmissions()
    } catch {
      loadError = 'Could not remove unverified signup.'
    } finally {
      pendingDeleteUnverifiedId = null
    }
  }

  async function denyEntry(entry) {
    approveError = ''
    try {
      const response = await authedFetch(`/api/waitlist/${entry.id}`, { method: 'DELETE' })
      if (!response.ok) {
        const data = await response.json()
        approveError = data.error ?? 'Could not deny entry.'
        return
      }
      await fetchSubmissions()
    } catch {
      approveError = 'Could not deny entry.'
    } finally {
      pendingDenyId = null
    }
  }

  async function deleteSubmission(submission) {
    deleteError = ''
    isDeletingSubmission = true
    try {
      const response = await authedFetch(`/api/submissions/${submission.id}`, {
        method: 'DELETE',
      })

      if (response.status === 401) {
        authError = 'Session expired. Please sign in again.'
        isUnlocked = false
        return
      }
      if (!response.ok) {
        deleteError = 'Could not remove signup.'
        return
      }

      await fetchSubmissions()
      deleteError = ''
    } catch {
      deleteError = 'Could not remove signup.'
    } finally {
      isDeletingSubmission = false
      pendingDeleteId = null
    }
  }

  async function sendTwoWeekReminderEmails() {
    reminderMessage = ''
    reminderError = ''
    isSendingTwoWeekReminders = true

    try {
      const response = await authedFetch('/api/submissions/send-two-week-reminder', {
        method: 'POST',
      })

      if (response.status === 401) {
        authError = 'Session expired. Please sign in again.'
        isUnlocked = false
        return
      }

      const data = await response.json()
      if (!response.ok) {
        reminderError = data.error ?? 'Could not send reminder emails.'
        return
      }

      reminderMessage = `Sent ${data.sent} of ${data.total} two-week reminders.${data.failed > 0 ? ` ${data.failed} failed.` : ''}`
      await fetchSubmissions()
    } catch {
      reminderError = 'Could not send reminder emails.'
    } finally {
      isSendingTwoWeekReminders = false
      pendingEmailAction = null
    }
  }

  async function sendTwoDayReminderEmails() {
    reminderMessage = ''
    reminderError = ''
    isSendingTwoDayReminders = true

    try {
      const response = await authedFetch('/api/submissions/send-two-day-reminder', {
        method: 'POST',
      })

      if (response.status === 401) {
        authError = 'Session expired. Please sign in again.'
        isUnlocked = false
        return
      }

      const data = await response.json()
      if (!response.ok) {
        reminderError = data.error ?? 'Could not send reminder emails.'
        return
      }

      reminderMessage = `Sent ${data.sent} of ${data.total} two-day reminders.${data.failed > 0 ? ` ${data.failed} failed.` : ''}`
      await fetchSubmissions()
    } catch {
      reminderError = 'Could not send reminder emails.'
    } finally {
      isSendingTwoDayReminders = false
      pendingEmailAction = null
    }
  }

</script>

<Layout class="py-10 px-6 md:px-10">
  <section class="relative z-10 p-8 mx-auto w-full max-w-6xl rounded-3xl border shadow-xl md:p-10 border-[#504945] bg-[#32302f]/90 shadow-black/35">
    <div class="flex gap-3 justify-between items-center">
      <div class="flex gap-3 items-center">
        <h1 class="font-['Space_Grotesk',_ui-sans-serif,_sans-serif] text-3xl font-bold text-[#fbf1c7] md:text-4xl">Registrations</h1>
        {#if isRefreshing && !isCheckingAuth}
          <span class="text-xs font-semibold text-[#a89984]">Refreshing...</span>
        {/if}
      </div>
      <div class="flex gap-2 items-center">
        {#if isUnlocked && organizerRole}
          <span class="rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wide {isAdmin ? 'border-[#d79921]/60 text-[#fabd2f]' : 'border-[#83a598]/60 text-[#83a598]'}">
            {organizerRole}
          </span>
        {/if}
        {#if isUnlocked}
          <button
            type="button"
            on:click={signOut}
            class="py-1.5 px-3 text-sm font-semibold rounded-lg border transition border-[#fb4934]/70 text-[#fb4934] hover:border-[#fb4934] hover:bg-[#9d0006]/20"
          >
            Sign Out
          </button>
        {/if}
        <a href="/admin" class="py-1.5 px-3 text-sm font-semibold rounded-lg border transition border-[#665c54] text-[#d5c4a1] hover:border-[#83a598] hover:text-[#83a598]">Organizer Home</a>
        <a href="/" class="py-1.5 px-3 text-sm font-semibold rounded-lg border transition border-[#665c54] text-[#d5c4a1] hover:border-[#83a598] hover:text-[#83a598]">Back to Home</a>
      </div>
    </div>
    {#if isCheckingAuth}
      <p class="mt-8 text-sm text-center text-[#a89984]">Loading...</p>
    {:else if accessDenied}
      <div class="p-6 mt-8 rounded-2xl border border-[#d79921]/50 bg-[#d79921]/10">
        <p class="text-lg font-semibold text-[#fabd2f]">Organizer access not granted</p>
        <p class="mt-2 text-sm text-[#d5c4a1]">You are signed in, but this account has not been granted organizer access. Ask an administrator to add your account to the organizer list.</p>
        <button
          type="button"
          on:click={signOut}
          class="inline-flex justify-center items-center py-2 px-4 mt-4 text-sm font-semibold rounded-xl border transition border-[#665c54] text-[#d5c4a1] hover:border-[#fb4934] hover:text-[#fb4934]"
        >
          Sign out
        </button>
      </div>
    {:else if !isUnlocked}
      <p class="mt-3 text-sm text-[#a89984]">Organizer access required.</p>
      <form class="mt-6 space-y-3 max-w-sm" on:submit={signIn}>
        <label class="text-sm font-semibold text-[#ebdbb2]">
          Email
          <input
            type="email"
            bind:value={email}
            class="py-2.5 px-4 mt-2 w-full rounded-xl border transition outline-none focus:ring-4 border-[#665c54] bg-[#1d2021] text-[#fbf1c7] ring-[#83a598]/40 focus:border-[#83a598]"
          />
        </label>

        <label class="text-sm font-semibold text-[#ebdbb2]">
          Password
          <input
            type="password"
            bind:value={password}
            class="py-2.5 px-4 mt-2 w-full rounded-xl border transition outline-none focus:ring-4 border-[#665c54] bg-[#1d2021] text-[#fbf1c7] ring-[#83a598]/40 focus:border-[#83a598]"
          />
        </label>

        {#if authError}
          <p class="text-sm text-[#fb4934]">{authError}</p>
        {/if}

        <button type="submit" disabled={isSigningIn} class="inline-flex justify-center items-center py-2 px-4 text-sm font-bold rounded-xl transition disabled:opacity-60 disabled:cursor-not-allowed bg-[#d79921] text-[#1d2021] hover:bg-[#fabd2f]">
          {isSigningIn ? 'Signing In...' : 'Sign In'}
        </button>
      </form>
    {:else}

      <div class="grid gap-3 p-4 mt-6 rounded-2xl border border-[#504945] bg-[#1d2021]/70 md:grid-cols-[1fr_180px_180px]">
        <input
          type="search"
          bind:value={searchInput}
          on:input={(e) => onSearchInput(e.currentTarget.value)}
          placeholder="Search name, email, teammate"
          class="py-2.5 px-4 w-full text-sm rounded-xl border transition outline-none focus:ring-4 border-[#665c54] bg-[#282828] text-[#fbf1c7] ring-[#83a598]/40 focus:border-[#83a598]"
        />

        <select
          bind:value={verificationFilter}
          class="py-2.5 px-3 w-full text-sm rounded-xl border transition outline-none focus:ring-4 border-[#665c54] bg-[#282828] text-[#fbf1c7] ring-[#83a598]/40 focus:border-[#83a598]"
        >
          <option value="all">All</option>
          <option value="all_verified">Fully verified</option>
          <option value="one_week_verified">1 week verified</option>
        </select>

        <select
          bind:value={teamFilter}
          class="py-2.5 px-3 w-full text-sm rounded-xl border transition outline-none focus:ring-4 border-[#665c54] bg-[#282828] text-[#fbf1c7] ring-[#83a598]/40 focus:border-[#83a598]"
        >
          <option value="all">All teams</option>
          <option value="solo">Solo only</option>
          <option value="team">Has teammates</option>
        </select>
      </div>

      <div class="flex flex-wrap gap-2 justify-between items-center px-1 mt-2">
        <p class="text-xs text-[#a89984]">Showing {filteredSubmissions.length} of {submissionsTotal} attendees</p>
        {#if hasActiveFilters}
          <button
            type="button"
            on:click={clearFilters}
            class="inline-flex justify-center items-center py-1 px-3 text-xs font-semibold rounded-lg border transition border-[#665c54] text-[#d5c4a1] hover:border-[#83a598] hover:text-[#83a598]"
          >
            Clear filters
          </button>
        {/if}
      </div>

      <section class="p-4 mt-8 rounded-2xl border border-[#504945] bg-[#1d2021]/70">
        <div class="flex flex-wrap gap-3 justify-between items-center">
          <div>
            <h2 class="font-['Space_Grotesk',_ui-sans-serif,_sans-serif] text-2xl font-bold text-[#fbf1c7]">Attendees</h2>
            <p class="mt-1 text-sm text-[#a89984]">Verified registrations currently in the event.</p>
          </div>
          <div class="flex flex-wrap gap-2 items-center">
            {#if pendingEmailAction === 'two_week'}
              <span class="text-sm text-[#fabd2f]">Email a fresh 1-week check-in link to all verified attendees? Confirmations already recorded are kept.</span>
              <button
                type="button"
                on:click={sendTwoWeekReminderEmails}
                disabled={isSendingTwoWeekReminders}
                class="inline-flex justify-center items-center py-2 px-4 text-sm font-bold rounded-xl transition disabled:opacity-60 bg-[#d79921] text-[#1d2021] hover:bg-[#fabd2f]"
              >
                {isSendingTwoWeekReminders ? 'Sending...' : 'Confirm'}
              </button>
              <button
                type="button"
                on:click={() => pendingEmailAction = null}
                class="inline-flex justify-center items-center py-2 px-4 text-sm font-semibold rounded-xl border transition border-[#665c54] bg-[#282828] text-[#a89984] hover:text-[#ebdbb2]"
              >
                Cancel
              </button>
            {:else if pendingEmailAction === 'two_day'}
              <span class="text-sm text-[#fabd2f]">Email a fresh 1-day check-in link to all verified attendees? Confirmations already recorded are kept.</span>
              <button
                type="button"
                on:click={sendTwoDayReminderEmails}
                disabled={isSendingTwoDayReminders}
                class="inline-flex justify-center items-center py-2 px-4 text-sm font-bold rounded-xl transition disabled:opacity-60 bg-[#d79921] text-[#1d2021] hover:bg-[#fabd2f]"
              >
                {isSendingTwoDayReminders ? 'Sending...' : 'Confirm'}
              </button>
              <button
                type="button"
                on:click={() => pendingEmailAction = null}
                class="inline-flex justify-center items-center py-2 px-4 text-sm font-semibold rounded-xl border transition border-[#665c54] bg-[#282828] text-[#a89984] hover:text-[#ebdbb2]"
              >
                Cancel
              </button>
            {:else}
              <button
                type="button"
                on:click={() => pendingEmailAction = 'two_week'}
                disabled={isSendingTwoWeekReminders || isSendingTwoDayReminders}
                class="inline-flex justify-center items-center py-2 px-4 text-sm font-bold rounded-xl transition disabled:opacity-60 disabled:cursor-not-allowed bg-[#d79921] text-[#1d2021] hover:bg-[#fabd2f]"
              >
                Send 1-Week Email
              </button>
              <button
                type="button"
                on:click={() => pendingEmailAction = 'two_day'}
                disabled={isSendingTwoWeekReminders || isSendingTwoDayReminders}
                class="inline-flex justify-center items-center py-2 px-4 text-sm font-bold rounded-xl border transition disabled:opacity-60 disabled:cursor-not-allowed border-[#d79921] bg-[#282828] text-[#d79921] hover:bg-[#d79921]/10"
              >
                Send 1-Day Email
              </button>
            {/if}
          </div>
        </div>

        {#if reminderMessage}
          <p class="mt-3 text-sm text-[#b8bb26]">{reminderMessage}</p>
        {/if}

        {#if reminderError}
          <p class="mt-3 text-sm text-[#fb4934]">{reminderError}</p>
        {/if}

        {#if deleteError}
          <p class="mt-3 text-sm text-[#fb4934]">{deleteError}</p>
        {/if}

        {#if submissions.length === 0}
          <p class="py-3 px-4 mt-4 rounded-xl border border-[#665c54] bg-[#1d2021]/80 text-[#d5c4a1]">No registrations submitted yet.</p>
        {:else if filteredSubmissions.length === 0}
          <p class="py-3 px-4 mt-4 rounded-xl border border-[#665c54] bg-[#1d2021]/80 text-[#d5c4a1]">No signups match the current search/filter.</p>
        {:else}
          <div class="hidden overflow-x-auto mt-4 rounded-2xl border md:block border-[#504945]">
            <table class="min-w-full text-sm text-left bg-[#1d2021]/80">
              <thead class="bg-[#3c3836] text-[#fbf1c7]">
                <tr>
                <th class="py-3 px-4">Name</th>
                <th class="py-3 px-4">Email</th>
                <th class="py-3 px-4">Major</th>
                <th class="py-3 px-4">Level</th>
                <th class="py-3 px-4">Shirt</th>
                <th class="py-3 px-4">Dietary</th>
                <th class="py-3 px-4">Teammates</th>
                <th class="py-3 px-4">Submitted</th>
                <th class="py-3 px-3 text-center">1w</th>
                <th class="py-3 px-3 text-center">1d</th>
                <th class="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {#each filteredSubmissions as submission}
                  <tr class="align-top border-t border-[#504945] text-[#d5c4a1]">
                    <td class="py-3 px-4">{submission.fullName}{#if submission.role === 'helper'}<span class="ml-2 inline-flex items-center rounded-full border border-[#b16286]/60 bg-[#b16286]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#d3869b]">Helper</span>{/if}</td>
                    <td class="py-3 px-4">{submission.email}</td>
                    <td class="py-3 px-4">{submission.major || '—'}</td>
                    <td class="py-3 px-4 whitespace-nowrap">{submission.gradeLevel || '—'}</td>
                    <td class="py-3 px-4 whitespace-nowrap">{submission.shirtSize || '—'}</td>
                    <td class="py-3 px-4">{submission.dietaryRestrictions || '—'}</td>
                    <td class="py-3 px-4">{formatTeammates(submission.teammates)}</td>
                    <td class="py-3 px-4 whitespace-nowrap">{formatTimestamp(submission.submittedAt)}</td>
                    <td class="py-3 px-3 text-center">
                      <span class={`inline-flex h-6 w-6 items-center justify-center rounded border text-xs ${submission.twoWeeksConfirmed ? 'border-[#8ec07c] bg-[#427b58] text-[#fbf1c7]' : 'border-[#665c54] text-[#ebdbb2]'}`}>
                        {#if submission.twoWeeksConfirmed}✓{/if}
                      </span>
                    </td>
                    <td class="py-3 px-3 text-center">
                      <span class={`inline-flex h-6 w-6 items-center justify-center rounded border text-xs ${submission.twoDaysConfirmed ? 'border-[#8ec07c] bg-[#427b58] text-[#fbf1c7]' : 'border-[#665c54] text-[#ebdbb2]'}`}>
                        {#if submission.twoDaysConfirmed}✓{/if}
                      </span>
                    </td>
                    <td class="py-3 px-4 text-right">
                      <div class="flex flex-col gap-2 items-end">
                        {#if pendingDeleteId === submission.id}
                          <div class="flex gap-1.5 items-center">
                            <button
                              type="button"
                              on:click={() => deleteSubmission(submission)}
                              disabled={isDeletingSubmission}
                              class="inline-flex justify-center items-center py-1.5 px-3 text-xs font-semibold tracking-wide uppercase rounded-lg border transition disabled:opacity-60 disabled:cursor-not-allowed border-[#fb4934]/70 bg-[#9d0006]/35 text-[#fb4934]"
                            >
                              {isDeletingSubmission ? 'Removing...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              on:click={() => pendingDeleteId = null}
                              class="inline-flex justify-center items-center py-1.5 px-3 text-xs font-semibold tracking-wide uppercase rounded-lg border transition border-[#665c54] text-[#a89984] hover:text-[#ebdbb2]"
                            >
                              Cancel
                            </button>
                          </div>
                        {:else}
                          <button
                            type="button"
                            on:click={() => pendingDeleteId = submission.id}
                            class="inline-flex justify-center items-center py-1.5 px-3 text-xs font-semibold tracking-wide uppercase rounded-lg border transition border-[#fb4934]/70 bg-[#9d0006]/20 text-[#fb4934] hover:bg-[#9d0006]/35"
                          >
                            Remove
                          </button>
                        {/if}
                        {#if submission.whyParticipate}
                          <details class="text-left">
                            <summary class="text-xs cursor-pointer text-[#83a598] hover:text-[#8ec07c]">Why →</summary>
                            <p class="p-2 mt-1 w-56 text-xs italic rounded-lg border border-[#504945] bg-[#282828] text-[#d5c4a1]">"{submission.whyParticipate}"</p>
                          </details>
                        {/if}
                      </div>
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>

          <div class="mt-4 space-y-3 md:hidden">
            {#each filteredSubmissions as submission}
              <div class="p-4 rounded-2xl border border-[#504945] bg-[#282828]/60">
                <p class="font-semibold text-[#fbf1c7]">{submission.fullName}{#if submission.role === 'helper'}<span class="ml-2 inline-flex items-center rounded-full border border-[#b16286]/60 bg-[#b16286]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#d3869b]">Helper</span>{/if}</p>
                <p class="text-sm text-[#a89984]">{submission.email}</p>
                <dl class="mt-3 space-y-1.5 text-xs">
                  <div class="flex gap-3 justify-between">
                    <dt class="text-[#a89984]">Major</dt>
                    <dd class="text-right text-[#d5c4a1]">{submission.major || '—'}</dd>
                  </div>
                  <div class="flex gap-3 justify-between">
                    <dt class="text-[#a89984]">Level</dt>
                    <dd class="text-right text-[#d5c4a1]">{submission.gradeLevel || '—'}</dd>
                  </div>
                  <div class="flex gap-3 justify-between">
                    <dt class="text-[#a89984]">Dietary</dt>
                    <dd class="text-right text-[#d5c4a1]">{submission.dietaryRestrictions || '—'}</dd>
                  </div>
                  <div class="flex gap-3 justify-between">
                    <dt class="text-[#a89984]">Teammates</dt>
                    <dd class="text-right text-[#d5c4a1]">{formatTeammates(submission.teammates)}</dd>
                  </div>
                  <div class="flex gap-3 justify-between">
                    <dt class="text-[#a89984]">Submitted</dt>
                    <dd class="text-right text-[#d5c4a1]">{formatTimestamp(submission.submittedAt)}</dd>
                  </div>
                </dl>
                <div class="flex gap-4 items-center mt-3 text-xs">
                  <span class="flex gap-1.5 items-center text-[#a89984]">
                    1w
                    <span class={`inline-flex h-6 w-6 items-center justify-center rounded border text-xs ${submission.twoWeeksConfirmed ? 'border-[#8ec07c] bg-[#427b58] text-[#fbf1c7]' : 'border-[#665c54] text-[#ebdbb2]'}`}>
                      {#if submission.twoWeeksConfirmed}✓{/if}
                    </span>
                  </span>
                  <span class="flex gap-1.5 items-center text-[#a89984]">
                    1d
                    <span class={`inline-flex h-6 w-6 items-center justify-center rounded border text-xs ${submission.twoDaysConfirmed ? 'border-[#8ec07c] bg-[#427b58] text-[#fbf1c7]' : 'border-[#665c54] text-[#ebdbb2]'}`}>
                      {#if submission.twoDaysConfirmed}✓{/if}
                    </span>
                  </span>
                </div>
                <div class="flex flex-col gap-2 items-start mt-3">
                  {#if pendingDeleteId === submission.id}
                    <div class="flex gap-1.5 items-center">
                      <button
                        type="button"
                        on:click={() => deleteSubmission(submission)}
                        disabled={isDeletingSubmission}
                        class="inline-flex justify-center items-center py-1.5 px-3 text-xs font-semibold tracking-wide uppercase rounded-lg border transition disabled:opacity-60 disabled:cursor-not-allowed border-[#fb4934]/70 bg-[#9d0006]/35 text-[#fb4934]"
                      >
                        {isDeletingSubmission ? 'Removing...' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        on:click={() => pendingDeleteId = null}
                        class="inline-flex justify-center items-center py-1.5 px-3 text-xs font-semibold tracking-wide uppercase rounded-lg border transition border-[#665c54] text-[#a89984] hover:text-[#ebdbb2]"
                      >
                        Cancel
                      </button>
                    </div>
                  {:else}
                    <button
                      type="button"
                      on:click={() => pendingDeleteId = submission.id}
                      class="inline-flex justify-center items-center py-1.5 px-3 text-xs font-semibold tracking-wide uppercase rounded-lg border transition border-[#fb4934]/70 bg-[#9d0006]/20 text-[#fb4934] hover:bg-[#9d0006]/35"
                    >
                      Remove
                    </button>
                  {/if}
                  {#if submission.whyParticipate}
                    <details class="text-left">
                      <summary class="text-xs cursor-pointer text-[#83a598] hover:text-[#8ec07c]">Why →</summary>
                      <p class="p-2 mt-1 w-56 text-xs italic rounded-lg border border-[#504945] bg-[#282828] text-[#d5c4a1]">"{submission.whyParticipate}"</p>
                    </details>
                  {/if}
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </section>

      {#if loadError}
        <p class="mt-4 text-sm text-[#fb4934]">{loadError}</p>
      {/if}

      <section class="mt-8 rounded-2xl border border-[#504945] bg-[#1d2021]/70 p-4">
        <h2 class="font-['Space_Grotesk',_ui-sans-serif,_sans-serif] text-2xl font-bold text-[#fbf1c7]">Shirt Sizes</h2>
        <p class="mt-1 text-sm text-[#a89984]">Shirt size totals across all confirmed attendees.</p>
        {#if submissions.length === 0}
          <p class="mt-4 rounded-xl border border-[#665c54] bg-[#1d2021]/80 px-4 py-3 text-[#d5c4a1]">No attendees yet.</p>
        {:else if shirtTally.length === 0}
          <p class="mt-4 rounded-xl border border-[#665c54] bg-[#1d2021]/80 px-4 py-3 text-[#d5c4a1]">No shirt sizes recorded yet.</p>
        {:else}
          <div class="mt-4 flex flex-wrap gap-3">
            {#each shirtTally as entry}
              <div class="flex flex-col items-center rounded-xl border border-[#504945] bg-[#282828]/80 px-5 py-3">
                <span class="text-lg font-bold text-[#fbf1c7]">{entry.size}</span>
                <span class="mt-0.5 text-2xl font-bold text-[#fabd2f]">{entry.count}</span>
              </div>
            {/each}
            <div class="flex flex-col items-center rounded-xl border border-[#504945] bg-[#282828]/40 px-5 py-3">
              <span class="text-lg font-bold text-[#a89984]">Total</span>
              <span class="mt-0.5 text-2xl font-bold text-[#a89984]">{shirtTally.reduce((sum, e) => sum + e.count, 0)}</span>
            </div>
          </div>
        {/if}
      </section>

      <section class="p-4 mt-8 rounded-2xl border border-[#504945] bg-[#1d2021]/70">
        <h2 class="font-['Space_Grotesk',_ui-sans-serif,_sans-serif] text-2xl font-bold text-[#fbf1c7]">Pending Approval</h2>
        <p class="mt-1 text-sm text-[#a89984]">Verified applications awaiting organizer review. Click Approve to move someone into Attendees.</p>

        {#if approveError}
          <p class="mt-3 text-sm text-[#fb4934]">{approveError}</p>
        {/if}

        {#if waitlist.length === 0}
          <p class="py-3 px-4 mt-4 rounded-xl border border-[#665c54] bg-[#1d2021]/80 text-[#d5c4a1]">No pending applications.</p>
        {:else}
          <div class="mt-4 space-y-3">
            {#each waitlist as entry, index}
              <div class="p-4 rounded-2xl border border-[#504945] bg-[#282828]/60">
                <div class="flex flex-wrap gap-3 justify-between items-start">
                  <div>
                    <p class="font-semibold text-[#fbf1c7]">{index + 1}. {entry.fullName}{#if entry.role === 'helper'}<span class="ml-2 inline-flex items-center rounded-full border border-[#b16286]/60 bg-[#b16286]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#d3869b]">Helper</span>{/if}</p>
                    <p class="text-sm text-[#a89984]">{entry.email}</p>
                    <p class="mt-1 text-xs text-[#665c54]">{entry.gradeLevel}{entry.major ? ` · ${entry.major}` : ''} · Applied {formatTimestamp(entry.joinedAt)}</p>
                    <p class="mt-1 text-xs text-[#a89984]">Shirt: {entry.shirtSize || '—'} · Dietary: {entry.dietaryRestrictions || '—'}</p>
                    {#if entry.teammates && formatTeammates(entry.teammates) !== 'Solo'}
                      <p class="mt-1 text-xs text-[#a89984]">Teammates: {formatTeammates(entry.teammates)}</p>
                    {/if}
                  </div>
                  <div class="flex items-center gap-2">
                    {#if pendingDenyId === entry.id}
                      <span class="text-sm text-[#fabd2f]">Deny this applicant?</span>
                      <button
                        type="button"
                        on:click={() => denyEntry(entry)}
                        class="inline-flex items-center justify-center rounded-xl border border-[#fb4934]/70 bg-[#9d0006]/35 px-4 py-2 text-sm font-bold text-[#fb4934] transition hover:bg-[#9d0006]/50"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        on:click={() => pendingDenyId = null}
                        class="inline-flex items-center justify-center rounded-xl border border-[#665c54] bg-[#282828] px-4 py-2 text-sm font-semibold text-[#a89984] transition hover:text-[#ebdbb2]"
                      >
                        Cancel
                      </button>
                    {:else}
                      <button
                        type="button"
                        on:click={() => approveEntry(entry)}
                        class="inline-flex items-center justify-center rounded-xl bg-[#458588] px-4 py-2 text-sm font-bold text-[#1d2021] transition hover:bg-[#83a598]"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        on:click={() => pendingDenyId = entry.id}
                        class="inline-flex items-center justify-center rounded-xl border border-[#fb4934]/70 bg-[#9d0006]/20 px-4 py-2 text-sm font-bold text-[#fb4934] transition hover:bg-[#9d0006]/35"
                      >
                        Deny
                      </button>
                    {/if}
                  </div>
                </div>
                {#if entry.whyParticipate}
                  <p class="py-2 px-3 mt-3 text-sm italic rounded-xl border border-[#504945] bg-[#1d2021]/60 text-[#d5c4a1]">"{entry.whyParticipate}"</p>
                {/if}
              </div>
            {/each}
          </div>
        {/if}
      </section>

      <section class="p-4 mt-8 rounded-2xl border border-[#504945] bg-[#1d2021]/70">
        <h2 class="font-['Space_Grotesk',_ui-sans-serif,_sans-serif] text-2xl font-bold text-[#fbf1c7]">Unverified</h2>
        <p class="mt-1 text-sm text-[#a89984]">People who signed up but have not verified their email yet.</p>

        {#if unverified.length === 0}
          <p class="py-3 px-4 mt-4 rounded-xl border border-[#665c54] bg-[#1d2021]/80 text-[#d5c4a1]">No unverified signups.</p>
        {:else}
          <div class="hidden overflow-x-auto mt-4 rounded-2xl border md:block border-[#504945]">
            <table class="min-w-full text-sm text-left bg-[#1d2021]/80">
              <thead class="bg-[#3c3836] text-[#fbf1c7]">
                <tr>
                  <th class="py-3 px-4">Name</th>
                  <th class="py-3 px-4">Email</th>
                  <th class="py-3 px-4">Major</th>
                  <th class="py-3 px-4">Level</th>
                  <th class="py-3 px-4">Dietary</th>
                  <th class="py-3 px-4">Teammates</th>
                  <th class="py-3 px-4">Created</th>
                  <th class="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {#each unverified as entry}
                  <tr class="border-t border-[#504945] align-top text-[#d5c4a1]">
                    <td class="py-3 px-4">{entry.fullName}{#if entry.role === 'helper'}<span class="ml-2 inline-flex items-center rounded-full border border-[#b16286]/60 bg-[#b16286]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#d3869b]">Helper</span>{/if}</td>
                    <td class="py-3 px-4">{entry.email}</td>
                    <td class="py-3 px-4">{entry.major || '—'}</td>
                    <td class="py-3 px-4">{entry.gradeLevel || '—'}</td>
                    <td class="py-3 px-4">{entry.dietaryRestrictions || '—'}</td>
                    <td class="py-3 px-4">{formatTeammates(entry.teammates)}</td>
                    <td class="py-3 px-4 whitespace-nowrap">{formatTimestamp(entry.createdAt)}</td>
                    <td class="py-3 px-4 text-right">
                      {#if pendingDeleteUnverifiedId === entry.id}
                        <div class="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            on:click={() => deleteUnverified(entry)}
                            class="inline-flex items-center justify-center rounded-lg border border-[#fb4934]/70 bg-[#9d0006]/35 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-[#fb4934] transition"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            on:click={() => pendingDeleteUnverifiedId = null}
                            class="inline-flex items-center justify-center rounded-lg border border-[#665c54] px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-[#a89984] transition hover:text-[#ebdbb2]"
                          >
                            Cancel
                          </button>
                        </div>
                      {:else}
                        <button
                          type="button"
                          on:click={() => pendingDeleteUnverifiedId = entry.id}
                          class="inline-flex items-center justify-center rounded-lg border border-[#fb4934]/70 bg-[#9d0006]/20 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-[#fb4934] transition hover:bg-[#9d0006]/35"
                        >
                          Remove
                        </button>
                      {/if}
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>

          <div class="mt-4 space-y-3 md:hidden">
            {#each unverified as entry}
              <div class="p-4 rounded-2xl border border-[#504945] bg-[#282828]/60">
                <p class="font-semibold text-[#fbf1c7]">{entry.fullName}{#if entry.role === 'helper'}<span class="ml-2 inline-flex items-center rounded-full border border-[#b16286]/60 bg-[#b16286]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#d3869b]">Helper</span>{/if}</p>
                <p class="text-sm text-[#a89984]">{entry.email}</p>
                <dl class="mt-3 space-y-1.5 text-xs">
                  <div class="flex gap-3 justify-between">
                    <dt class="text-[#a89984]">Major</dt>
                    <dd class="text-right text-[#d5c4a1]">{entry.major || '—'}</dd>
                  </div>
                  <div class="flex gap-3 justify-between">
                    <dt class="text-[#a89984]">Level</dt>
                    <dd class="text-right text-[#d5c4a1]">{entry.gradeLevel || '—'}</dd>
                  </div>
                  <div class="flex gap-3 justify-between">
                    <dt class="text-[#a89984]">Dietary</dt>
                    <dd class="text-right text-[#d5c4a1]">{entry.dietaryRestrictions || '—'}</dd>
                  </div>
                  <div class="flex gap-3 justify-between">
                    <dt class="text-[#a89984]">Teammates</dt>
                    <dd class="text-right text-[#d5c4a1]">{formatTeammates(entry.teammates)}</dd>
                  </div>
                  <div class="flex gap-3 justify-between">
                    <dt class="text-[#a89984]">Created</dt>
                    <dd class="text-right text-[#d5c4a1]">{formatTimestamp(entry.createdAt)}</dd>
                  </div>
                </dl>
              </div>
            {/each}
          </div>
        {/if}
      </section>
    {/if}
  </section>
</Layout>
