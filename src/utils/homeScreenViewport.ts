/**
 * iOS can give an app opened from the home screen a page that is shorter than
 * the screen, by exactly the height of the status bar (WebKit bug 313800). The
 * strip left over at the bottom shows the page's colour and can't hold anything.
 * The home indicator sits in that strip, so keeping clear of it inside the page
 * as well would waste the same space twice.
 *
 * App.css asks iOS for the full height, which it gives a moment after opening.
 * This covers the time until then, and any iOS version that doesn't.
 */

interface Screen {
  isStandalone: boolean;
  screenWidth: number;
  screenHeight: number;
  pageWidth: number;
  pageHeight: number;
  /** The status bar, when it lies over the page */
  insetTop: number;
}

export const isPageShort = (s: Screen): boolean => {
  const isPortrait = s.pageWidth === Math.min(s.screenWidth, s.screenHeight);
  const missing = Math.max(s.screenWidth, s.screenHeight) - s.pageHeight;
  return s.isStandalone && isPortrait && s.insetTop > 0 && Math.abs(missing - s.insetTop) <= 1;
};

const measureInsetTop = (): number => {
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;height:env(safe-area-inset-top,0px)';
  document.body.appendChild(probe);
  const height = probe.getBoundingClientRect().height;
  probe.remove();
  return height;
};

/** Marks the page while it is short, for the styles in App.css. */
export const watchHomeScreenViewport = (): void => {
  // Only iOS has this property
  if (!(navigator as Navigator & { standalone?: boolean }).standalone) return;
  const update = () => {
    const isShort = isPageShort({
      isStandalone: true,
      screenWidth: window.screen.width,
      screenHeight: window.screen.height,
      pageWidth: window.innerWidth,
      pageHeight: window.innerHeight,
      insetTop: measureInsetTop(),
    });
    document.documentElement.classList.toggle('is-page-short', isShort);
  };
  document.documentElement.classList.add('is-home-screen-app');
  update();
  window.addEventListener('resize', update);
  // iOS can settle on the final height a moment after opening or returning
  window.addEventListener('pageshow', update);
  document.addEventListener('visibilitychange', update);
};
