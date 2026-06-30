<script>
  import { onMount } from 'svelte'
  import { supabase } from './lib/supabase.js'
  import { authedFetch, API_URL } from './lib/api.js'
  import Layout from './lib/Layout.svelte'
  import OrganizerLogin from './lib/organizer/OrganizerLogin.svelte'
  import StatsCards from './lib/organizer/StatsCards.svelte'
  import DietarySummary from './lib/organizer/DietarySummary.svelte'
  import RegistrationLimit from './lib/organizer/RegistrationLimit.svelte'
  import ScheduleEditor from './lib/organizer/ScheduleEditor.svelte'
  import TeamGenerator from './lib/organizer/TeamGenerator.svelte'
  import GalleryManager from './lib/organizer/GalleryManager.svelte'

  let email = ''
  let password = ''
  let isUnlocked = false
  let isCheckingAuth = true
  let authError = ''
  let accessDenied = false
  let loadFailed = false
  let dashboardError = ''
  let isSigningIn = false
  let organizerRole = null
  $: isAdmin = organizerRole === 'administrator'
  let submissionsCount = 0
  let waitlistCount = 0
  let submissions = []
  let maxSignups = null
  let maxSignupsInput = ''
  let settingsMessage = ''
  let settingsError = ''
  let isSavingSettings = false
  let scheduleItems = []
  let scheduleSaveMessage = ''
  let scheduleSaveError = ''
  let isSavingSchedule = false
  let dragIndex = null
  let teamSize = 5
  let useDynamicTeamSizes = true
  let generatedGroups = []
  let generatorMessage = ''
  let generatorError = ''
  let galleryImages = []
  let galleryUploadError = ''
  let isUploadingGallery = false
  let galleryDeleteError = ''
  let galleryRenameError = ''
  let editingGalleryName = null
  let editingGalleryValue = ''
  let isSavingGalleryName = false
  let pendingGalleryDelete = null
  let isDeletingGallery = false
  let isGeneratingTeams = false

  function normalizeDietaryValue(value) {
    return String(value ?? '').trim()
  }

  function buildDietarySummary(items) {
    const counts = new Map()

    items
      .map((item) => normalizeDietaryValue(item?.dietaryRestrictions))
      .filter((value) => value.length > 0)
      .forEach((value) => {
        counts.set(value, (counts.get(value) ?? 0) + 1)
      })

    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([label, count]) => ({ label, count }))
  }

  const SHIRT_SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL']

  $: dietarySummary = buildDietarySummary(submissions)
  $: dietaryResponsesCount = dietarySummary.reduce((total, item) => total + item.count, 0)
  $: helpersCount = submissions.filter((item) => item?.role === 'helper').length

  $: shirtSummary = SHIRT_SIZE_ORDER
    .map((size) => ({ size, count: submissions.filter((s) => s.shirtSize === size).length }))
    .filter((entry) => entry.count > 0)
  $: shirtTotal = shirtSummary.reduce((sum, e) => sum + e.count, 0)

  async function loadDashboard() {
    dashboardError = ''

    // Auth gate first: is this user an organizer at all?
    let meResponse
    try {
      meResponse = await authedFetch('/api/organizers/me')
    } catch {
      return 'error'
    }
    if (meResponse.status === 401) return 'unauthenticated'
    if (meResponse.status === 403) return 'forbidden'
    if (!meResponse.ok) return 'error'

    const meData = await meResponse.json()
    organizerRole = meData.role ?? null

    // Load each panel independently so one failing request degrades only that panel
    // instead of dumping the organizer back to the login screen.
    const failedPanels = []

    try {
      const response = await authedFetch('/api/submissions')
      if (!response.ok) throw new Error()
      const data = await response.json()
      submissions = Array.isArray(data.submissions) ? data.submissions : []
      submissionsCount = Number.isInteger(data.total) ? data.total : submissions.length
    } catch {
      submissions = []
      submissionsCount = 0
      failedPanels.push('registrations')
    }

    try {
      const response = await authedFetch('/api/waitlist')
      if (!response.ok) throw new Error()
      const data = await response.json()
      waitlistCount = Number.isInteger(data.total) ? data.total : (Array.isArray(data.waitlist) ? data.waitlist.length : 0)
    } catch {
      waitlistCount = 0
      failedPanels.push('pending approvals')
    }

    try {
      const response = await authedFetch('/api/schedule')
      if (!response.ok) throw new Error()
      const data = await response.json()
      scheduleItems = Array.isArray(data.schedule)
        ? data.schedule.map((item) => ({
            id: item.id,
            day: item.day || 'Day 1',
            time: item.time,
            title: item.title,
            details: item.details,
            isEditing: false,
          }))
        : []
    } catch {
      scheduleItems = []
      failedPanels.push('schedule')
    }

    try {
      const response = await authedFetch('/api/organizers/settings')
      if (!response.ok) throw new Error()
      const data = await response.json()
      maxSignups = Number.isInteger(data.maxSignups) && data.maxSignups > 0 ? data.maxSignups : null
      maxSignupsInput = maxSignups === null ? '' : String(maxSignups)
    } catch {
      failedPanels.push('registration limit')
    }

    try {
      const response = await authedFetch('/api/organizers/generated-teams')
      if (!response.ok) throw new Error()
      const data = await response.json()
      const persistedTeams = data.generatedTeams
      generatedGroups = Array.isArray(persistedTeams?.groups) ? persistedTeams.groups : []
      if (Number.isInteger(persistedTeams?.teamSize) && persistedTeams.teamSize >= 2) {
        teamSize = persistedTeams.teamSize
      }
      if (typeof persistedTeams?.useDynamicTeamSizes === 'boolean') {
        useDynamicTeamSizes = persistedTeams.useDynamicTeamSizes
      }
      generatorMessage = generatedGroups.length > 0 ? 'Loaded previously generated teams.' : ''
      generatorError = ''
    } catch {
      failedPanels.push('saved teams')
    }

    // Gallery is a public endpoint and already tolerant of failure.
    try {
      const galleryResponse = await fetch(`${API_URL}/api/gallery`)
      if (galleryResponse.ok) {
        const galleryData = await galleryResponse.json()
        galleryImages = Array.isArray(galleryData.images) ? galleryData.images : []
      }
    } catch {
      // gallery stays empty
    }

    if (failedPanels.length > 0) {
      dashboardError = `Some panels could not be loaded (${failedPanels.join(', ')}). Try refreshing.`
    }

    return 'ok'
  }

  async function saveSignupSettings() {
    settingsMessage = ''
    settingsError = ''
    isSavingSettings = true

    const trimmed = String(maxSignupsInput).trim()
    const payload = {
      maxSignups: trimmed === '' ? null : Number(trimmed),
    }

    if (trimmed !== '' && (!Number.isInteger(payload.maxSignups) || payload.maxSignups < 1)) {
      settingsError = 'Max registrations must be a positive integer or empty for unlimited.'
      isSavingSettings = false
      return
    }

    try {
      const response = await authedFetch('/api/organizers/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await response.json()

      if (!response.ok) {
        settingsError = data.error ?? 'Could not save registration settings.'
        return
      }

      maxSignups = data.maxSignups === null ? null : Number(data.maxSignups)
      maxSignupsInput = maxSignups === null ? '' : String(maxSignups)
      if (Number.isInteger(data.submissionsCount)) {
        submissionsCount = data.submissionsCount
      }
      if (Number.isInteger(data.waitlistCount)) {
        waitlistCount = data.waitlistCount
      }

      // Capacity reconciliation may have demoted attendees to the waitlist. Refresh the
      // submissions list so the dietary summary and helper count (both derived from it) stay
      // consistent with the updated attendee count instead of going stale until a reload.
      if (Number.isInteger(data.demotedCount) && data.demotedCount > 0) {
        try {
          const subsResponse = await authedFetch('/api/submissions')
          if (subsResponse.ok) {
            const subsData = await subsResponse.json()
            submissions = Array.isArray(subsData.submissions) ? subsData.submissions : submissions
            if (Number.isInteger(subsData.total)) submissionsCount = subsData.total
          }
        } catch {
          // Keep the existing list; the headline counts were already updated above.
        }
      }

      const movementText =
        Number.isInteger(data.demotedCount) && data.demotedCount > 0
          ? ` (${data.demotedCount} moved to pending approval)`
          : ''

      settingsMessage =
        maxSignups === null
          ? `Registration limit removed (unlimited).${movementText}`
          : `Max registrations set to ${maxSignups}.${movementText}`
    } catch {
      settingsError = 'Could not save registration settings.'
    } finally {
      isSavingSettings = false
    }
  }

  function normalizeName(value) {
    return String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
  }

  function buildGroupsDynamic(participants, preferences, maxTeamSize) {
    const adjacency = new Map(participants.map((participant) => [participant.id, new Set()]))
    for (const participant of participants) {
      for (const preferredId of preferences.get(participant.id) ?? []) {
        adjacency.get(participant.id)?.add(preferredId)
        adjacency.get(preferredId)?.add(participant.id)
      }
    }

    const remainingForComponents = new Set(participants.map((participant) => participant.id))
    const components = []

    while (remainingForComponents.size > 0) {
      const seedId = remainingForComponents.values().next().value
      const stack = [seedId]
      const component = []
      remainingForComponents.delete(seedId)

      while (stack.length > 0) {
        const current = stack.pop()
        component.push(current)
        for (const neighbor of adjacency.get(current) ?? []) {
          if (remainingForComponents.has(neighbor)) {
            remainingForComponents.delete(neighbor)
            stack.push(neighbor)
          }
        }
      }

      components.push(component)
    }

    const units = []
    for (const component of components) {
      if (component.length <= maxTeamSize) {
        units.push(component)
        continue
      }

      const sorted = [...component].sort(
        (a, b) => (preferences.get(b)?.size ?? 0) - (preferences.get(a)?.size ?? 0),
      )
      for (let index = 0; index < sorted.length; index += maxTeamSize) {
        units.push(sorted.slice(index, index + maxTeamSize))
      }
    }

    units.sort((a, b) => b.length - a.length)
    const groups = []

    for (const unit of units) {
      let bestGroupIndex = -1
      let bestRemaining = Number.POSITIVE_INFINITY

      for (let groupIndex = 0; groupIndex < groups.length; groupIndex += 1) {
        const group = groups[groupIndex]
        const remainingSlots = maxTeamSize - group.length
        if (remainingSlots >= unit.length && remainingSlots - unit.length < bestRemaining) {
          bestRemaining = remainingSlots - unit.length
          bestGroupIndex = groupIndex
        }
      }

      if (bestGroupIndex === -1) {
        groups.push([...unit])
      } else {
        groups[bestGroupIndex].push(...unit)
      }
    }

    return groups
  }

  function buildGroupsStrict(participants, preferences, teamSizeTarget) {
    const unassigned = new Set(participants.map((participant) => participant.id))
    const groups = []

    function preferenceCountWithinUnassigned(id) {
      let count = 0
      for (const preferredId of preferences.get(id) ?? []) {
        if (unassigned.has(preferredId)) {
          count += 1
        }
      }
      return count
    }

    function relationScore(candidateId, groupIds) {
      let score = 0
      for (const memberId of groupIds) {
        if (preferences.get(memberId)?.has(candidateId)) {
          score += 2
        }
        if (preferences.get(candidateId)?.has(memberId)) {
          score += 3
        }
      }
      return score
    }

    while (unassigned.size > 0) {
      const candidates = Array.from(unassigned)
      let seedId = candidates[0]
      let seedScore = -1
      for (const candidateId of candidates) {
        const score = preferenceCountWithinUnassigned(candidateId)
        if (score > seedScore) {
          seedScore = score
          seedId = candidateId
        }
      }

      const groupIds = [seedId]
      unassigned.delete(seedId)

      while (groupIds.length < teamSizeTarget && unassigned.size > 0) {
        const remaining = Array.from(unassigned)
        let bestCandidate = null
        let bestScore = -1

        for (const candidateId of remaining) {
          const score = relationScore(candidateId, groupIds)
          if (score > bestScore) {
            bestScore = score
            bestCandidate = candidateId
          }
        }

        if (bestCandidate === null || bestScore <= 0) {
          break
        }

        groupIds.push(bestCandidate)
        unassigned.delete(bestCandidate)
      }

      while (groupIds.length < teamSizeTarget && unassigned.size > 0) {
        const remaining = Array.from(unassigned)
        const randomIndex = Math.floor(Math.random() * remaining.length)
        const randomId = remaining[randomIndex]
        groupIds.push(randomId)
        unassigned.delete(randomId)
      }

      groups.push(groupIds)
    }

    return groups
  }

  async function persistGeneratedTeams() {
    const payload = {
      generatedTeams: {
        groups: generatedGroups,
        teamSize: Number(teamSize),
        useDynamicTeamSizes,
      },
    }

    const response = await authedFetch('/api/organizers/generated-teams', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    if (!response.ok) {
      throw new Error('Could not persist generated teams')
    }
  }

  async function generateTeams() {
    isGeneratingTeams = true
    try {
      generatorError = ''
      if (submissions.length === 0) {
        generatedGroups = []
        generatorMessage = 'No registrations available for team generation.'
        return
      }

      const normalizedTeamSize = Number(teamSize)
      if (!Number.isInteger(normalizedTeamSize) || normalizedTeamSize < 2) {
        generatorMessage = 'Team size must be at least 2.'
        return
      }

      const participants = submissions.map((submission) => ({
        id: submission.id,
        fullName: submission.fullName,
        email: String(submission.email ?? '').toLowerCase(),
        teammates: Array.isArray(submission.teammates) ? submission.teammates : [],
      }))

      const byId = new Map(participants.map((participant) => [participant.id, participant]))
      const nameToIds = new Map()
      const emailToId = new Map()
      for (const participant of participants) {
        const key = normalizeName(participant.fullName)
        const existing = nameToIds.get(key) ?? []
        existing.push(participant.id)
        nameToIds.set(key, existing)
        if (participant.email) {
          emailToId.set(participant.email, participant.id)
        }
      }

      const preferences = new Map()
      for (const participant of participants) {
        const preferred = new Set()
        for (const teammate of participant.teammates) {
          const teammateName =
            typeof teammate === 'string' ? teammate : String(teammate?.name ?? '')
          const teammateEmail =
            typeof teammate === 'string' ? '' : String(teammate?.email ?? '').toLowerCase()

          let matchedByEmail = false
          if (teammateEmail) {
            const teammateId = emailToId.get(teammateEmail)
            if (teammateId && teammateId !== participant.id) {
              preferred.add(teammateId)
              matchedByEmail = true
            }
          }

          if (!matchedByEmail && teammateName) {
            const teammateIds = nameToIds.get(normalizeName(teammateName)) ?? []
            for (const teammateId of teammateIds) {
              if (teammateId !== participant.id) {
                preferred.add(teammateId)
              }
            }
          }
        }
        preferences.set(participant.id, preferred)
      }

      const groups = useDynamicTeamSizes
        ? buildGroupsDynamic(participants, preferences, normalizedTeamSize)
        : buildGroupsStrict(participants, preferences, normalizedTeamSize)

      const participantGroup = new Map()
      groups.forEach((group, groupIndex) => {
        group.forEach((id) => participantGroup.set(id, groupIndex))
      })

      let requested = 0
      let matchedAll = 0
      for (const participant of participants) {
        const preferred = Array.from(preferences.get(participant.id) ?? [])
        if (preferred.length === 0) {
          continue
        }

        requested += 1
        const groupIndex = participantGroup.get(participant.id)
        const hasAllPreferred = preferred.every((preferredId) => participantGroup.get(preferredId) === groupIndex)
        if (hasAllPreferred) {
          matchedAll += 1
        }
      }

      generatedGroups = groups.map((group, index) => ({
        name: `Group ${index + 1}`,
        members: group.map((id) => byId.get(id)?.fullName ?? 'Unknown'),
      }))

      generatorMessage =
        requested > 0
          ? `Matched ${matchedAll} of ${requested} participants with all requested teammates.${
              useDynamicTeamSizes ? ' Dynamic size mode enabled.' : ''
            }`
          : 'Generated teams. No teammate requests were found in registrations.'

      try {
        await persistGeneratedTeams()
      } catch {
        generatorError = 'Teams were generated but could not be saved for persistence.'
      }
    } finally {
      isGeneratingTeams = false
    }
  }

  async function refreshGallery() {
    try {
      const response = await fetch(`${API_URL}/api/gallery`)
      if (response.ok) {
        const data = await response.json()
        galleryImages = Array.isArray(data.images) ? data.images : []
      }
    } catch (err) {
      console.error('Failed to refresh gallery', err)
    }
  }

  async function uploadGalleryImage(event) {
    const file = event.target.files?.[0]
    if (!file) return
    event.target.value = ''

    galleryUploadError = ''
    isUploadingGallery = true

    try {
      const formData = new FormData()
      formData.append('image', file)

      const response = await authedFetch('/api/gallery', { method: 'POST', body: formData })
      const data = await response.json()

      if (!response.ok) {
        galleryUploadError = data.error ?? 'Upload failed.'
        return
      }

      galleryImages = [...galleryImages, data]
      await refreshGallery()
    } catch {
      galleryUploadError = 'Upload failed.'
    } finally {
      isUploadingGallery = false
    }
  }

  function startEditingGalleryName(image) {
    editingGalleryName = image.name
    editingGalleryValue = image.displayName
  }

  async function saveGalleryName(image) {
    if (isSavingGalleryName) {
      // A previous rename is still saving. Don't silently drop this one or fire a concurrent
      // PATCH; ask the user to retry once the in-flight save settles.
      galleryRenameError = 'A rename is still saving. Please try again in a moment.'
      return
    }
    galleryRenameError = ''

    const trimmed = editingGalleryValue.trim()
    if (!trimmed || trimmed === image.displayName) {
      editingGalleryName = null
      return
    }

    isSavingGalleryName = true
    try {
      const response = await authedFetch(`/api/gallery/${encodeURIComponent(image.name)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: trimmed }),
      })

      if (!response.ok) {
        let data = {}
        try {
          data = await response.json()
        } catch {
          // response body was not JSON
        }
        galleryRenameError = data.error ?? 'Could not rename image.'
        return
      }

      galleryImages = galleryImages.map((img) =>
        img.name === image.name ? { ...img, displayName: trimmed } : img,
      )
      await refreshGallery()
    } catch {
      galleryRenameError = 'Could not rename image.'
    } finally {
      // Only close the editor we were saving, not a different image's editor
      // the user may have opened while this PATCH was in flight.
      if (editingGalleryName === image.name) editingGalleryName = null
      isSavingGalleryName = false
    }
  }

  async function deleteGalleryImage(image) {
    galleryDeleteError = ''
    isDeletingGallery = true

    try {
      const response = await authedFetch(`/api/gallery/${encodeURIComponent(image.name)}`, { method: 'DELETE' })

      if (!response.ok) {
        const data = await response.json()
        galleryDeleteError = data.error ?? 'Delete failed.'
        return
      }

      galleryImages = galleryImages.filter((img) => img.name !== image.name)
      await refreshGallery()
    } catch {
      galleryDeleteError = 'Delete failed.'
    } finally {
      isDeletingGallery = false
      pendingGalleryDelete = null
    }
  }

  async function initialiseDashboard() {
    loadFailed = false
    isCheckingAuth = true
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        isUnlocked = false
        return
      }

      const result = await loadDashboard()
      if (result === 'forbidden') {
        accessDenied = true
        isUnlocked = false
      } else if (result === 'ok') {
        isUnlocked = true
      } else if (result === 'error') {
        // Valid session but the backend failed to load (network / 5xx). Don't masquerade as
        // logged-out; surface a retry banner instead of the sign-in form.
        loadFailed = true
        isUnlocked = false
      } else {
        // 'unauthenticated' -> genuinely needs sign-in
        isUnlocked = false
      }
    } finally {
      isCheckingAuth = false
    }
  }

  onMount(() => {
    initialiseDashboard()
  })

  async function signIn(event) {
    event.preventDefault()
    authError = ''
    accessDenied = false
    isSigningIn = true

    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        authError = error.message
        return
      }

      const result = await loadDashboard()
      if (result === 'forbidden') {
        accessDenied = true
        return
      }
      if (result !== 'ok') {
        authError = 'Unable to load organizer data. Please try again.'
        return
      }

      isUnlocked = true
    } finally {
      isSigningIn = false
    }
  }

  async function signOut() {
    await supabase.auth.signOut()
    isUnlocked = false
    accessDenied = false
    email = ''
    password = ''

    // Reset all dashboard state so a later, different sign-in shows no stale data.
    organizerRole = null
    submissions = []
    submissionsCount = 0
    waitlistCount = 0
    maxSignups = null
    maxSignupsInput = ''
    scheduleItems = []
    generatedGroups = []
    galleryImages = []
    dashboardError = ''
    settingsMessage = ''
    settingsError = ''
    scheduleSaveMessage = ''
    scheduleSaveError = ''
    generatorMessage = ''
    generatorError = ''
    galleryUploadError = ''
    galleryDeleteError = ''
    galleryRenameError = ''
    editingGalleryName = null
    editingGalleryValue = ''
    pendingGalleryDelete = null
    isGeneratingTeams = false
    teamSize = 5
    useDynamicTeamSizes = true
    authError = ''
  }

  function toggleEdit(index) {
    scheduleItems = scheduleItems.map((item, i) => (i === index ? { ...item, isEditing: !item.isEditing } : item))
  }

  function updateScheduleField(index, field, value) {
    scheduleItems = scheduleItems.map((item, i) => (i === index ? { ...item, [field]: value } : item))
  }

  function handleDragStart(index) {
    dragIndex = index
  }

  function handleDrop(targetIndex) {
    if (dragIndex === null || dragIndex === targetIndex) {
      dragIndex = null
      return
    }

    const next = [...scheduleItems]
    const [moved] = next.splice(dragIndex, 1)
    next.splice(targetIndex, 0, moved)
    scheduleItems = next
    dragIndex = null
  }

  function addScheduleItem() {
    scheduleItems = [
      ...scheduleItems,
      {
        id: `new-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        day: 'Day 1',
        time: '9:00 AM',
        title: 'New Schedule Item',
        details: 'Add details for this schedule item.',
        isEditing: true,
      },
    ]
    scheduleSaveMessage = ''
    scheduleSaveError = ''
  }

  function removeScheduleItem(index) {
    scheduleItems = scheduleItems.filter((_, itemIndex) => itemIndex !== index)
    scheduleSaveMessage = ''
    scheduleSaveError = ''
  }

  async function saveSchedule() {
    scheduleSaveError = ''
    scheduleSaveMessage = ''

    const hasInvalid = scheduleItems.some(
      (item) => !item.day.trim() || !item.time.trim() || !item.title.trim() || !item.details.trim(),
    )
    if (hasInvalid) {
      scheduleSaveError = 'Each schedule item must include day, time, title, and description.'
      return
    }

    isSavingSchedule = true

    try {
      const payload = {
        schedule: scheduleItems.map((item) => ({
          day: item.day.trim(),
          time: item.time.trim(),
          title: item.title.trim(),
          details: item.details.trim(),
        })),
      }

      const response = await authedFetch('/api/schedule', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await response.json()
      if (!response.ok) {
        scheduleSaveError = data.error ?? 'Could not save schedule.'
        return
      }

      scheduleItems = data.schedule.map((item) => ({
        id: item.id,
        day: item.day || 'Day 1',
        time: item.time,
        title: item.title,
        details: item.details,
        isEditing: false,
      }))
      scheduleSaveMessage = 'Schedule saved. The website is now updated.'
    } catch {
      scheduleSaveError = 'Could not save schedule.'
    } finally {
      isSavingSchedule = false
    }
  }
</script>

<Layout class="py-10 px-6 md:px-10">
  <section class="relative z-10 p-8 mx-auto w-full max-w-5xl rounded-3xl border shadow-xl md:p-10 border-[#504945] bg-[#32302f]/90 shadow-black/35">
    <div class="flex gap-3 justify-between items-center">
      <h1 class="font-['Space_Grotesk',_ui-sans-serif,_sans-serif] text-3xl font-bold text-[#fbf1c7] md:text-4xl">Organizer Portal</h1>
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
            class="py-1.5 px-3 text-sm font-semibold rounded-lg border transition border-[#665c54] text-[#d5c4a1] hover:border-[#fb4934] hover:text-[#fb4934]"
          >
            Sign Out
          </button>
        {/if}
        <a href="/" class="py-1.5 px-3 text-sm font-semibold rounded-lg border transition border-[#665c54] text-[#d5c4a1] hover:border-[#83a598] hover:text-[#83a598]">Back to Home</a>
      </div>
    </div>

    {#if isCheckingAuth}
      <p class="mt-8 text-sm text-center text-[#a89984]">Loading...</p>
    {:else if !isUnlocked && loadFailed}
      <div class="p-6 mt-8 rounded-2xl border border-[#fb4934]/50 bg-[#9d0006]/15">
        <p class="text-lg font-semibold text-[#fb4934]">Couldn't load the dashboard</p>
        <p class="mt-2 text-sm text-[#d5c4a1]">You're signed in, but the organizer data failed to load. This is usually temporary.</p>
        <button
          type="button"
          on:click={initialiseDashboard}
          class="inline-flex justify-center items-center py-2 px-4 mt-4 text-sm font-semibold rounded-xl border transition border-[#665c54] text-[#d5c4a1] hover:border-[#83a598] hover:text-[#83a598]"
        >
          Retry
        </button>
      </div>
    {:else if !isUnlocked}
      <OrganizerLogin {accessDenied} bind:email bind:password {authError} {isSigningIn} onSignIn={signIn} onSignOut={signOut} />
    {:else}
      <p class="mt-3 text-[#d5c4a1]">Welcome back. Manage registrations and update the home page layout from here.</p>

      {#if dashboardError}
        <p class="py-3 px-4 mt-3 text-sm rounded-xl border border-[#fb4934]/50 bg-[#9d0006]/15 text-[#fb4934]">{dashboardError}</p>
      {/if}

      <StatsCards {submissionsCount} {waitlistCount} {helpersCount} />
      <DietarySummary {dietarySummary} {dietaryResponsesCount} {shirtSummary} {shirtTotal} />
      <RegistrationLimit {isAdmin} {maxSignups} bind:maxSignupsInput {isSavingSettings} {settingsMessage} {settingsError} onSave={saveSignupSettings} />
      <ScheduleEditor {scheduleItems} {isAdmin} {isSavingSchedule} {scheduleSaveMessage} {scheduleSaveError} onToggleEdit={toggleEdit} onUpdateField={updateScheduleField} onDragStart={handleDragStart} onDrop={handleDrop} onAdd={addScheduleItem} onRemove={removeScheduleItem} onSave={saveSchedule} />
      <TeamGenerator bind:teamSize bind:useDynamicTeamSizes {isGeneratingTeams} {generatorMessage} {generatorError} {generatedGroups} onGenerate={generateTeams} />
      <GalleryManager {galleryImages} {isAdmin} {isUploadingGallery} {galleryUploadError} {galleryDeleteError} {galleryRenameError} {isDeletingGallery} bind:editingGalleryName bind:editingGalleryValue bind:pendingGalleryDelete onUpload={uploadGalleryImage} onStartEditing={startEditingGalleryName} onSaveName={saveGalleryName} onDelete={deleteGalleryImage} />
    {/if}
  </section>
</Layout>
