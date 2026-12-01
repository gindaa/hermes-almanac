import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GAPLEK_RULES,
  applyScoreEntry,
  computeStandings,
  createGaplekSession,
  deleteScoreEntry,
  previewScoreEntry,
  resetCurrentMatchOnly,
  startNextMatch,
  undoLastEntry,
} from './scoring.ts';

function make4PlayerSession(targetScore = 100) {
  return createGaplekSession({
    mode: 'individual',
    rules: { ...DEFAULT_GAPLEK_RULES, targetScore },
    participants: [
      { name: 'Adi' },
      { name: 'Budi' },
      { name: 'Cici' },
      { name: 'Dedi' },
    ],
    now: 1_000_000,
  });
}

describe('Gaplek direct player scoring & match series', () => {
  it('given_normal_balak_and_double_blank_entries_when_applied_to_player_then_multipliers_accumulate', () => {
    let session = make4PlayerSession(200);
    session = applyScoreEntry(session, {
      participantId: 'p_2',
      finishType: 'normal',
      rawPips: 12,
    });
    session = applyScoreEntry(session, {
      participantId: 'p_2',
      finishType: 'balak',
      rawPips: 10,
    });
    session = applyScoreEntry(session, {
      participantId: 'p_3',
      finishType: 'double_blank',
      rawPips: 11,
    });

    expect(session.entries).toHaveLength(3);
    const { standings } = computeStandings(session);
    expect(standings.map((s) => s.total)).toEqual([0, 32, 33, 0]);
    expect(standings[1].lastDelta).toBe(20);
    expect(session.status).toBe('active');
  });

  it('given_invalid_pips_or_unknown_participant_when_previewed_then_validation_fails', () => {
    const session = make4PlayerSession();

    expect(
      previewScoreEntry(session, {
        participantId: 'unknown',
        finishType: 'normal',
        rawPips: 10,
      }).valid,
    ).toBe(false);

    for (const badPip of [0, -5, 169, 2.5, NaN]) {
      const preview = previewScoreEntry(session, {
        participantId: 'p_1',
        finishType: 'normal',
        rawPips: badPip,
      });
      expect(preview.valid).toBe(false);
      expect(preview.error).toBeTruthy();
    }
  });

  it('given_2v2_partners_session_when_scores_added_then_team_totals_and_members_tracked', () => {
    let session = createGaplekSession({
      mode: 'partners',
      rules: DEFAULT_GAPLEK_RULES,
      participants: [
        { name: 'Garuda', members: ['Adi', 'Budi'] },
        { name: 'Elang', members: ['Cici', 'Dedi'] },
      ],
    });

    session = applyScoreEntry(session, {
      participantId: 'p_2',
      finishType: 'balak',
      rawPips: 32,
    });

    const { standings } = computeStandings(session);
    expect(standings[0].participant.members).toEqual(['Adi', 'Budi']);
    expect(standings[0].total).toBe(0);
    expect(standings[1].total).toBe(64);
  });

  it('given_jebol_triggered_when_undone_then_status_reopens_and_live_series_win_reverts', () => {
    let session = make4PlayerSession(100);
    session = applyScoreEntry(session, {
      participantId: 'p_2',
      finishType: 'normal',
      rawPips: 40,
    });
    session = applyScoreEntry(session, {
      participantId: 'p_3',
      finishType: 'normal',
      rawPips: 15,
    });
    session = applyScoreEntry(session, {
      participantId: 'p_2',
      finishType: 'balak',
      rawPips: 35,
    });

    expect(session.status).toBe('finished');
    let result = computeStandings(session);
    expect(result.bustedIds).toEqual(['p_2']);
    expect(result.leaderIds).toEqual(['p_1', 'p_4']);
    expect(result.totalTrackedMatches).toBe(1);
    expect(result.standings.map((s) => s.matchesWon)).toEqual([1, 0, 0, 1]);
    expect(result.standings.map((s) => s.jebolCount)).toEqual([0, 1, 0, 0]);

    // Undo reverts Jebol and live series win/jebol counts
    session = undoLastEntry(session);
    expect(session.status).toBe('active');
    result = computeStandings(session);
    expect(result.totalTrackedMatches).toBe(0);
    expect(result.standings.map((s) => s.matchesWon)).toEqual([0, 0, 0, 0]);
    expect(result.standings.map((s) => s.jebolCount)).toEqual([0, 0, 0, 0]);
  });

  it('given_middle_entry_deleted_when_recomputed_then_totals_renumber_and_reopen_match', () => {
    let session = make4PlayerSession(100);
    session = applyScoreEntry(session, {
      participantId: 'p_2',
      finishType: 'normal',
      rawPips: 40,
    });
    session = applyScoreEntry(session, {
      participantId: 'p_2',
      finishType: 'normal',
      rawPips: 30,
    });
    session = applyScoreEntry(session, {
      participantId: 'p_2',
      finishType: 'balak',
      rawPips: 20,
    });
    expect(session.status).toBe('finished');

    const secondEntryId = session.entries[1].id;
    const afterDelete = deleteScoreEntry(session, secondEntryId);
    expect(afterDelete.status).toBe('active');
    expect(afterDelete.entries.map((e) => e.entryNumber)).toEqual([1, 2]);
    expect(afterDelete.entries[1].totalAfter).toBe(80);
  });

  it('given_completed_matches_when_startNextMatch_and_resetCurrentMatchOnly_then_series_accumulates', () => {
    let session = make4PlayerSession(50);

    // Match 1: p_2 busts (60), p_1, p_3, p_4 tie at 0 -> wait give p_3/p_4 small scores so p_1 wins alone
    session = applyScoreEntry(session, {
      participantId: 'p_3',
      finishType: 'normal',
      rawPips: 10,
    });
    session = applyScoreEntry(session, {
      participantId: 'p_4',
      finishType: 'normal',
      rawPips: 15,
    });
    session = applyScoreEntry(session, {
      participantId: 'p_2',
      finishType: 'balak',
      rawPips: 30,
    });
    expect(session.status).toBe('finished');

    // Advance to Match 2
    session = startNextMatch(session, 2_000_000);
    expect(session.currentMatchNumber).toBe(2);
    expect(session.status).toBe('active');
    expect(session.entries).toHaveLength(0);
    expect(session.completedMatches).toHaveLength(1);
    expect(session.completedMatches[0].winnerIds).toEqual(['p_1']);
    expect(session.completedMatches[0].bustedIds).toEqual(['p_2']);

    // Add partial score in Match 2, then clear only current match points
    session = applyScoreEntry(session, {
      participantId: 'p_1',
      finishType: 'normal',
      rawPips: 20,
    });
    session = resetCurrentMatchOnly(session);
    expect(session.currentMatchNumber).toBe(2);
    expect(session.entries).toHaveLength(0);
    expect(session.completedMatches).toHaveLength(1);

    // Finish Match 2: p_3 wins alone
    session = applyScoreEntry(session, {
      participantId: 'p_1',
      finishType: 'normal',
      rawPips: 12,
    });
    session = applyScoreEntry(session, {
      participantId: 'p_2',
      finishType: 'normal',
      rawPips: 8,
    });
    session = applyScoreEntry(session, {
      participantId: 'p_4',
      finishType: 'balak',
      rawPips: 25,
    });
    expect(session.status).toBe('finished');

    const { standings, totalTrackedMatches } = computeStandings(session);
    expect(totalTrackedMatches).toBe(2);
    expect(standings.map((s) => s.matchesWon)).toEqual([1, 0, 1, 0]);
    expect(standings.map((s) => s.jebolCount)).toEqual([0, 1, 0, 1]);
  });
});
