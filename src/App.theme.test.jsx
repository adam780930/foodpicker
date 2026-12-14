import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

const theme = () => document.documentElement.dataset.theme;

afterEach(() => delete window.matchMedia);

it('follows the system by default, can be overridden, and remembers the choice', async () => {
  let listener;
  const query = {
    matches: true,
    addEventListener: (_, fn) => (listener = fn),
    removeEventListener: () => (listener = undefined),
  };
  window.matchMedia = () => query;
  const user = userEvent.setup();
  const view = render(<App />);
  expect(screen.getByRole('radio', { name: 'System' })).toBeChecked();
  expect(theme()).toBe('dark');

  act(() => {
    query.matches = false;
    listener();
  });
  expect(theme()).toBe('light');

  await user.click(screen.getByRole('radio', { name: 'Dark' }));
  expect(theme()).toBe('dark');
  expect(listener).toBeUndefined(); // no longer following the system

  view.unmount();
  render(<App />);
  expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
  await user.click(screen.getByRole('radio', { name: 'System' }));
  expect(theme()).toBe('light');
});
