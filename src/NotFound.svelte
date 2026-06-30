<script>
  import Layout from './lib/Layout.svelte'
</script>

<Layout class="py-10 px-6 md:px-10">
  <section class="flex relative z-10 flex-col justify-center items-center p-8 mx-auto w-full max-w-lg text-center rounded-3xl border shadow-xl md:p-10 min-h-[70vh] border-[#504945] bg-[#32302f]/90 shadow-black/35 backdrop-blur">
    <p class="font-['Space_Grotesk',_ui-sans-serif,_sans-serif] text-7xl font-bold text-[#fbf1c7] md:text-8xl">404</p>
    <h1 class="mt-4 font-['Space_Grotesk',_ui-sans-serif,_sans-serif] text-2xl font-bold text-[#d5c4a1]">Page not found</h1>
    <p class="mt-3 text-sm text-[#a89984]">The page you are looking for does not exist or may have moved.</p>
    <a
      href="/"
      class="py-2 px-4 mt-8 text-sm font-semibold rounded-lg border transition border-[#665c54] text-[#d5c4a1] hover:border-[#83a598] hover:text-[#83a598]"
    >
      Back to Home
    </a>
  </section>
</Layout>
