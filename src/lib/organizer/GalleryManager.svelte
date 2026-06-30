<script>
  export let galleryImages
  export let isAdmin
  export let isUploadingGallery
  export let galleryUploadError
  export let galleryDeleteError
  export let galleryRenameError
  export let isDeletingGallery
  export let editingGalleryName
  export let editingGalleryValue
  export let pendingGalleryDelete
  export let onUpload
  export let onStartEditing
  export let onSaveName
  export let onDelete
</script>

<section class="p-5 mt-8 rounded-2xl border border-[#504945] bg-[#1d2021]/70">
  <div class="flex flex-wrap gap-3 justify-between items-center">
    <div>
      <h2 class="font-['Space_Grotesk',_ui-sans-serif,_sans-serif] text-2xl font-bold text-[#fbf1c7]">Gallery</h2>
      <p class="mt-1 text-sm text-[#a89984]">Images appear on the public home page. Max 10 MB per image.</p>
    </div>
    {#if isAdmin}
      <label class="inline-flex cursor-pointer items-center justify-center rounded-xl bg-[#d79921] px-4 py-2 text-sm font-bold text-[#1d2021] transition hover:bg-[#fabd2f] {isUploadingGallery ? 'cursor-not-allowed opacity-60' : ''}">
        {isUploadingGallery ? 'Uploading...' : 'Upload Image'}
        <input type="file" accept="image/*" class="hidden" disabled={isUploadingGallery} on:change={onUpload} />
      </label>
    {/if}
  </div>

  {#if galleryUploadError}
    <p class="mt-3 text-sm text-[#fb4934]">{galleryUploadError}</p>
  {/if}
  {#if galleryDeleteError}
    <p class="mt-3 text-sm text-[#fb4934]">{galleryDeleteError}</p>
  {/if}
  {#if galleryRenameError}
    <p class="mt-3 text-sm text-[#fb4934]">{galleryRenameError}</p>
  {/if}

  {#if galleryImages.length === 0}
    <p class="py-3 px-4 mt-4 text-sm rounded-xl border border-[#665c54] bg-[#282828] text-[#a89984]">No images yet. Upload one to show the gallery on the home page.</p>
  {:else}
    <div class="grid gap-3 mt-4 sm:grid-cols-2 md:grid-cols-3">
      {#each galleryImages as img}
        <div class="overflow-hidden rounded-2xl border border-[#504945] bg-[#282828]">
          <img src={img.url} alt={img.displayName} class="object-cover w-full h-36" />
          <div class="flex gap-2 items-center py-2 px-3">
            {#if isAdmin && editingGalleryName === img.name}
              <input
                type="text"
                bind:value={editingGalleryValue}
                on:keydown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); else if (e.key === 'Escape') { editingGalleryValue = img.displayName; editingGalleryName = null } }}
                on:blur={() => onSaveName(img)}
                class="flex-1 py-1 px-2 min-w-0 text-xs rounded-lg border outline-none border-[#83a598] bg-[#1d2021] text-[#fbf1c7]"
                autofocus
              />
            {:else if isAdmin}
              <button
                type="button"
                on:click={() => onStartEditing(img)}
                class="flex-1 min-w-0 text-xs text-left transition truncate text-[#a89984] hover:text-[#ebdbb2]"
                title="Click to rename"
              >{img.displayName}</button>
            {:else}
              <p class="flex-1 min-w-0 text-xs truncate text-[#a89984]">{img.displayName}</p>
            {/if}
            {#if isAdmin}
              {#if pendingGalleryDelete === img.name}
                <div class="flex gap-1.5 items-center shrink-0">
                  <button
                    type="button"
                    on:click={() => onDelete(img)}
                    disabled={isDeletingGallery}
                    class="py-1 px-2 text-xs font-semibold rounded-lg border transition disabled:opacity-60 disabled:cursor-not-allowed border-[#fb4934]/70 bg-[#9d0006]/35 text-[#fb4934]"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    on:click={() => pendingGalleryDelete = null}
                    class="py-1 px-2 text-xs font-semibold rounded-lg border transition border-[#665c54] text-[#a89984] hover:text-[#ebdbb2]"
                  >
                    Cancel
                  </button>
                </div>
              {:else}
                <button
                  type="button"
                  on:click={() => pendingGalleryDelete = img.name}
                  class="py-1 px-2 text-xs font-semibold rounded-lg border transition shrink-0 border-[#fb4934]/70 bg-[#9d0006]/20 text-[#fb4934] hover:bg-[#9d0006]/35"
                >
                  Remove
                </button>
              {/if}
            {/if}
          </div>
        </div>
      {/each}
    </div>
  {/if}
</section>
