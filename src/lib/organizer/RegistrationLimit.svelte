<script>
  export let isAdmin
  export let maxSignups
  export let maxSignupsInput
  export let isSavingSettings
  export let settingsMessage
  export let settingsError
  export let onSave
</script>

<section class="p-5 mt-8 rounded-2xl border border-[#504945] bg-[#1d2021]/70">
  <h2 class="font-['Space_Grotesk',_ui-sans-serif,_sans-serif] text-2xl font-bold text-[#fbf1c7]">Registration Limit</h2>
  <p class="mt-1 text-sm text-[#a89984]">Set a maximum number of registrations. Leave empty for unlimited.</p>

  <div class="flex flex-wrap gap-3 items-center mt-4">
    <input
      type="number"
      min="1"
      bind:value={maxSignupsInput}
      placeholder="Unlimited"
      disabled={!isAdmin}
      class="py-2 px-3 w-40 text-sm rounded-xl border transition outline-none focus:ring-4 disabled:opacity-50 disabled:cursor-not-allowed border-[#665c54] bg-[#282828] text-[#fbf1c7] ring-[#83a598]/40 focus:border-[#83a598]"
    />
    {#if isAdmin}
      <button
        type="button"
        on:click={onSave}
        disabled={isSavingSettings}
        class="inline-flex justify-center items-center py-2 px-4 text-sm font-bold rounded-xl transition disabled:opacity-60 disabled:cursor-not-allowed bg-[#d79921] text-[#1d2021] hover:bg-[#fabd2f]"
      >
        {isSavingSettings ? 'Saving...' : 'Save Limit'}
      </button>
    {/if}
    <p class="text-sm text-[#d5c4a1]">Current: {maxSignups === null ? 'Unlimited' : maxSignups}</p>
  </div>

  {#if settingsMessage}
    <p class="mt-3 text-sm text-[#b8bb26]">{settingsMessage}</p>
  {/if}
  {#if settingsError}
    <p class="mt-3 text-sm text-[#fb4934]">{settingsError}</p>
  {/if}
</section>
