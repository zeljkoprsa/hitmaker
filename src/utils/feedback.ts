export const FEEDBACK_EMAIL = 'hi@tryuseless.com';

/** Opens an email with the device details below the space to write in, where
 *  the sender can see them and take them out. */
export const feedbackMailto = (): string => {
  const body = [
    '',
    '',
    '',
    '---',
    'This helps us find problems. Delete it if you prefer.',
    `Browser: ${navigator.userAgent}`,
    `Window: ${window.innerWidth} x ${window.innerHeight}`,
  ].join('\r\n');
  return `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent('Hitmaker feedback')}&body=${encodeURIComponent(body)}`;
};
