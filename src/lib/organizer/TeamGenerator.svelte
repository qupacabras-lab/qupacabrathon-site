<script>
  export let isGeneratingTeams
  export let generatorMessage
  export let generatorError
  export let generatedGroups
  export let teamSize
  export let useDynamicTeamSizes
  export let onGenerate
</script>

<section class="p-5 mt-8 rounded-2xl border border-[#504945] bg-[#1d2021]/70">
  <div class="flex flex-wrap gap-3 justify-between items-center">
    <div>
      <h2 class="font-['Space_Grotesk',_ui-sans-serif,_sans-serif] text-2xl font-bold text-[#fbf1c7]">Random Team Generator</h2>
      <p class="mt-1 text-sm text-[#a89984]">Creates groups and tries to keep requested teammates together.</p>
    </div>

    <div class="flex flex-wrap gap-2 items-center">
      <label class="text-sm font-semibold text-[#d5c4a1]">
        Max team size
        <input
          type="number"
          min="2"
          bind:value={teamSize}
          class="py-1.5 px-2 ml-2 w-20 text-sm rounded-lg border transition outline-none focus:ring-4 border-[#665c54] bg-[#282828] text-[#fbf1c7] ring-[#83a598]/40 focus:border-[#83a598]"
        />
      </label>
      <label class="inline-flex gap-2 items-center py-1.5 px-3 text-xs font-semibold tracking-wide uppercase rounded-lg border border-[#665c54] bg-[#282828] text-[#d5c4a1]">
        <input type="checkbox" bind:checked={useDynamicTeamSizes} class="w-4 h-4 accent-[#83a598]" />
        Dynamic sizes
      </label>
      <button
        type="button"
        on:click={onGenerate}
        disabled={isGeneratingTeams}
        class="inline-flex justify-center items-center py-2 px-4 text-sm font-bold rounded-xl transition disabled:opacity-60 disabled:cursor-not-allowed bg-[#d79921] text-[#1d2021] hover:bg-[#fabd2f]"
      >
        {isGeneratingTeams ? 'Generating...' : 'Generate Teams'}
      </button>
    </div>
  </div>

  {#if generatorMessage}
    <p class="mt-3 text-sm text-[#83a598]">{generatorMessage}</p>
  {/if}

  {#if generatorError}
    <p class="mt-3 text-sm text-[#fb4934]">{generatorError}</p>
  {/if}

  {#if generatedGroups.length > 0}
    <div class="grid gap-4 mt-5 md:grid-cols-2">
      {#each generatedGroups as group}
        <article class="p-4 rounded-2xl border border-[#504945] bg-[#282828]">
          <h3 class="text-lg font-semibold text-[#fbf1c7]">{group.name}</h3>
          <ul class="mt-2 space-y-1 text-sm text-[#d5c4a1]">
            {#each group.members as member}
              <li>{member}</li>
            {/each}
          </ul>
        </article>
      {/each}
    </div>
  {/if}
</section>
