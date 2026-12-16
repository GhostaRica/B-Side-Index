<!-- One library track: cover, title, how well it matches, details and file quality. -->
<script lang="ts">
  import type { MatchedTrack } from "@/features/matching";
  import type { Track } from "@/features/provider";
  import Cover from "./Cover.svelte";

  let { track }: { track: Track | MatchedTrack } = $props();

  const matched = $derived("match" in track ? track : null);

  function formatDuration(seconds: number | undefined) {
    if (!seconds) {
      return "";
    }

    const minutes = Math.floor(seconds / 60);
    const rest = String(Math.round(seconds) % 60).padStart(2, "0");
    return `${minutes}:${rest}`;
  }

  function details(track: Track) {
    const album = track.album && track.year ? `${track.album} (${track.year})` : track.album;
    const parts = [track.artists.join(", "), album, formatDuration(track.duration)];
    return parts.filter(Boolean).join(" · ");
  }

  /** "FLAC · 1011 kbps" */
  function quality(track: Track) {
    const parts = [track.format?.toUpperCase(), track.bitRate ? `${track.bitRate} kbps` : ""];
    return parts.filter(Boolean).join(" · ");
  }
</script>

<div class="track">
  <Cover coverArt={track.coverArt} />
  <div class="info">
    <div class="title">
      {track.title}
      {#if matched}
        <span class="tag {matched.match}">{matched.match}</span>
        {#if matched.durationMatch && !matched.artistMatch}
          <span class="tag" title="The artist differs, but title and length match">by length</span>
        {/if}
      {/if}
    </div>
    <div class="details">{details(track)}</div>
    {#if quality(track)}
      <div class="quality">{quality(track)}</div>
    {/if}
  </div>
</div>

<style lang="scss">
  .track {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 8px 0;

    &:not(:first-child) {
      border-top: 1px solid var(--border);
    }
  }

  .info {
    flex: 1;
    min-width: 0;
  }

  .title {
    font-weight: 500;
  }

  .details {
    color: var(--muted);
    font-size: 12px;
  }

  .quality {
    color: var(--muted);
    font-size: 11px;
    opacity: 0.8;
  }

  .tag {
    margin-left: 6px;
    padding: 1px 6px;
    border-radius: 4px;
    background: var(--surface-hover);
    color: var(--text);
    font-size: 10px;
    font-weight: 400;
    vertical-align: 1px;

    &.found,
    &.maybe,
    &.similar,
    &.weak {
      color: var(--on-status);
    }

    &.found {
      background: var(--found);
    }

    &.maybe {
      background: var(--maybe);
    }

    &.similar {
      background: var(--similar);
    }

    &.weak {
      background: var(--weak);
    }
  }
</style>
