import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

afterEach(() => vi.useRealTimers());

const result = () => within(screen.getByRole('region', { name: 'Result' }));

function mockNow(y, m, d, h) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(y, m, d, h));
}

describe('App', () => {
  it('defaults to today and the current meal', () => {
    mockNow(2026, 11, 13, 8); // Sunday morning
    render(<App />);
    expect(screen.getByRole('radio', { name: 'Sun' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Breakfast' })).toBeChecked();
  });

  it('picks a matching option and re-rolls to a different one', async () => {
    mockNow(2026, 11, 13, 8);
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('checkbox', { name: /include fast food/i }));
    await user.click(screen.getByRole('button', { name: 'Pick for me' }));
    const allowed = ['Cook at home', 'Jade Garden Dim Sum', 'Sunrise Diner', 'Taipei Breakfast Bar'];
    const first = allowed.find((n) => result().queryByText(n));
    expect(first).toBeDefined();

    for (let i = 0; i < 10; i++) {
      await user.click(screen.getByRole('button', { name: 'Re-roll' }));
      const shown = allowed.filter((n) => result().queryByText(n));
      expect(shown).toHaveLength(1);
    }
  });
});
