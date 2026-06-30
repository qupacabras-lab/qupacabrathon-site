<script>
  import { onMount, onDestroy } from 'svelte'
  import { API_URL, fetchWithTimeout } from './lib/api.js'
  import Layout from './lib/Layout.svelte'

  const defaultSchedule = [
    { day: 'Day 1', time: '9:00–10:00 AM', title: 'Introduction to Quantum Computing', details: 'Carlos Ortiz Marrero' },
    { day: 'Day 1', time: '10:00–11:00 AM', title: 'Group Work', details: 'Work on the challenge with your team' },
    { day: 'Day 1', time: '11:00 AM–12:00 PM', title: 'Introduction to PennyLane', details: 'Jim Furches' },
    { day: 'Day 1', time: '12:00–2:00 PM', title: 'Lunch', details: 'Break for lunch' },
    { day: 'Day 1', time: '2:00–4:00 PM', title: 'Group Work', details: 'Work on the challenge with your team' },
    { day: 'Day 1', time: '4:00–5:00 PM', title: 'Advanced Topics', details: 'Speaker TBD' },
    { day: 'Day 2', time: '9:00 AM–12:00 PM', title: 'Group Work', details: 'Work on the challenge with your team' },
    { day: 'Day 2', time: '12:00–2:00 PM', title: 'Lunch', details: 'Break for lunch' },
    { day: 'Day 2', time: '2:00–3:00 PM', title: 'Wrap-up and Submissions', details: 'Finalize your work and submit your project' },
    { day: 'Day 2', time: '3:00 PM', title: 'Presentations and Closing Remarks', details: 'Each team shares their final results' },
  ]

  let schedule = defaultSchedule
  $: groupedSchedule = Array.from(
    schedule.reduce((map, item) => {
      const day = item.day || 'Day 1'
      const current = map.get(day) ?? []
      current.push(item)
      map.set(day, current)
      return map
    }, new Map()),
  )

  const organizers = [
    { name: 'Carlos Ortiz Marrero', role: 'Assistant Professor', org: 'Colorado State University' },
    { name: 'Leo Rodolico', role: 'PhD Student', org: 'Colorado State University' },
    { name: 'Jim Furches', role: 'Research Assistant', org: 'Pacific Northwest National Laboratory' },
  ]

  const awards = [
    { name: 'Algorithm Design', description: 'For the most elegant quantum algorithm design: a clear, well-constructed approach to the challenge problem.', accent: '#d79921' },
    { name: 'Benchmarking & Testing', description: 'For the most rigorous testing and benchmarking: characterizing how the algorithm performs under realistic conditions.', accent: '#83a598' },
    { name: 'Hardware Execution', description: 'For the best run on real quantum hardware: executing the algorithm on near-term devices and reporting the results.', accent: '#b16286' },
    { name: 'Explainability', description: 'For the clearest explanation of why the quantum algorithm outperforms classical approaches: making the result accessible and compelling.', accent: '#fabd2f' },
  ]

  const avatarColors = ['#458588', '#b16286', '#d79921', '#689d6a']

  function getInitials(name) {
    return name.split(' ').filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase()
  }

  let galleryImages = []
  let lightboxSrc = null
  let lightboxCaption = ''
  let lastFocused = null

  function openLightbox(img) {
    lastFocused = document.activeElement
    lightboxSrc = img.url
    lightboxCaption = img.displayName
  }

  function closeLightbox() {
    lightboxSrc = null
    lastFocused?.focus?.()
    lastFocused = null
  }

  // Move focus into the lightbox when it opens and trap Tab within it so keyboard users
  // stay on the dialog (Escape closes); focus returns to the gallery trigger on close.
  function trapFocus(node) {
    const selector = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])'
    const focusable = () => Array.from(node.querySelectorAll(selector)).filter((el) => el.offsetParent !== null)
    ;(focusable()[0] ?? node).focus()
    function onKeydown(e) {
      if (e.key !== 'Tab') return
      const els = focusable()
      if (els.length === 0) { e.preventDefault(); return }
      const first = els[0]
      const last = els[els.length - 1]
      const active = document.activeElement
      if (e.shiftKey && (active === first || active === node)) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus() }
    }
    node.addEventListener('keydown', onKeydown)
    return { destroy() { node.removeEventListener('keydown', onKeydown) } }
  }

  let menuOpen = false

  // Pinned to Mountain Daylight Time (UTC-6) so the countdown reaches zero at the same
  // wall-clock moment for every viewer, not in the viewer's local timezone.
  const EVENT_TARGET = new Date('2026-08-22T09:00:00-06:00')
  let now = new Date()
  let countdown = null
  $: {
    const diff = EVENT_TARGET - now
    countdown = diff <= 0 ? null : {
      days: Math.floor(diff / 86400000),
      hours: Math.floor((diff % 86400000) / 3600000),
      minutes: Math.floor((diff % 3600000) / 60000),
      seconds: Math.floor((diff % 60000) / 1000),
    }
  }

  let timerInterval = null

  onMount(async () => {
    timerInterval = setInterval(() => { now = new Date() }, 1000)

    try {
      const response = await fetchWithTimeout(`${API_URL}/api/schedule`)
      if (response.ok) {
        const data = await response.json()
        if (Array.isArray(data.schedule) && data.schedule.length > 0) {
          schedule = data.schedule
        }
      }
    } catch {
      schedule = defaultSchedule
    }

    try {
      const response = await fetchWithTimeout(`${API_URL}/api/gallery`)
      if (response.ok) {
        const data = await response.json()
        galleryImages = Array.isArray(data.images) ? data.images : []
      }
    } catch (err) {
      console.error('Failed to load gallery', err)
    }
  })

  onDestroy(() => {
    clearInterval(timerInterval)
  })
