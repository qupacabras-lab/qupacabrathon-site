<script>
  export let submissionsCount
  export let waitlistCount
  export let helpersCount = 0
</script>

<div class="grid gap-4 mt-6 md:grid-cols-2">
  <article class="p-5 rounded-2xl border border-[#504945] bg-[#1d2021]/80">
    <p class="text-xs uppercase tracking-[0.14em] text-[#83a598]">Approved Attendees</p>
    <p class="mt-2 text-3xl font-bold text-[#fbf1c7]">{submissionsCount}</p>
    <p class="mt-2 text-sm text-[#a89984]">Pending approval: {waitlistCount}</p>
    <p class="mt-1 text-sm text-[#a89984]">Helpers / mentors: {helpersCount}</p>
  </article>

  <article class="p-5 rounded-2xl border border-[#504945] bg-[#1d2021]/80">
    <p class="text-xs uppercase tracking-[0.14em] text-[#83a598]">Registrations Dashboard</p>
    <p class="mt-2 text-sm text-[#d5c4a1]">View, search, filter, and remove registration records.</p>
    <a href="/admin/submissions" class="inline-flex justify-center items-center py-2 px-4 mt-4 text-sm font-bold rounded-xl transition bg-[#d79921] text-[#1d2021] hover:bg-[#fabd2f]">Open Registrations</a>
  </article>
</div>
