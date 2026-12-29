import posthog from 'posthog-js';

vi.mock('posthog-js', () => ({ default: { init: vi.fn(), capture: vi.fn() } }));

/** Opens the app at an address, with nothing sent yet. */
const openAt = async (hostname: string) => {
  vi.resetModules();
  vi.mocked(posthog.init).mockClear();
  vi.mocked(posthog.capture).mockClear();
  vi.stubGlobal('location', { hostname });
  vi.stubEnv('REACT_APP_POSTHOG_KEY', 'phc_test');
  const analytics = await import('../analytics');
  const client = (await import('posthog-js')).default;
  analytics.startAnalytics();
  analytics.track('opened view', { view: 'journal' });
  return client;
};

describe('analytics', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('reports from the live app, without recording clicks or sessions', async () => {
    const client = await openAt('hitmaker.tryuseless.com');
    expect(client.init).toHaveBeenCalledWith(
      'phc_test',
      expect.objectContaining({
        autocapture: false,
        capture_dead_clicks: false,
        disable_session_recording: true,
        persistence: 'memory',
      })
    );
    expect(client.capture).toHaveBeenCalledWith('opened view', { view: 'journal' }, undefined);
  });

  it.each(['hitmaker-git-feat-x-tryuseless.vercel.app', 'localhost'])(
    'sends nothing from %s',
    async hostname => {
      const client = await openAt(hostname);
      expect(client.init).not.toHaveBeenCalled();
      expect(client.capture).not.toHaveBeenCalled();
    }
  );
});
