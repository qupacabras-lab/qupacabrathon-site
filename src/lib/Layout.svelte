<main class="relative min-h-screen overflow-x-hidden bg-[#282828] text-[#ebdbb2] {className}">
  <div class="fixed inset-0 z-0 pointer-events-none">
    <div
      class="absolute inset-0 bg-center bg-cover grayscale"
      style="background-image: url('/lake-background.jpg');"
    ></div>
    <div class="absolute inset-0 bg-[#1d2021]/72"></div>
    <div class="absolute top-0 left-0 w-80 h-80 rounded-full bg-[#458588]/18 blur-3xl"></div>
    <div class="absolute right-0 bottom-12 w-72 h-72 rounded-full bg-[#b16286]/18 blur-3xl"></div>
  </div>
  <slot />
</main>

<script>
  let className = ''
  export { className as class }
</script>
