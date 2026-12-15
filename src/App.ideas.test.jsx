import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { parseFoodList } from './domain/schema';
import { hoursFromPeriods } from './sources/places';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

// Monday 14 December 2026, 12:00.
const mockNoon = () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 14, 12));
};

describe('open now', () => {
  const list = {
    version: 1,
    name: 'Hours',
    items: [{ id: 'late', name: 'Late Only', meals: ['lunch'], hours: [{ day: 'mon', open: '18:00', close: '22:00' }] }],
  };

  it('is hidden when no item has hours', () => {
    render(<App />);
    expect(screen.queryByRole('checkbox', { name: /open now only/i })).not.toBeInTheDocument();
  });

  it('explains when everything is closed, can be turned off, and is skipped for other days', async () => {
    mockNoon();
    localStorage.setItem('foodpicker.list.v1', JSON.stringify(list));
    const user = userEvent.setup();
    render(<App />);
    const toggle = screen.getByRole('checkbox', { name: /open now only/i });
    const pick = screen.getByRole('button', { name: 'Pick for me' });
    expect(toggle).toBeChecked();
    expect(pick).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('closed right now');

    await user.click(screen.getByRole('radio', { name: 'Tue' }));
    await user.click(screen.getByRole('radio', { name: 'Mon' }));
    expect(pick).toBeDisabled();
    await user.click(toggle);
    expect(pick).toBeEnabled();
  });
});

describe('Google hours', () => {
  const t = (day, hour, minute = 0) => ({ day, hour, minute });

  it('maps overnight, always-open and multi-day periods', () => {
    expect(hoursFromPeriods([{ open: t(6, 17), close: t(0, 2) }])).toEqual([{ day: 'sat', open: '17:00', close: '02:00' }]);
    expect(hoursFromPeriods([{ open: t(0, 0) }])).toHaveLength(7);
    expect(hoursFromPeriods([{ open: t(5, 10), close: t(6, 12) }])).toEqual([
      { day: 'fri', open: '10:00', close: '10:00' },
      { day: 'sat', open: '10:00', close: '12:00' },
    ]);
  });
});

describe('search area and range', () => {
  it('searches the typed area with the chosen range and remembers both', async () => {
    const reply = (body) => ({ ok: true, json: async () => body });
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(reply({ area: { lat: 1, lng: 2, label: 'Downtown', placeId: 'areaId' } }))
      .mockResolvedValueOnce(reply({ places: [{ id: 'p', displayName: { text: 'One' } }] }));
    vi.stubGlobal('fetch', fetchFn);
    const user = userEvent.setup();
    const view = render(<App />);
    await user.type(screen.getByLabelText('Search area'), 'downtown');
    await user.selectOptions(screen.getByLabelText('Search range'), '15');
    await user.selectOptions(screen.getByLabelText('Maximum results'), '40');
    await user.click(screen.getByRole('button', { name: 'Find nearby' }));
    expect(await screen.findByText('Within 15 mi of Downtown')).toBeInTheDocument();
    expect(fetchFn.mock.calls[1][0]).toContain('radius=24140&max=40');

    // Directions start at the typed address, not the device location.
    await user.click(screen.getByRole('button', { name: 'Pick for me' }));
    const link = await within(screen.getByRole('region', { name: 'Result' })).findByRole('link', { name: 'One' });
    const params = new URL(link.href).searchParams;
    expect(params.get('origin')).toBe('Downtown');
    expect(params.get('origin_place_id')).toBe('areaId');
    expect(params.get('destination_place_id')).toBe('p');

    view.unmount();
    render(<App />);
    expect(screen.getByLabelText('Search area')).toHaveValue('downtown');
    expect(screen.getByLabelText('Search range')).toHaveValue('15');
    expect(screen.getByLabelText('Maximum results')).toHaveValue('40');
    vi.unstubAllGlobals();
  });
});

describe('list builder', () => {
  it('adds, edits, removes, survives a reload and exports an importable file', async () => {
    let blob;
    URL.createObjectURL = vi.fn((b) => ((blob = b), 'blob:x'));
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const user = userEvent.setup();
    const view = render(<App />);
    await user.click(screen.getByRole('button', { name: 'Build a list' }));
    const add = () => within(screen.getByRole('form', { name: /restaurant/ }));

    await user.click(add().getByRole('button', { name: 'Add to list' }));
    expect(add().getByRole('alert')).toHaveTextContent('Enter a name');

    for (const name of ['Noodle Bar', 'Noodle Bar']) {
      await user.type(add().getByLabelText('Name'), name);
      await user.click(add().getByLabelText('Lunch'));
      await user.click(add().getByRole('button', { name: 'Add to list' }));
    }
    await user.click(screen.getAllByRole('button', { name: 'Edit Noodle Bar' })[0]);
    await user.clear(add().getByLabelText('Name'));
    await user.type(add().getByLabelText('Name'), 'Soup Spot');
    await user.click(add().getByRole('button', { name: 'Save changes' }));
    await user.click(screen.getByRole('button', { name: 'Remove Noodle Bar' }));

    view.unmount();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Build a list' }));
    await user.click(screen.getByRole('button', { name: 'Export my list' }));

    const text = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsText(blob);
    });
    const parsed = parseFoodList(text);
    expect(parsed.ok).toBe(true);
    expect(parsed.data.items.map((i) => i.name)).toEqual(['Soup Spot']);
  });
});
