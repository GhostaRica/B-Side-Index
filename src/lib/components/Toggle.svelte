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

<style>
  .toggle {
    display: grid;
    grid-template-columns: 28px 1fr;
    gap: 8px;
    align-items: start;
    cursor: pointer;
  }
  input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }
  .track {
    position: relative;
    width: 28px;
    height: 14px;
    margin-top: 3px;
    border-radius: 999px;
    background: var(--surface-hover);
    transition: background 0.15s;
  }
  .track::after {
    content: "";
    position: absolute;
    top: 2px;
    left: 2px;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--muted);
    transition: transform 0.15s, background 0.15s;
  }
  input:checked + .track {
    background: var(--on);
  }
  input:checked + .track::after {
    transform: translateX(14px);
    background: #fff;
  }
  input:focus-visible + .track {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .desc {
    color: var(--muted);
    font-size: 12px;
  }
</style>
