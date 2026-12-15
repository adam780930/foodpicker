import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

const resultRegion = () => within(screen.getByRole('region', { name: 'Result' }));
const goodList = {
  version: 1,
  name: 'My Spots',
  items: [
    { id: 'a', name: 'Alpha', cuisine: 'Thai', meals: ['breakfast', 'lunch', 'dinner'], price: 1 },
    { id: 'b', name: 'Beta', cuisine: 'Thai', meals: ['breakfast', 'lunch', 'dinner'], price: 3 },
    { id: 'c', name: 'Gamma', cuisine: 'Pizza', meals: ['breakfast', 'lunch', 'dinner'], price: 2 },
  ],
};
const jsonFile = (obj, name = 'list.json') => new File([typeof obj === 'string' ? obj : JSON.stringify(obj)], name, { type: 'application/json' });

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete window.matchMedia;
});

describe('importing a list', () => {
  it('replaces the list, remembers it across reloads, and can reset', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    expect(screen.getByTestId('list-summary')).toHaveTextContent('(sample)');

    await user.upload(screen.getByLabelText('Import JSON file'), jsonFile(goodList));
    expect(await screen.findByText('My Spots')).toBeInTheDocument();
    expect(screen.getByTestId('list-summary')).toHaveTextContent('3 options');

    unmount();
    render(<App />); // simulated page reload
    expect(screen.getByTestId('list-summary')).toHaveTextContent('My Spots');

    await user.click(screen.getByRole('button', { name: 'Reset to sample' }));
    expect(screen.getByTestId('list-summary')).toHaveTextContent('(sample)');
    expect(screen.getByRole('button', { name: 'Reset to sample' })).toBeDisabled();
  });

  it('shows readable errors for an invalid file and keeps the current list', async () => {
    const user = userEvent.setup();
    render(<App />);
    const before = screen.getByTestId('list-summary').textContent;
    await user.upload(screen.getByLabelText('Import JSON file'), jsonFile({ version: 1, items: [{ id: 'a', name: 'A', meals: ['brunch'] }] }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('items[0].meals[0]');
    expect(alert).toHaveTextContent('unchanged');
    expect(screen.getByTestId('list-summary').textContent).toBe(before);
  });

  it('shows an error for a file that is not JSON', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.upload(screen.getByLabelText('Import JSON file'), jsonFile('hello'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Not valid JSON');
  });

  it('loads a list from a URL', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, text: async () => JSON.stringify(goodList) }));
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText('List URL'), 'https://example.com/list.json');
    await user.click(screen.getByRole('button', { name: 'Load URL' }));
    expect(await screen.findByText('My Spots')).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it('shows a helpful error when nearby search is unavailable', async () => {
    vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition: (ok) => ok({ coords: { latitude: 1, longitude: 2 } }) } });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }));
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Find nearby' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('404');
    vi.unstubAllGlobals();
  });
});

