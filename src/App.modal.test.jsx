import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { sampleList } from './sources/sampleSource';

it('shows every option in the list when its name is clicked, and closes again', async () => {
  const user = userEvent.setup();
  render(<App />);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: sampleList.name }));
  const dialog = screen.getByRole('dialog', { name: sampleList.name });
  expect(within(dialog).getAllByRole('listitem')).toHaveLength(sampleList.items.length);
  expect(within(dialog).getByText('Sunrise Diner')).toBeInTheDocument();

  let file;
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
    file = this.download;
  });
  await user.click(within(dialog).getByRole('button', { name: 'Download JSON' }));
  expect(file).toBe('sample-food-list.json');
  vi.restoreAllMocks();

  await user.click(within(dialog).getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
