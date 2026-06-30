<script>
  export let scheduleItems
  export let isAdmin
  export let isSavingSchedule
  export let scheduleSaveMessage
  export let scheduleSaveError
  export let onToggleEdit
  export let onUpdateField
  export let onDragStart
  export let onDrop
  export let onAdd
  export let onRemove
  export let onSave
</script>

<section class="p-5 mt-8 rounded-2xl border border-[#504945] bg-[#1d2021]/70">
  <div class="flex flex-wrap gap-3 justify-between items-center">
    <div>
      <h2 class="font-['Space_Grotesk',_ui-sans-serif,_sans-serif] text-2xl font-bold text-[#fbf1c7]">Schedule Editor</h2>
      <p class="mt-1 text-sm text-[#a89984]">{isAdmin ? 'Drag cards to reorder. Press edit to change day, time, title, and description.' : 'Read-only. Administrator access required to edit.'}</p>
    </div>
    {#if isAdmin}
      <button
        type="button"
        on:click={onSave}
        disabled={isSavingSchedule}
        class="inline-flex justify-center items-center py-2.5 px-5 text-sm font-bold rounded-xl transition disabled:opacity-60 disabled:cursor-not-allowed bg-[#d79921] text-[#1d2021] hover:bg-[#fabd2f]"
      >
        {isSavingSchedule ? 'Saving...' : 'Save Schedule'}
      </button>
    {/if}
  </div>

  {#if scheduleSaveError}
    <p class="mt-3 text-sm text-[#fb4934]">{scheduleSaveError}</p>
  {/if}

  {#if scheduleSaveMessage}
    <p class="mt-3 text-sm text-[#b8bb26]">{scheduleSaveMessage}</p>
  {/if}

  <div class="mt-5 space-y-3">
    {#each scheduleItems as item, index}
      <article
        class="p-4 rounded-2xl border border-[#504945] bg-[#282828]"
        draggable="true"
        on:dragstart={() => onDragStart(index)}
        on:dragover={(event) => event.preventDefault()}
        on:drop={() => onDrop(index)}
      >
        {#if item.isEditing}
          <div class="grid gap-3 sm:items-start sm:grid-cols-[120px_140px_1fr_auto]">
            <input
              type="text"
              value={item.day}
              on:input={(event) => onUpdateField(index, 'day', event.currentTarget.value)}
              class="py-2 px-3 w-full text-sm rounded-xl border transition outline-none focus:ring-4 border-[#665c54] bg-[#1d2021] text-[#fbf1c7] ring-[#83a598]/40 focus:border-[#83a598]"
            />
            <input
              type="text"
              value={item.time}
              on:input={(event) => onUpdateField(index, 'time', event.currentTarget.value)}
              class="py-2 px-3 w-full text-sm rounded-xl border transition outline-none focus:ring-4 border-[#665c54] bg-[#1d2021] text-[#fbf1c7] ring-[#83a598]/40 focus:border-[#83a598]"
            />
            <input
              type="text"
              value={item.title}
              on:input={(event) => onUpdateField(index, 'title', event.currentTarget.value)}
              class="py-2 px-3 w-full text-sm rounded-xl border transition outline-none focus:ring-4 border-[#665c54] bg-[#1d2021] text-[#fbf1c7] ring-[#83a598]/40 focus:border-[#83a598]"
            />

            {#if isAdmin}
              <div class="flex gap-2 justify-self-start items-center">
                <button
                  type="button"
                  on:click={() => onToggleEdit(index)}
                  class="py-1.5 px-3 text-xs font-semibold tracking-wide uppercase rounded-lg border transition border-[#83a598] text-[#83a598] hover:bg-[#83a598]/10"
                >
                  Done
                </button>
                <button
                  type="button"
                  on:click={() => onRemove(index)}
                  class="inline-flex justify-center items-center w-8 h-8 text-lg font-bold leading-none rounded-lg border transition border-[#fb4934]/70 bg-[#9d0006]/20 text-[#fb4934] hover:bg-[#9d0006]/35"
                  aria-label="Remove schedule bubble"
                >
                  -
                </button>
              </div>
            {/if}
          </div>

          <textarea
            rows="2"
            value={item.details}
            on:input={(event) => onUpdateField(index, 'details', event.currentTarget.value)}
            class="py-2 px-3 mt-3 w-full text-sm rounded-xl border transition outline-none focus:ring-4 border-[#665c54] bg-[#1d2021] text-[#fbf1c7] ring-[#83a598]/40 focus:border-[#83a598]"
          ></textarea>
        {:else}
          <div class="grid gap-3 sm:items-start sm:grid-cols-[100px_140px_1fr_auto]">
            <p class="inline-flex py-1 px-2.5 text-xs font-bold tracking-wide uppercase rounded-full h-fit bg-[#458588]/20 text-[#83a598]">{item.day}</p>
            <p class="text-sm font-semibold tracking-wide uppercase text-[#83a598]">{item.time}</p>
            <div>
              <h3 class="font-semibold text-[#ebdbb2]">{item.title}</h3>
              <p class="text-sm text-[#d5c4a1]">{item.details}</p>
            </div>

            {#if isAdmin}
              <div class="flex gap-2 justify-self-start items-center">
                <button
                  type="button"
                  on:click={() => onToggleEdit(index)}
                  class="py-1.5 px-3 text-xs font-semibold tracking-wide uppercase rounded-lg border transition border-[#83a598] text-[#83a598] hover:bg-[#83a598]/10"
                >
                  Edit
                </button>
                <button
                  type="button"
                  on:click={() => onRemove(index)}
                  class="inline-flex justify-center items-center w-8 h-8 text-lg font-bold leading-none rounded-lg border transition border-[#fb4934]/70 bg-[#9d0006]/20 text-[#fb4934] hover:bg-[#9d0006]/35"
                  aria-label="Remove schedule bubble"
                >
                  -
                </button>
              </div>
            {/if}
          </div>
        {/if}
      </article>
    {/each}
  </div>

  {#if isAdmin}
    <div class="flex justify-end mt-5">
      <button
        type="button"
        on:click={onAdd}
        class="inline-flex justify-center items-center w-11 h-11 text-2xl font-bold leading-none rounded-xl border transition border-[#83a598] bg-[#282828] text-[#83a598] hover:bg-[#83a598]/10"
        aria-label="Add schedule bubble"
      >
        +
      </button>
    </div>
  {/if}
</section>
