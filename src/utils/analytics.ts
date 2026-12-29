import posthog, { CaptureResult } from 'posthog-js';

import { MetronomeSetup, TempoRamp } from '../core/types/SessionTypes';

/** Test versions and local builds have other addresses, and send nothing. */
export const LIVE_HOST = 'hitmaker.tryuseless.com';

/** Sign-in and password-reset links put live session tokens in the URL
 *  fragment for a moment, and analytics record URLs. */
const TOKEN_FRAGMENT = /#[^\s"']*(?:access_token|refresh_token|provider_token)=[^\s"']*/g;

const scrub = (value: unknown): unknown => {
  if (typeof value === 'string') return value.replace(TOKEN_FRAGMENT, '');
  if (Array.isArray(value)) return value.map(scrub);
  if (value && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, scrub(v)]));
  }
  return value;
};

/** PostHog `before_send` hook: strips URL fragments that carry tokens. */
export const scrubAuthTokens = (event: CaptureResult | null): CaptureResult | null =>
  event && (scrub(event) as CaptureResult);

let isOn = false;

/** Call before the app renders, so that no early event is missed. */
export const startAnalytics = (): void => {
  const key = import.meta.env.REACT_APP_POSTHOG_KEY;
  if (!key || window.location.hostname !== LIVE_HOST) return;

  posthog.init(key, {
    api_host: import.meta.env.REACT_APP_POSTHOG_HOST || 'https://eu.i.posthog.com',
    capture_exceptions: true,
    // The privacy policy promises anonymous usage events only
    disable_session_recording: true,
    // It also says cookies and storage are only for sign-in and preferences.
    // So nothing is kept on the device, and every page load counts as a new visitor.
    persistence: 'memory',
    // Recorded clicks carry the text and labels of what was clicked, which
    // include the names people give their setups and ramps. track() replaces them.
    autocapture: false,
    capture_dead_clicks: false,
    before_send: scrubAuthTokens,
    // We use no feature flags, and that request would resend the first
    // URL a visitor opened without going through before_send
    advanced_disable_flags: true,
  });
  isOn = true;
};

/** Everything the app reports, with what is sent along. Never add text that
 *  people typed, such as names and notes. */
interface AnalyticsEvents {
  'started playing': PlayingProperties;
  'stopped playing': PlayingProperties & { seconds: number };
  'finished timer': { minutes: number };
  'saved setup': SetupProperties;
  'opened setup': SetupProperties;
  'saved ramp': RampProperties;
  'started ramp': RampProperties & { is_warm_up: boolean };
  'finished ramp': RampProperties & { is_warm_up: boolean };
  'stopped ramp early': RampProperties & { is_warm_up: boolean; reached_bpm?: number };
  'opened view': { view: string };
}

type SetupProperties = ReturnType<typeof setupProperties>;
type RampProperties = ReturnType<typeof rampProperties>;
type PlayingProperties = SetupProperties & { in_ramp: boolean; timer_minutes: number };

export const setupProperties = (setup: Omit<MetronomeSetup, 'accents'>) => ({
  tempo: setup.tempo,
  time_signature: `${setup.timeSignature.beats}/${setup.timeSignature.noteValue}`,
  notes: setup.subdivision,
  polyrhythm: setup.polyrhythm,
  sound: setup.soundId,
});

export const rampProperties = (ramp: TempoRamp) => ({
  start_bpm: ramp.startBpm,
  end_bpm: ramp.endBpm,
  increment: ramp.increment,
  minutes_per_step: ramp.minutesPerStep,
  notes: ramp.subdivision,
});

export const track = <Name extends keyof AnalyticsEvents>(
  name: Name,
  properties: AnalyticsEvents[Name],
  /** For events sent while the page closes */
  isLeaving = false
): void => {
  if (!isOn) return;
  posthog.capture(
    name,
    properties,
    isLeaving ? { transport: 'sendBeacon', send_instantly: true } : undefined
  );
};
