# Gaplek Feature Invariants & Landmines

- **Single Source of Truth:** Cumulative scores are always derived from `entries[]` via `recomputeSessionFromEntries` / `computeStandings`. Never mutate cached totals independently of `entries`.
- **Direct Player Entries:** Each score entry targets one `participantId` with integer `rawPips` in `[1, 168]` and multiplier from `normal` (`1×`), `balak` (`rules.balakMultiplier`), or `double_blank` (`rules.doubleBlankMultiplier`).
- **Live Series Stats:** `matchesWon` and `jebolCount` are derived from `completedMatches[]` plus the current match when `status === 'finished'`. Undoing or deleting a busting entry automatically reverts the win/Jebol count.
- **Undo & Delete Re-open Match:** Removing any entry recalculates every subsequent `totalAfter` and flips `status` back to `'active'` if all totals drop below `rules.targetScore`.
- **Ephemeral TTL:** Persistence uses sliding 24h TTL (`STORAGE_VERSION = 2`); expired or older-schema payloads are purged on load.
