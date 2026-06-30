<script>
  import { tick } from 'svelte'
  import { API_URL, API_MISCONFIGURED, fetchWithTimeout } from './lib/api.js'
  import Layout from './lib/Layout.svelte'

  const MAX_TEAMMATES = 4
  const fullNameRegex = /^[A-Za-z][A-Za-z' -]{1,59}$/
  const emailRegex = /^[^\s@]+@[^\s@]+\.(edu|gov)$/i
  const GRADE_LEVELS = ['Freshman', 'Sophomore', 'Junior', 'Senior', "Master's student", 'PhD student', 'Other']
  const SHIRT_SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL']
  const DIETARY_OPTIONS = [
    'None',
    'No gluten',
    'Vegetarian',
    'Vegan',
    'Dairy-free',
    'Nut allergy',
    'Halal',
    'Kosher',
    'Other',
  ]

  let hasTeammates = 'no'
  let fullName = ''
  let email = ''
  let major = ''
  let gradeLevel = ''
  let role = 'participant'
  let shirtSize = ''
  let whyParticipate = ''
  let dietaryRestrictionSelection = ''
  let dietaryRestrictionOther = ''
  let preferredTeammates = [{ name: '', email: '' }]
  let fieldErrors = {}
  let validationErrors = []
  let submissionMessage = ''
  let isSubmitting = false

  function addTeammateField() {
    if (preferredTeammates.length >= MAX_TEAMMATES) {
      return
    }

    preferredTeammates = [...preferredTeammates, { name: '', email: '' }]
  }

  function updateTeammateName(index, value) {
    preferredTeammates = preferredTeammates.map((teammate, i) =>
      i === index ? { ...teammate, name: value } : teammate,
    )
  }

  function updateTeammateEmail(index, value) {
    preferredTeammates = preferredTeammates.map((teammate, i) =>
      i === index ? { ...teammate, email: value } : teammate,
    )
  }

  function removeTeammateField(index) {
    if (preferredTeammates.length === 1) {
      hasTeammates = 'no'
      preferredTeammates = [{ name: '', email: '' }]
      return
    }
    preferredTeammates = preferredTeammates.filter((_, i) => i !== index)
  }

  function getDietaryRestrictionsValue() {
    if (dietaryRestrictionSelection === 'Other') {
      return dietaryRestrictionOther.trim()
    }

    if (dietaryRestrictionSelection === 'None' || !dietaryRestrictionSelection) {
      return ''
    }

    return dietaryRestrictionSelection
  }

  function validateForm() {
    submissionMessage = ''
    fieldErrors = {}
    const errors = []

    if (!fullNameRegex.test(fullName.trim())) {
      fieldErrors.fullName = 'Please enter a valid full name (letters, spaces, hyphens only)'
      errors.push('Full name')
    }

    if (!emailRegex.test(email.trim())) {
      fieldErrors.email = 'Please enter a valid .edu or .gov email address'
      errors.push('Email (.edu or .gov required)')
    }

    if (!major.trim()) {
      fieldErrors.major = 'Please enter your major'
      errors.push('Major')
    } else if (major.trim().length > 100) {
      fieldErrors.major = 'Major must be under 100 characters'
      errors.push('Major')
    }

    if (!GRADE_LEVELS.includes(gradeLevel)) {
      fieldErrors.gradeLevel = 'Please select your grade level'
      errors.push('Grade level')
    }

    if (!SHIRT_SIZES.includes(shirtSize)) {
      fieldErrors.shirtSize = 'Please select a shirt size'
      errors.push('Shirt size')
    }

    if (whyParticipate.trim().length < 10) {
      fieldErrors.whyParticipate = 'Please write at least 10 characters'
      errors.push('Why participate (10–1000 characters)')
    } else if (whyParticipate.trim().length > 1000) {
      fieldErrors.whyParticipate = 'Please keep this under 1000 characters'
      errors.push('Why participate (10–1000 characters)')
    }

    if (dietaryRestrictionSelection === 'Other' && !dietaryRestrictionOther.trim()) {
      fieldErrors.dietaryOther = 'Please specify your dietary restrictions'
      errors.push('Dietary restrictions (please specify Other)')
    } else if (getDietaryRestrictionsValue().length > 500) {
      fieldErrors.dietaryOther = 'Must be under 500 characters'
      errors.push('Dietary restrictions (max 500 characters)')
    }

    if (hasTeammates === 'yes') {
      preferredTeammates.forEach((teammate, index) => {
        if (!fullNameRegex.test(teammate.name.trim())) {
          fieldErrors[`teammate_${index}_name`] = 'Please enter a valid full name'
          errors.push(`Teammate ${index + 1} name`)
        }

        if (!emailRegex.test(teammate.email.trim())) {
          fieldErrors[`teammate_${index}_email`] = 'Please enter a valid .edu or .gov email'
          errors.push(`Teammate ${index + 1} email (.edu or .gov required)`)
        }
      })
    }

    validationErrors = errors
    return errors.length === 0
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (!validateForm()) {
      await tick()
      const firstInvalid = document.querySelector('[aria-invalid="true"]')
      if (firstInvalid) {
        firstInvalid.focus()
        firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
      return
    }

    if (API_MISCONFIGURED) {
      validationErrors = ['The signup service is not configured (missing API URL). Please contact the organizers.']
      return
    }

    isSubmitting = true

    const payload = {
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      major: major.trim(),
      gradeLevel,
      shirtSize,
      role,
      whyParticipate: whyParticipate.trim(),
      dietaryRestrictions: getDietaryRestrictionsValue(),
      preferredTeammates:
        hasTeammates === 'yes'
          ? preferredTeammates.map((teammate) => ({
              name: teammate.name.trim(),
              email: teammate.email.trim().toLowerCase(),
            }))
          : [],
    }

    try {
      const response = await fetchWithTimeout(`${API_URL}/api/signup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        let fallback = 'Unable to submit registration'
        if (response.status === 429) {
          fallback = 'Too many attempts. Please wait a moment and try again.'
        } else if (response.status >= 500) {
          fallback = 'The signup server hit an error. Please try again shortly.'
        }
        validationErrors = Array.isArray(data.errors)
          ? data.errors
          : data.error
            ? [data.error]
            : [fallback]
        return
      }

      fieldErrors = {}
      validationErrors = []
      if (data.verificationRequired) {
        submissionMessage = data.email?.sent
          ? 'Verification email sent. Confirm your email to submit your application for organizer review.'
          : data.message ?? 'Please verify your email to submit your application.'
      } else {
        submissionMessage = 'Registration submitted and verification email sent.'
      }
      fullName = ''
      email = ''
      major = ''
      gradeLevel = ''
      shirtSize = ''
      role = 'participant'
      whyParticipate = ''
      dietaryRestrictionSelection = ''
      dietaryRestrictionOther = ''
      hasTeammates = 'no'
      preferredTeammates = [{ name: '', email: '' }]
    } catch {
      validationErrors = ['Unable to reach signup server']
    } finally {
      isSubmitting = false
    }
  }
</script>

<Layout class="py-10 px-6 md:px-10">
  <section class="relative z-10 p-8 mx-auto w-full max-w-3xl rounded-3xl border shadow-xl md:p-10 border-[#504945] bg-[#32302f]/90 shadow-black/35 backdrop-blur">
    <div class="flex flex-wrap gap-3 justify-between items-center">
      <h1 class="font-['Space_Grotesk',_ui-sans-serif,_sans-serif] text-3xl font-bold text-[#fbf1c7] md:text-4xl">Sign Up for Qupacabrathon</h1>
      <a href="/" class="py-1.5 px-3 text-sm font-semibold rounded-lg border transition border-[#665c54] text-[#d5c4a1] hover:border-[#83a598] hover:text-[#83a598]">Back to Home</a>
    </div>

    <p class="mt-3 text-[#d5c4a1]">Register yourself and optionally your teammates. You must verify your .edu or .gov email first, then your application will be reviewed by organizers before your spot is confirmed. Applications close <strong class="text-[#ebdbb2]">August 1, 2026</strong>. All accepted applicants will be notified by <strong class="text-[#ebdbb2]">August 5, 2026</strong> at the latest.</p>
    <div class="flex gap-3 items-center py-4 px-5 -mx-4 mt-3 rounded-2xl border shadow-sm md:px-6 md:-mx-5 border-[#d79921]/50 bg-[#d79921]/10 shadow-[#d79921]/10">
      <span class="text-2xl leading-none shrink-0 text-[#fabd2f]">⚠</span>
      <div>
        <p class="text-sm font-semibold text-[#fabd2f]">Check-in required to hold your spot</p>
        <p class="mt-1 text-sm text-[#d5c4a1]">As the event approaches you will receive 1-week and 1-day check-in emails. You must confirm attendance in both or your spot may be released to another applicant.</p>
      </div>
    </div>

    <form class="grid gap-4 mt-7 md:grid-cols-2" on:submit={handleSubmit} novalidate>
      <label class="text-sm font-semibold md:col-span-2 text-[#ebdbb2]">Registering as
        <select bind:value={role} class="py-2.5 px-4 mt-2 w-full font-normal rounded-xl border transition outline-none focus:ring-4 border-[#665c54] bg-[#1d2021] text-[#fbf1c7] ring-[#83a598]/40 focus:border-[#83a598]">
          <option value="participant">Participant</option>
          <option value="helper">Helper / Mentor</option>
        </select>
        <p class="mt-1 text-xs font-normal text-[#a89984]">Helpers and mentors volunteer to assist participants during the event rather than competing.</p>
      </label>

      <label class="text-sm font-semibold text-[#ebdbb2]">Full name
        <input
          type="text"
          placeholder="Erwin Schrödinger"
          bind:value={fullName}
          aria-invalid={Boolean(fieldErrors.fullName)}
          aria-describedby={fieldErrors.fullName ? 'err-fullName' : undefined}
          class="mt-2 w-full rounded-xl border {fieldErrors.fullName ? 'border-[#fb4934]' : 'border-[#665c54]'} bg-[#1d2021] px-4 py-2.5 font-normal text-[#fbf1c7] outline-none ring-[#83a598]/40 transition focus:border-[#83a598] focus:ring-4"
        />
        {#if fieldErrors.fullName}
          <p id="err-fullName" class="mt-1 text-xs font-normal text-[#fb4934]">{fieldErrors.fullName}</p>
        {/if}
      </label>

      <label class="text-sm font-semibold text-[#ebdbb2]">Email
        <input
          type="email"
          placeholder="you@school.edu"
          bind:value={email}
          aria-invalid={Boolean(fieldErrors.email)}
          aria-describedby={fieldErrors.email ? 'err-email' : undefined}
          class="mt-2 w-full rounded-xl border {fieldErrors.email ? 'border-[#fb4934]' : 'border-[#665c54]'} bg-[#1d2021] px-4 py-2.5 font-normal text-[#fbf1c7] outline-none ring-[#83a598]/40 transition focus:border-[#83a598] focus:ring-4"
        />
        {#if fieldErrors.email}
          <p id="err-email" class="mt-1 text-xs font-normal text-[#fb4934]">{fieldErrors.email}</p>
        {/if}
      </label>

      <label class="text-sm font-semibold text-[#ebdbb2]">Major
        <input
          type="text"
          placeholder="Computer Science"
          bind:value={major}
          aria-invalid={Boolean(fieldErrors.major)}
          aria-describedby={fieldErrors.major ? 'err-major' : undefined}
          class="mt-2 w-full rounded-xl border {fieldErrors.major ? 'border-[#fb4934]' : 'border-[#665c54]'} bg-[#1d2021] px-4 py-2.5 font-normal text-[#fbf1c7] outline-none ring-[#83a598]/40 transition focus:border-[#83a598] focus:ring-4"
        />
        {#if fieldErrors.major}
          <p id="err-major" class="mt-1 text-xs font-normal text-[#fb4934]">{fieldErrors.major}</p>
        {/if}
      </label>

      <label class="text-sm font-semibold text-[#ebdbb2]">Grade level
        <select bind:value={gradeLevel} aria-invalid={Boolean(fieldErrors.gradeLevel)} aria-describedby={fieldErrors.gradeLevel ? 'err-gradeLevel' : undefined} class="mt-2 w-full rounded-xl border {fieldErrors.gradeLevel ? 'border-[#fb4934]' : 'border-[#665c54]'} bg-[#1d2021] px-4 py-2.5 font-normal text-[#fbf1c7] outline-none ring-[#83a598]/40 transition focus:border-[#83a598] focus:ring-4">
          <option value="" disabled>Select grade level</option>
          {#each GRADE_LEVELS as level}
            <option value={level}>{level}</option>
          {/each}
        </select>
        {#if fieldErrors.gradeLevel}
          <p id="err-gradeLevel" class="mt-1 text-xs font-normal text-[#fb4934]">{fieldErrors.gradeLevel}</p>
        {/if}
      </label>

      <label class="text-sm font-semibold text-[#ebdbb2]">Shirt size
        <select bind:value={shirtSize} class="mt-2 w-full rounded-xl border {fieldErrors.shirtSize ? 'border-[#fb4934]' : 'border-[#665c54]'} bg-[#1d2021] px-4 py-2.5 font-normal text-[#fbf1c7] outline-none ring-[#83a598]/40 transition focus:border-[#83a598] focus:ring-4">
          <option value="" disabled>Select shirt size</option>
          {#each SHIRT_SIZES as size}
            <option value={size}>{size}</option>
          {/each}
        </select>
        {#if fieldErrors.shirtSize}
          <p class="mt-1 text-xs font-normal text-[#fb4934]">{fieldErrors.shirtSize}</p>
        {/if}
      </label>

      <label class="md:col-span-2 text-sm font-semibold text-[#ebdbb2]">Why do you want to participate?
        <textarea
          placeholder="Tell us what draws you to this hackathon and what you hope to build or learn..."
          bind:value={whyParticipate}
          aria-invalid={Boolean(fieldErrors.whyParticipate)}
          aria-describedby={fieldErrors.whyParticipate ? 'err-whyParticipate' : undefined}
          rows="4"
          class="mt-2 w-full rounded-xl border {fieldErrors.whyParticipate ? 'border-[#fb4934]' : 'border-[#665c54]'} bg-[#1d2021] px-4 py-2.5 font-normal text-[#fbf1c7] outline-none ring-[#83a598]/40 transition focus:border-[#83a598] focus:ring-4 resize-none"
        ></textarea>
        <div class="flex gap-2 justify-between items-center mt-1">
          {#if fieldErrors.whyParticipate}
            <p id="err-whyParticipate" class="text-xs font-normal text-[#fb4934]">{fieldErrors.whyParticipate}</p>
          {:else}
            <span></span>
          {/if}
          <span class="text-xs font-normal text-[#a89984]">{whyParticipate.length}/1000</span>
        </div>
      </label>

      <label class="text-sm font-semibold md:col-span-2 text-[#ebdbb2]">Dietary restrictions (optional)
        <select bind:value={dietaryRestrictionSelection} class="py-2.5 px-4 mt-2 w-full font-normal rounded-xl border transition outline-none focus:ring-4 border-[#665c54] bg-[#1d2021] text-[#fbf1c7] ring-[#83a598]/40 focus:border-[#83a598]">
          <option value="">Select if applicable</option>
          {#each DIETARY_OPTIONS as option}
            <option value={option}>{option}</option>
          {/each}
        </select>

        {#if dietaryRestrictionSelection === 'Other'}
          <textarea
            placeholder="Please specify your dietary restrictions"
            bind:value={dietaryRestrictionOther}
            aria-invalid={Boolean(fieldErrors.dietaryOther)}
            aria-describedby={fieldErrors.dietaryOther ? 'err-dietaryOther' : undefined}
            rows="3"
            class="mt-3 w-full rounded-xl border {fieldErrors.dietaryOther ? 'border-[#fb4934]' : 'border-[#665c54]'} bg-[#1d2021] px-4 py-2.5 font-normal text-[#fbf1c7] outline-none ring-[#83a598]/40 transition focus:border-[#83a598] focus:ring-4 resize-none"
          ></textarea>
          <div class="flex gap-2 justify-between items-center mt-1">
            {#if fieldErrors.dietaryOther}
              <p id="err-dietaryOther" class="text-xs font-normal text-[#fb4934]">{fieldErrors.dietaryOther}</p>
            {:else}
              <span></span>
            {/if}
            <span class="text-xs font-normal text-[#a89984]">{dietaryRestrictionOther.length}/500</span>
          </div>
        {/if}
      </label>

      <label class="text-sm font-semibold text-[#ebdbb2]">Preferred teammates?
        <select bind:value={hasTeammates} class="py-2.5 px-4 mt-2 w-full font-normal rounded-xl border transition outline-none focus:ring-4 border-[#665c54] bg-[#1d2021] text-[#fbf1c7] ring-[#83a598]/40 focus:border-[#83a598]">
          <option value="no">No</option>
          <option value="yes">Yes</option>
        </select>
      </label>

      {#if hasTeammates === 'yes'}
        <div class="p-4 rounded-2xl border md:col-span-2 border-[#504945] bg-[#1d2021]/80">
          <div class="flex gap-3 justify-between items-center mb-3">
            <p class="text-sm font-semibold text-[#ebdbb2]">Preferred teammate details</p>
            <button
              type="button"
              on:click={addTeammateField}
              disabled={preferredTeammates.length >= MAX_TEAMMATES}
              class="inline-flex justify-center items-center w-11 h-11 text-xl font-bold leading-none rounded-full border transition disabled:opacity-40 disabled:cursor-not-allowed border-[#83a598] text-[#83a598] hover:bg-[#83a598]/10"
              aria-label="Add teammate"
            >
              +
            </button>
          </div>

          <p class="mb-2 text-sm text-[#d5c4a1]">Up to 4 preferred teammates can be added.</p>
          <p class="mb-3 text-sm text-[#d5c4a1]">People listed here still need to submit their own signup form.</p>

          <div class="space-y-3">
            {#each preferredTeammates as teammate, index}
              <div class="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
                <div>
                  <input
                    type="text"
                    placeholder={`Teammate ${index + 1} name`}
                    value={teammate.name}
                    on:input={(event) => updateTeammateName(index, event.currentTarget.value)}
                    aria-invalid={Boolean(fieldErrors[`teammate_${index}_name`])}
                    aria-describedby={fieldErrors[`teammate_${index}_name`] ? `err-teammate-name-${index}` : undefined}
                    class="w-full rounded-xl border {fieldErrors[`teammate_${index}_name`] ? 'border-[#fb4934]' : 'border-[#665c54]'} bg-[#282828] px-4 py-2.5 text-[#fbf1c7] outline-none ring-[#83a598]/40 transition focus:border-[#83a598] focus:ring-4"
                  />
                  {#if fieldErrors[`teammate_${index}_name`]}
                    <p id={`err-teammate-name-${index}`} class="mt-1 text-xs text-[#fb4934]">{fieldErrors[`teammate_${index}_name`]}</p>
                  {/if}
                </div>
                <div>
                  <input
                    type="email"
                    placeholder={`teammate${index + 1}@school.edu`}
                    value={teammate.email}
                    on:input={(event) => updateTeammateEmail(index, event.currentTarget.value)}
                    aria-invalid={Boolean(fieldErrors[`teammate_${index}_email`])}
                    aria-describedby={fieldErrors[`teammate_${index}_email`] ? `err-teammate-email-${index}` : undefined}
                    class="w-full rounded-xl border {fieldErrors[`teammate_${index}_email`] ? 'border-[#fb4934]' : 'border-[#665c54]'} bg-[#282828] px-4 py-2.5 text-[#fbf1c7] outline-none ring-[#83a598]/40 transition focus:border-[#83a598] focus:ring-4"
                  />
                  {#if fieldErrors[`teammate_${index}_email`]}
                    <p id={`err-teammate-email-${index}`} class="mt-1 text-xs text-[#fb4934]">{fieldErrors[`teammate_${index}_email`]}</p>
                  {/if}
                </div>
                <button
                  type="button"
                  on:click={() => removeTeammateField(index)}
                  class="inline-flex justify-center items-center self-start w-11 h-11 text-xl font-bold leading-none rounded-xl border transition border-[#fb4934]/70 bg-[#9d0006]/20 text-[#fb4934] hover:bg-[#9d0006]/35"
                  aria-label={`Remove teammate ${index + 1}`}
                >
                  -
                </button>
              </div>
            {/each}
          </div>
        </div>
      {/if}

      {#if validationErrors.length > 0}
        <div class="py-3 px-4 rounded-xl border md:col-span-2 border-[#fb4934]/60 bg-[#9d0006]/15" aria-live="polite">
          <p class="text-sm font-semibold text-[#fb4934]">Please fix these fields:</p>
          <ul class="mt-2 space-y-1 text-sm text-[#fbf1c7]">
            {#each validationErrors as field}
              <li>{field}</li>
            {/each}
          </ul>
        </div>
      {/if}

      {#if submissionMessage}
        <div class="py-3 px-4 rounded-xl border md:col-span-2 border-[#b8bb26]/60 bg-[#79740e]/20" aria-live="polite">
          <p class="text-sm font-semibold text-[#b8bb26]">{submissionMessage}</p>
        </div>
      {/if}

      <button type="submit" disabled={isSubmitting} class="inline-flex justify-center items-center py-4 px-8 text-base font-bold tracking-wide uppercase rounded-xl transition md:col-span-2 md:py-3 md:px-6 md:text-sm hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed bg-[#d79921] text-[#1d2021] hover:bg-[#fabd2f]">{isSubmitting ? 'Submitting...' : 'Submit Registration'}</button>
    </form>
  </section>
</Layout>