describe('filters, history and repeats', () => {
  async function renderWithList(user) {
    render(<App />);
    await user.upload(screen.getByLabelText('Import JSON file'), jsonFile(goodList));
    await screen.findByText('My Spots');
  }

  it('filters by cuisine', async () => {
    const user = userEvent.setup();
    await renderWithList(user);
    await user.click(screen.getByLabelText('Pizza'));
    for (let i = 0; i < 4; i++) {
      await user.click(screen.getByRole('button', { name: /Pick for me|Re-roll/ }));
      expect(resultRegion().getByText('Gamma')).toBeInTheDocument();
    }
  });

  it('filters by max price and explains when nothing matches', async () => {
    const user = userEvent.setup();
    await renderWithList(user);
    await user.click(screen.getByLabelText('Pizza')); // Gamma costs $$
    await user.click(screen.getByRole('radio', { name: '$' }));
    expect(screen.getByRole('status')).toHaveTextContent('with your current filters');
    expect(screen.getByRole('button', { name: 'Pick for me' })).toBeDisabled();
  });

  it('records history, newest first, capped at 10, and can clear it', async () => {
    const user = userEvent.setup();
    await renderWithList(user);
    for (let i = 0; i < 12; i++) {
      await user.click(screen.getByRole('button', { name: /Pick for me|Re-roll/ }));
    }
    const history = within(screen.getByRole('region', { name: 'Recent picks' }));
    expect(history.getAllByRole('listitem')).toHaveLength(10);
    await user.click(history.getByRole('button', { name: 'Clear' }));
    expect(screen.queryByRole('region', { name: 'Recent picks' })).not.toBeInTheDocument();
  });

  it('with "avoid recent" on, never repeats within the last 3 picks', async () => {
    const user = userEvent.setup();
    const four = { ...goodList, items: [...goodList.items, { id: 'd', name: 'Delta', meals: ['breakfast', 'lunch', 'dinner'] }] };
    render(<App />);
    await user.upload(screen.getByLabelText('Import JSON file'), jsonFile(four));
    await screen.findByText('My Spots');
    await user.click(screen.getByText('More filters'));
    await user.click(screen.getByLabelText('Avoid my last 3 picks'));

    const picks = [];
    for (let i = 0; i < 12; i++) {
      await user.click(screen.getByRole('button', { name: /Pick for me|Re-roll/ }));
      picks.push(['Alpha', 'Beta', 'Gamma', 'Delta'].find((n) => resultRegion().queryByText(n)));
    }
    for (let i = 3; i < picks.length; i++) {
      expect(picks.slice(i - 3, i)).not.toContain(picks[i]);
    }
  });

  it('keeps working when the avoid window covers every option', async () => {
    const user = userEvent.setup();
    await renderWithList(user); // 3 options, avoid last 3 => must relax
    await user.click(screen.getByText('More filters'));
    await user.click(screen.getByLabelText('Avoid my last 3 picks'));
    let previous;
    for (let i = 0; i < 8; i++) {
      await user.click(screen.getByRole('button', { name: /Pick for me|Re-roll/ }));
      const shown = ['Alpha', 'Beta', 'Gamma'].find((n) => resultRegion().queryByText(n));
      expect(shown).toBeDefined();
      expect(shown).not.toBe(previous);
      previous = shown;
    }
  });
});

describe('spin animation', () => {
  it('shuffles before showing the result when motion is allowed', async () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: false });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Pick for me' })); // sync: RTL's async helpers wait on the faked setTimeout
    expect(screen.getByRole('region', { name: 'Result' })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: 'Pick for me' })).toBeDisabled();

    // Each tick schedules the next from an effect, so advance one tick per act().
    for (let i = 0; i < 12; i++) {
      await act(async () => {
        vi.advanceTimersByTime(80);
      });
    }
    expect(screen.getByRole('region', { name: 'Result' })).toHaveAttribute('aria-busy', 'false');
    expect(screen.getByRole('button', { name: 'Re-roll' })).toBeEnabled();
  });

  it('is skipped when the user prefers reduced motion', async () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: true });
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Pick for me' }));
    expect(screen.getByRole('button', { name: 'Re-roll' })).toBeEnabled();
  });
});

describe('restaurant links', () => {
  const origin = { lat: 40.75, lng: -73.98, label: 'Times Sq, New York', placeId: 'areaId' };
  const list = { version: 1, name: 'Nearby', origin, items: [{ id: 'p', placeId: 'ChIJabc', name: 'Alpha', meals: ['breakfast', 'lunch', 'dinner'] }] };

  it('opens Google Maps directions from the search origin in a new tab, in the result, history and list', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.upload(screen.getByLabelText('Import JSON file'), jsonFile(list));
    await screen.findByText('Nearby');
    await user.click(screen.getByRole('button', { name: 'Pick for me' }));

    const check = (link) => {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
      const params = new URL(link.href).searchParams;
      expect(params.get('destination')).toBe('Alpha');
      expect(params.get('destination_place_id')).toBe('ChIJabc');
      expect(params.get('origin')).toBe('Times Sq, New York');
    };
    check(await resultRegion().findByRole('link', { name: 'Alpha' }));
    check(within(screen.getByRole('region', { name: 'Recent picks' })).getByRole('link', { name: 'Alpha' }));

    await user.click(screen.getByRole('button', { name: 'Nearby' }));
    check(within(screen.getByRole('dialog', { name: 'Nearby' })).getByRole('link', { name: 'Alpha' }));
  });
});
