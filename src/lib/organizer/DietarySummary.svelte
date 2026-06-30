<script>
  export let dietarySummary
  export let dietaryResponsesCount
  export let shirtSummary = []
  export let shirtTotal = 0
</script>

<div class="mt-8 grid gap-4 md:grid-cols-2">
  <section class="rounded-2xl border border-[#504945] bg-[#1d2021]/70 p-5">
    <h2 class="font-['Space_Grotesk',_ui-sans-serif,_sans-serif] text-2xl font-bold text-[#fbf1c7]">Dietary Summary</h2>
    <p class="mt-1 text-sm text-[#a89984]">{dietaryResponsesCount} response{dietaryResponsesCount === 1 ? '' : 's'} from approved attendees.</p>

    {#if dietarySummary.length === 0}
      <p class="py-3 px-4 mt-3 text-sm rounded-xl border border-[#665c54] bg-[#282828] text-[#d5c4a1]">No dietary restrictions submitted yet.</p>
    {:else}
      <div class="flex flex-wrap gap-2 mt-3">
        {#each dietarySummary as item}
          <span class="inline-flex items-center py-1 px-3 text-xs font-semibold rounded-full border border-[#83a598]/60 bg-[#83a598]/10 text-[#83a598]">
            {item.label}: {item.count}
          </span>
        {/each}
      </div>
    {/if}
  </section>

  <section class="rounded-2xl border border-[#504945] bg-[#1d2021]/70 p-5">
    <h2 class="font-['Space_Grotesk',_ui-sans-serif,_sans-serif] text-2xl font-bold text-[#fbf1c7]">Shirt Sizes</h2>
    <p class="mt-1 text-sm text-[#a89984]">{shirtTotal} shirt{shirtTotal === 1 ? '' : 's'} total from approved attendees.</p>

    {#if shirtSummary.length === 0}
      <p class="py-3 px-4 mt-3 text-sm rounded-xl border border-[#665c54] bg-[#282828] text-[#d5c4a1]">No shirt sizes recorded yet.</p>
    {:else}
      <div class="flex flex-wrap gap-2 mt-3">
        {#each shirtSummary as entry}
          <span class="inline-flex items-center py-1 px-3 text-xs font-semibold rounded-full border border-[#d79921]/60 bg-[#d79921]/10 text-[#fabd2f]">
            {entry.size}: {entry.count}
          </span>
        {/each}
      </div>
    {/if}
  </section>
</div>
