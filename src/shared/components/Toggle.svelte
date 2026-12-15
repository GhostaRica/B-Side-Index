<!-- On/off switch with a label and an optional description underneath. -->
<script lang="ts">
  let {
    checked = $bindable(false),
    label,
    description,
  }: { checked?: boolean; label: string; description?: string } = $props();
</script>

<label class="toggle">
  <input type="checkbox" role="switch" bind:checked />
  <span class="track" aria-hidden="true"></span>
  <span class="text">
    <span>{label}</span>
    {#if description}<span class="desc">{description}</span>{/if}
  </span>
</label>

<style lang="scss">
  @use "@/shared/styles/mixins" as *;

  $width: 28px;
  $height: 14px;
  $knob: 10px;
  $inset: ($height - $knob) * 0.5;

  .toggle {
    display: grid;
    grid-template-columns: $width 1fr;
    gap: 8px;
    align-items: start;
    cursor: pointer;
  }

  // The real checkbox stays in the page for keyboard and screen readers, but is invisible
  input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }

  .track {
    position: relative;
    width: $width;
    height: $height;
    margin-top: 3px;
    border-radius: 999px;
    background: var(--surface-hover);
    transition: background 0.15s;

    // the knob
    &::after {
      content: "";
      position: absolute;
      top: $inset;
      left: $inset;
      width: $knob;
      height: $knob;
      border-radius: 50%;
      background: var(--muted);
      transition:
        transform 0.15s,
        background 0.15s;
    }

    input:checked + & {
      background: var(--on);

      &::after {
        transform: translateX($width - $knob - 2 * $inset);
        background: #fff;
      }
    }

    input:focus-visible + & {
      @include focus-ring(2px);
    }
  }

  .text {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .desc {
    @include muted;
  }
</style>
