<script lang="ts">
  import Languages from "@lucide/svelte/icons/languages";
  import Card from "@/lib/components/Card.svelte";
  import Note from "@/lib/components/Note.svelte";
</script>

<Card title="Kanji dictionary" icon={Languages}>
  <p>
    Lets matching read kanji, so a video by <b>東京真中</b> can match <b>Tokyo Manaka</b> in your library. Uses the
    IPADIC dictionary from kuromoji.js (about 18 MB), downloaded once and stored in the extension.
  </p>
  <Note>Readings are a best guess, especially for names, so they're tried next to the original text.</Note>
  <div><button>Download dictionary</button></div>
</Card>

<style>
  p {
    margin: 0;
  }
</style>