</script>

<svelte:window
  on:scroll={() => { menuOpen = false }}
  on:keydown={(e) => { if (e.key === 'Escape') menuOpen = false }}
/>

<Layout>
  <div id="top" class="relative z-10">

    <!-- STICKY NAV -->
    <header class="sticky top-0 z-40 px-6 pt-5 pb-2 md:px-10">
      <nav class="flex gap-4 justify-between items-center py-3.5 px-5 rounded-2xl border shadow-xl border-[#504945]/80 bg-[#1d2021]/90 shadow-black/35 backdrop-blur">
        <a href="/" aria-label="Homepage" class="flex items-center shrink-0">
          <span class="text-base font-bold tracking-wide font-display text-[#fbf1c7]">Qupacabrathon 2026</span>
        </a>

        <div class="flex gap-3 items-center md:gap-6">
          <div class="hidden gap-6 items-center md:flex">
            <a href="#details" class="text-sm font-medium transition text-[#a89984] hover:text-[#ebdbb2]">Details</a>
            <a href="#schedule" class="text-sm font-medium transition text-[#a89984] hover:text-[#ebdbb2]">Schedule</a>
            <a href="#prizes" class="text-sm font-medium transition text-[#a89984] hover:text-[#ebdbb2]">Awards</a>
            {#if galleryImages.length > 0}
              <a href="#gallery" class="text-sm font-medium transition text-[#a89984] hover:text-[#ebdbb2]">Gallery</a>
            {/if}
            <a href="#organizers" class="text-sm font-medium transition text-[#a89984] hover:text-[#ebdbb2]">Organizers</a>
          </div>
          <a href="/signup" class="hidden justify-center items-center py-2 px-5 text-sm font-bold tracking-wide uppercase rounded-xl transition md:inline-flex bg-[#d79921] text-[#1d2021] hover:bg-[#fabd2f]">Sign Up</a>
          <button
            type="button"
            on:click={() => menuOpen = !menuOpen}
            class="flex justify-center items-center rounded-xl border transition md:hidden size-9 border-[#504945] text-[#a89984] hover:border-[#83a598] hover:text-[#ebdbb2]"
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
          >
            {#if menuOpen}
              <svg class="size-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <line x1="2" y1="2" x2="14" y2="14"/><line x1="14" y1="2" x2="2" y2="14"/>
              </svg>
            {:else}
              <svg class="size-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <line x1="2" y1="4" x2="14" y2="4"/><line x1="2" y1="8" x2="14" y2="8"/><line x1="2" y1="12" x2="14" y2="12"/>
              </svg>
            {/if}
          </button>
        </div>
      </nav>

      {#if menuOpen}
        <div id="mobile-menu" class="py-4 px-5 mt-2 rounded-2xl border shadow-xl md:hidden border-[#504945]/80 bg-[#1d2021]/95 shadow-black/35 backdrop-blur">
          <div class="flex flex-col gap-3">
            <a href="#details" on:click={() => menuOpen = false} class="text-sm font-medium transition text-[#d5c4a1] hover:text-[#ebdbb2]">Details</a>
            <a href="#schedule" on:click={() => menuOpen = false} class="text-sm font-medium transition text-[#d5c4a1] hover:text-[#ebdbb2]">Schedule</a>
            <a href="#prizes" on:click={() => menuOpen = false} class="text-sm font-medium transition text-[#d5c4a1] hover:text-[#ebdbb2]">Awards</a>
            {#if galleryImages.length > 0}
              <a href="#gallery" on:click={() => menuOpen = false} class="text-sm font-medium transition text-[#d5c4a1] hover:text-[#ebdbb2]">Gallery</a>
            {/if}
            <a href="#organizers" on:click={() => menuOpen = false} class="text-sm font-medium transition text-[#d5c4a1] hover:text-[#ebdbb2]">Organizers</a>
            <div class="pt-3 mt-1 border-t border-[#504945]">
              <a href="/signup" on:click={() => menuOpen = false} class="inline-flex justify-center items-center py-2.5 px-5 text-sm font-bold tracking-wide uppercase rounded-xl transition bg-[#d79921] text-[#1d2021] hover:bg-[#fabd2f]">Sign Up</a>
            </div>
          </div>
        </div>
      {/if}
    </header>

    <!-- HERO -->
    <section id="hero" class="px-6 pt-10 pb-12 mx-auto w-full max-w-6xl md:px-10">
      <div class="flex flex-col gap-8 items-center">

        <!-- Title + description alongside logo -->
        <div class="flex flex-col gap-10 w-full md:flex-row md:gap-14 md:items-center">
          <div class="flex flex-col gap-4">
            <h1 class="text-4xl font-semibold tracking-tight md:text-6xl font-display max-w-[35ch] text-balance text-[#fbf1c7] md:max-w-[20ch]">
              A two-day quantum computing hackathon
            </h1>
            <p class="text-base md:text-lg max-w-[52ch] text-pretty text-[#d5c4a1]">
              Qupacabrathon brings students to Colorado State University to design, test, and benchmark a quantum algorithm, run it on real quantum hardware, and explain its advantage over classical algorithms. All experience levels welcome.
            </p>
          </div>
          <div class="self-center shrink-0">                                                                                                                                 
            <img src="/logo.svg" alt="Qupacabrathon logo" class="size-[13.75rem] md:size-80" />
          </div>     
        </div>

        <!-- Date, location, countdown, CTA — full width centered -->
        <div class="flex flex-wrap gap-3 justify-center items-center">
          <span class="inline-flex gap-2 items-center py-1.5 px-4 text-sm font-semibold rounded-full border border-[#fabd2f]/40 bg-[#fabd2f]/10 text-[#fabd2f]">
            <svg class="size-3.5 shrink-0" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3.5 0a.5.5 0 0 1 .5.5V1h8V.5a.5.5 0 0 1 1 0V1h1a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2h1V.5a.5.5 0 0 1 .5-.5ZM1 4v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V4H1Z"/></svg>
            August 22–23, 2026
          </span>
          <span class="inline-flex gap-2 items-center py-1.5 px-4 text-sm font-semibold rounded-full border border-[#83a598]/40 bg-[#83a598]/10 text-[#83a598]">
            <svg class="size-3.5 shrink-0" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 16s6-5.686 6-10A6 6 0 0 0 2 6c0 4.314 6 10 6 10zm0-7a3 3 0 1 1 0-6 3 3 0 0 1 0 6z"/></svg>
            Colorado State University
          </span>
        </div>

        <p class="text-sm font-medium text-[#d5c4a1]">Lory Student Center · Never No Summer Ballroom (387)</p>

        {#if countdown}
          <div class="flex gap-3 md:gap-4">
            {#each [['days', 'Days'], ['hours', 'Hrs'], ['minutes', 'Min'], ['seconds', 'Sec']] as [key, label]}
              <div class="flex flex-col items-center py-3 px-3 rounded-2xl border md:py-4 md:px-4 min-w-[4.5rem] border-[#504945] bg-[#1d2021]/80 md:min-w-[5.5rem]">
                <span class="text-3xl font-bold tabular-nums md:text-4xl font-display text-[#fbf1c7]">{String(countdown[key]).padStart(2, '0')}</span>
                <span class="mt-1 tracking-widest uppercase text-[0.625rem] text-[#a89984]">{label}</span>
              </div>
            {/each}
          </div>
        {:else}
          <span class="inline-flex gap-2 items-center py-2 px-5 text-sm font-bold tracking-wide uppercase rounded-full border border-[#fabd2f]/40 bg-[#fabd2f]/10 text-[#fabd2f]">
            <span class="rounded-full size-2 shrink-0 bg-[#83a598]" aria-hidden="true"></span>
            Happening now
          </span>
        {/if}

        <a href="/signup" class="inline-flex justify-center items-center py-4 px-10 text-base font-bold tracking-wide uppercase rounded-2xl shadow-lg transition hover:-translate-y-0.5 bg-[#d79921] text-[#1d2021] shadow-black/30 hover:bg-[#fabd2f]">
          Sign Up Now
        </a>

      </div>
    </section>

    <!-- EVENT DETAILS -->
    <section id="details" class="px-6 pb-14 mx-auto w-full max-w-6xl md:px-10">
      <div class="p-8 rounded-3xl border shadow-xl md:p-10 border-[#504945] bg-[#32302f]/90 shadow-black/35 backdrop-blur">
        <h2 class="text-3xl font-semibold tracking-tight font-display text-balance text-[#fbf1c7]">Event Details</h2>
        <div class="grid gap-4 mt-6 sm:grid-cols-2">
          <article class="p-5 rounded-2xl border border-[#504945] bg-[#1d2021]/80">
            <p class="text-xs font-bold uppercase tracking-[0.12em] text-[#83a598]">Who can join</p>
            <ul class="mt-2 space-y-1 text-sm text-[#d5c4a1] list-disc ps-5 marker:text-[#83a598]/70">
              <li>Open to <strong class="font-bold text-[#ebdbb2]">currently enrolled students</strong></li>
              <li>Apply <strong class="font-bold text-[#ebdbb2]">solo or in teams of up to 4</strong></li>
              <li>A <strong class="font-bold text-[#ebdbb2]">.edu or .gov email</strong> is required to register</li>
            </ul>
          </article>
          <article class="p-5 rounded-2xl border border-[#504945] bg-[#1d2021]/80">
            <p class="text-xs font-bold uppercase tracking-[0.12em] text-[#83a598]">Recommended background</p>
            <ul class="mt-2 space-y-1 text-sm text-[#d5c4a1] list-disc ps-5 marker:text-[#83a598]/70">
              <li><strong class="font-bold text-[#ebdbb2]">Linear algebra</strong></li>
              <li><strong class="font-bold text-[#ebdbb2]">Basic programming</strong></li>
            </ul>
          </article>
          <article class="p-5 rounded-2xl border border-[#504945] bg-[#1d2021]/80">
            <p class="text-xs font-bold uppercase tracking-[0.12em] text-[#83a598]">Key dates</p>
            <ul class="mt-2 space-y-1 text-sm text-[#d5c4a1] list-disc ps-5 marker:text-[#83a598]/70">
              <li>Applications close <strong class="font-bold text-[#ebdbb2]">August 1, 2026</strong></li>
              <li>Decisions by <strong class="font-bold text-[#ebdbb2]">August 5, 2026</strong></li>
              <li>Event <strong class="font-bold text-[#ebdbb2]">August 22–23, 2026</strong></li>
            </ul>
          </article>
          <article class="p-5 rounded-2xl border border-[#504945] bg-[#1d2021]/80">
            <p class="text-xs font-bold uppercase tracking-[0.12em] text-[#83a598]">Good to know</p>
            <ul class="mt-2 space-y-1 text-sm text-[#d5c4a1] list-disc ps-5 marker:text-[#83a598]/70">
              <li><strong class="font-bold text-[#ebdbb2]">Free</strong> to attend</li>
              <li><strong class="font-bold text-[#ebdbb2]">Lunch provided</strong> both days</li>
              <li>Bring a <strong class="font-bold text-[#ebdbb2]">laptop</strong></li>
            </ul>
          </article>
        </div>
      </div>
    </section>

    <!-- CHALLENGE TRACKS & AWARDS -->
    <section id="prizes" class="px-6 pb-14 mx-auto w-full max-w-6xl md:px-10">
      <div class="p-8 rounded-3xl border shadow-xl md:p-10 border-[#504945] bg-[#32302f]/90 shadow-black/35 backdrop-blur">
        <h2 class="text-3xl font-semibold tracking-tight font-display text-balance text-[#fbf1c7]">Challenge Tracks &amp; Awards</h2>
        <p class="mt-2 text-pretty text-[#d5c4a1]">The challenge runs across four parts: design a quantum algorithm, test and benchmark it, run it on real quantum hardware, and explain its advantage over classical algorithms. Outstanding work on each part is recognized below.</p>

        <div class="grid gap-4 mt-6 sm:grid-cols-2">
          {#each awards as award}
            <article class="p-5 rounded-2xl border border-[#504945] bg-[#1d2021]/80">
              <p class="text-xs font-bold uppercase tracking-[0.12em]" style="color: {award.accent}">Award</p>
              <p class="mt-1 text-base font-bold font-display text-[#fbf1c7]">{award.name}</p>
              <p class="mt-1 text-sm text-pretty text-[#d5c4a1]">{award.description}</p>
            </article>
          {/each}
        </div>
      </div>
    </section>

    <!-- SCHEDULE (TIMELINE) -->
    <section id="schedule" class="px-6 pb-14 mx-auto w-full max-w-6xl md:px-10">
      <div class="p-8 rounded-3xl border shadow-xl md:p-10 border-[#504945] bg-[#32302f]/90 shadow-black/35 backdrop-blur">
        <h2 class="text-3xl font-semibold tracking-tight font-display text-balance text-[#fbf1c7]">Hackathon Schedule</h2>
        <p class="mt-2 text-pretty text-[#d5c4a1]">Two-day agenda for the event.</p>

        <div class="mt-8 space-y-10">
          {#each groupedSchedule as [day, items]}
            <div>
              <h3 class="mb-5 text-xs font-bold uppercase font-display tracking-[0.14em] text-[#83a598]">{day}</h3>
              <div>
                {#each items as item, i}
                  <div class="grid gap-x-5 grid-cols-[16px_1fr]">
                    <div class="flex flex-col items-center">
                      <div class="mt-1.5 rounded-full border-2 size-3 shrink-0 border-[#83a598] bg-[#1d2021]"></div>
                      {#if i < items.length - 1}
                        <div class="flex-1 mt-1.5 w-px bg-[#504945]"></div>
                      {/if}
                    </div>
                    <div class="pb-7">
                      <p class="text-xs font-semibold uppercase tracking-[0.1em] text-[#83a598]">{item.time}</p>
                      <h4 class="mt-0.5 font-semibold text-[#ebdbb2]">{item.title}</h4>
                      <p class="mt-0.5 text-sm text-pretty text-[#d5c4a1]">{item.details}</p>
                    </div>
                  </div>
                {/each}
              </div>
            </div>
          {/each}
        </div>
      </div>
    </section>

    <!-- GALLERY -->
    {#if galleryImages.length > 0}
    <section id="gallery" class="px-6 pb-14 mx-auto w-full max-w-6xl md:px-10">
      <div class="p-8 rounded-3xl border shadow-xl md:p-10 border-[#504945] bg-[#32302f]/90 shadow-black/35 backdrop-blur">
        <h2 class="text-3xl font-semibold tracking-tight font-display text-balance text-[#fbf1c7]">Gallery</h2>
        <p class="mt-2 text-pretty text-[#d5c4a1]">Highlights from Qupacabrathon.</p>

        <div class="grid gap-4 mt-6 sm:grid-cols-2 lg:grid-cols-3">
          {#each galleryImages as img, i}
            <button
              type="button"
              on:click={() => openLightbox(img)}
              class="group relative overflow-hidden rounded-2xl border border-[#504945] bg-[#1d2021] transition duration-300 hover:-translate-y-0.5 hover:border-[#83a598] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#fabd2f] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1d2021] {i === 0 ? 'sm:col-span-2 lg:col-span-2' : ''}"
            >
              <img src={img.url} alt={img.displayName} class="w-full object-cover {i === 0 ? 'h-56' : 'h-44'} transition duration-300 group-hover:scale-[1.02]" />
              <div class="absolute inset-x-0 bottom-0 py-3 px-4 to-transparent opacity-0 transition duration-200 group-hover:opacity-100 bg-linear-to-t from-[#1d2021]/90">
                <p class="text-sm font-medium text-[#ebdbb2]">{img.displayName}</p>
              </div>
            </button>
          {/each}
        </div>
      </div>
    </section>
    {/if}

    <!-- ORGANIZERS -->
    <section id="organizers" class="px-6 pb-14 mx-auto w-full max-w-6xl md:px-10">
      <div class="p-8 rounded-3xl border shadow-xl md:p-10 border-[#504945] bg-[#32302f]/90 shadow-black/35 backdrop-blur">
        <h2 class="text-3xl font-semibold tracking-tight font-display text-balance text-[#fbf1c7]">Organizers</h2>
        <p class="mt-2 text-pretty text-[#d5c4a1]">Meet the team coordinating Qupacabrathon 2026.</p>

        <div class="grid gap-4 mt-6 sm:grid-cols-2">
          {#each organizers as organizer, i}
            <article class="p-5 rounded-2xl border border-[#504945] bg-[#1d2021]/80">
              <div class="flex gap-4 items-center">
                <div
                  class="flex justify-center items-center text-base font-bold rounded-full size-12 shrink-0 font-display text-[#1d2021]"
                  style="background-color: {avatarColors[i % avatarColors.length]}"
                  aria-hidden="true"
                >
                  {getInitials(organizer.name)}
                </div>
                <div>
                  <h3 class="font-semibold text-[#fbf1c7]">{organizer.name}</h3>
                  <p class="mt-0.5 text-sm text-[#83a598]">{organizer.role}</p>
                  <p class="mt-0.5 text-xs text-[#a89984]">{organizer.org}</p>
                </div>
              </div>
            </article>
          {/each}
        </div>
      </div>
    </section>

    <!-- LIGHTBOX -->
    {#if lightboxSrc}
    <!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
    <div
      class="flex fixed inset-0 z-50 justify-center items-center px-4 bg-black/80 backdrop-blur-sm"
      on:click={closeLightbox}
      role="dialog"
      aria-modal="true"
      aria-label="Gallery image viewer"
      tabindex="-1"
      use:trapFocus
      on:keydown={(e) => e.key === 'Escape' && closeLightbox()}
    >
      <!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions -->
      <div class="relative w-full max-w-4xl" on:click|stopPropagation>
        <img src={lightboxSrc} alt={lightboxCaption} class="w-full rounded-2xl shadow-2xl" />
        {#if lightboxCaption}
          <p class="mt-3 text-sm text-center text-[#a89984]">{lightboxCaption}</p>
        {/if}
        <button
          on:click={closeLightbox}
          class="flex absolute -top-3 -right-3 justify-center items-center rounded-full border transition size-8 border-[#504945] bg-[#32302f] text-[#a89984] hover:text-[#fbf1c7]"
          aria-label="Close"
        >✕</button>
      </div>
    </div>
    {/if}

    <!-- FOOTER -->
    <footer class="px-6 pt-2 pb-24 mx-auto w-full max-w-6xl md:px-10 md:pb-10">
      <div class="py-6 px-8 rounded-3xl border md:px-10 border-[#504945] bg-[#1d2021]/70">
        <div class="flex flex-wrap gap-4 justify-between items-center">
          <div>
            <p class="text-sm font-bold font-display text-[#fbf1c7]">Qupacabrathon 2026</p>
            <p class="mt-0.5 text-xs text-[#a89984]">Lory Student Center, Never No Summer Ballroom (387) · Colorado State University, Fort Collins, CO · August 22–23, 2026</p>
          </div>
          <div class="flex flex-wrap gap-4 items-center text-xs text-[#a89984]">
            <a href="mailto:CompSci_HackAThon@colostate.edu" class="transition hover:text-[#83a598]">Contact Us</a>
            <span class="w-px h-3 bg-[#504945]" aria-hidden="true"></span>
            <a href="#top" class="transition hover:text-[#83a598]">Back to top ↑</a>
          </div>
        </div>
        <p class="mt-4 text-xs text-pretty text-[#a89984]">
          Registration data (name, .edu/.gov email, and dietary preferences) is collected solely for event coordination and is not shared with third parties.
        </p>
      </div>
    </footer>

    <!-- FLOATING CTA (mobile only — desktop uses sticky nav) -->
    <a
      href="/signup"
      class="inline-flex fixed right-4 bottom-6 z-30 justify-center items-center py-4 px-8 text-base font-bold tracking-wide uppercase rounded-2xl shadow-lg transition md:hidden hover:-translate-y-0.5 bg-[#d79921] text-[#1d2021] shadow-black/40 hover:bg-[#fabd2f]"
    >
      Sign Up
    </a>

  </div>
</Layout>
