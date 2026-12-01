import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App.tsx';
import { ACTIVE_SESSION_STORAGE_KEY } from './core/storage/ephemeralStorage.ts';

describe('Game Scoreboard Gaplek UI flow', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('given_fresh_app_when_tapping_player_cards_and_tracking_series_then_full_flow_works', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    // 1. Fresh app loads on Game Selection first
    expect(screen.getByRole('heading', { name: 'Choose a Game' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /play gaplek/i }));
    expect(screen.getByRole('heading', { name: 'New Gaplek Match' })).toBeInTheDocument();

    // 2. Start default 4-player Gaplek match (Match #1)
    await user.click(screen.getByRole('button', { name: /start gaplek match/i }));
    expect(screen.getByText('Match #1')).toBeInTheDocument();
    expect(screen.getByText(/no scores yet/i)).toBeInTheDocument();

    // 3. Tap Player 2 card to open modal, auto-focus score textbox, and add 25 pips (Normal 1x)
    await user.click(
      screen.getByRole('button', { name: /add score for player 2/i }),
    );
    const p2Dialog1 = screen
      .getByRole('heading', { name: /add score · player 2/i })
      .closest('dialog')!;
    const pipInput1 = within(p2Dialog1).getByLabelText(/remaining pips/i);
    expect(pipInput1).toHaveFocus();
    await user.type(pipInput1, '25');
    await user.click(within(p2Dialog1).getByRole('button', { name: /add \+25 → 25/i }));

    expect(screen.getByText('Score Log (1)')).toBeInTheDocument();
    expect(localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY)).not.toBeNull();

    // 4. Navigate back to Games and Resume Match without losing score
    await user.click(screen.getByRole('button', { name: /back to game selection/i }));
    expect(screen.getByText(/match #1 · 1 score/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /resume match/i }));
    expect(screen.getByText('Score Log (1)')).toBeInTheDocument();

    // 5. Tap Player 2 card again, choose Balak (2x), keep focus on textbox, add 40 (+80 -> 105, triggers Jebol!)
    await user.click(
      screen.getByRole('button', { name: /add score for player 2/i }),
    );
    const p2Dialog2 = screen
      .getByRole('heading', { name: /add score · player 2/i })
      .closest('dialog')!;
    await user.click(within(p2Dialog2).getByRole('button', { name: /balak \(2×\)/i }));
    const pipInput2 = within(p2Dialog2).getByLabelText(/remaining pips/i);
    expect(pipInput2).toHaveFocus();
    await user.type(pipInput2, '40');
    await user.click(
      within(p2Dialog2).getByRole('button', { name: /add \+80 → 105 · jebol!/i }),
    );

    expect(screen.getByRole('heading', { name: /match #1 over/i })).toBeInTheDocument();
    expect(screen.getByText('JEBOL')).toBeInTheDocument();
    expect(screen.getByText('Player 1: 1')).toBeInTheDocument();

    // 6. Undo Last re-opens Match #1 and reverts live series win
    await user.click(screen.getByRole('button', { name: /undo last/i }));
    expect(screen.getByText('Score Log (1)')).toBeInTheDocument();
    expect(screen.getByText('Player 1: 0')).toBeInTheDocument();

    // 7. Re-trigger Jebol, reload page to verify persistence, then advance to Match #2
    await user.click(
      screen.getByRole('button', { name: /add score for player 2/i }),
    );
    const p2Dialog3 = screen
      .getByRole('heading', { name: /add score · player 2/i })
      .closest('dialog')!;
    await user.click(within(p2Dialog3).getByRole('button', { name: /balak \(2×\)/i }));
    await user.type(within(p2Dialog3).getByLabelText(/remaining pips/i), '40');
    await user.click(
      within(p2Dialog3).getByRole('button', { name: /add \+80 → 105 · jebol!/i }),
    );

    unmount();
    render(<App />);
    expect(screen.getByRole('heading', { name: /match #1 over/i })).toBeInTheDocument();

    // 8. Start Next Match -> Match #2 starts at 0 while Match History (1) & wins persist
    await user.click(
      screen.getByRole('button', { name: /next match \(match #2\)/i }),
    );
    expect(screen.getByText('Match #2')).toBeInTheDocument();
    expect(screen.getByText('Match History (1)')).toBeInTheDocument();
    expect(screen.getByText('Player 1: 1')).toBeInTheDocument();
    expect(screen.getByText(/no scores yet/i)).toBeInTheDocument();

    // 9. Reset Match from Settings returns to Game Selection
    await user.click(screen.getByRole('button', { name: /open settings/i }));
    await user.click(screen.getByRole('button', { name: /reset match/i }));
    const confirmDialog = screen
      .getByRole('heading', { name: /reset current match\?/i })
      .closest('dialog')!;
    await user.click(within(confirmDialog).getByRole('button', { name: /^reset match$/i }));

    expect(screen.getByRole('heading', { name: 'Choose a Game' })).toBeInTheDocument();
  });
});
