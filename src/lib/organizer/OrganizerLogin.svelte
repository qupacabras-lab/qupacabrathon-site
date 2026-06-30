<script>
  export let accessDenied
  export let authError
  export let isSigningIn
  export let email
  export let password
  export let onSignIn
  export let onSignOut
</script>

{#if accessDenied}
  <div class="p-6 mt-8 rounded-2xl border border-[#d79921]/50 bg-[#d79921]/10">
    <p class="text-lg font-semibold text-[#fabd2f]">Organizer access not granted</p>
    <p class="mt-2 text-sm text-[#d5c4a1]">You are signed in, but this account has not been granted organizer access. Ask an administrator to add your account to the organizer list.</p>
    <button
      type="button"
      on:click={onSignOut}
      class="inline-flex justify-center items-center py-2 px-4 mt-4 text-sm font-semibold rounded-xl border transition border-[#665c54] text-[#d5c4a1] hover:border-[#fb4934] hover:text-[#fb4934]"
    >
      Sign out
    </button>
  </div>
{:else}
  <p class="mt-3 text-sm text-[#a89984]">Organizer access required. Sign in with your Supabase account.</p>

  <form class="mt-6 space-y-3 max-w-sm" on:submit={onSignIn}>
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
      {isSigningIn ? 'Signing in...' : 'Sign In'}
    </button>
  </form>
{/if}
