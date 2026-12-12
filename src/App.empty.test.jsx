import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

vi.mock('../data/restaurants.sample.json', () => ({
  default: {
    version: 1,
    name: 'Tiny list',
    items: [{ id: 'a', name: 'Only Dinner Place', meals: ['dinner'], days: ['mon'], fastFood: true }],
  },
}));

describe('App empty state', () => {
  it('explains the problem and disables the pick button', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 13, 8)); // Sunday breakfast
    render(<App />);
    expect(screen.getByRole('status')).toHaveTextContent('No breakfast spots on Sunday');
    expect(screen.getByRole('button', { name: 'Pick for me' })).toBeDisabled();
    vi.useRealTimers();
  });

  it('recovers when the filters change to a matching combo', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 13, 8));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<App />);
    await user.click(screen.getByRole('radio', { name: 'Mon' }));
    await user.click(screen.getByRole('radio', { name: 'Dinner' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Pick for me' }));
    expect(within(screen.getByRole('region', { name: 'Result' })).getByText('Only Dinner Place')).toBeInTheDocument();
    vi.useRealTimers();
  });
});
