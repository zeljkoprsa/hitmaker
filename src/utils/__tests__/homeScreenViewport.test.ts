import { isPageShort } from '../homeScreenViewport';

// An iPhone 14, as in the screenshot that showed the problem
const iPhone = {
  isStandalone: true,
  screenWidth: 390,
  screenHeight: 844,
  pageWidth: 390,
  pageHeight: 797,
  insetTop: 47,
};

describe('isPageShort', () => {
  it('recognises a page short by the status bar', () => {
    expect(isPageShort(iPhone)).toBe(true);
    // iPhone 16 Pro, measured in WebKit bug 313800
    expect(
      isPageShort({
        ...iPhone,
        pageWidth: 402,
        screenWidth: 402,
        screenHeight: 874,
        pageHeight: 812,
        insetTop: 62,
      })
    ).toBe(true);
  });

  it('leaves every other case alone', () => {
    // iOS gives the page the whole screen
    expect(isPageShort({ ...iPhone, pageHeight: 844 })).toBe(false);
    // The page starts below the status bar and does reach the bottom
    expect(isPageShort({ ...iPhone, insetTop: 0 })).toBe(false);
    expect(isPageShort({ ...iPhone, isStandalone: false })).toBe(false);
    // The keyboard is open
    expect(isPageShort({ ...iPhone, pageHeight: 480 })).toBe(false);
    // Sideways, where the screen still reports its upright size
    expect(isPageShort({ ...iPhone, pageWidth: 844, pageHeight: 343, insetTop: 0 })).toBe(false);
  });
});
