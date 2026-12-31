import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Menu } from 'lucide-react';
import { useAppStore } from '../store/AppStore';
import {
  DEFAULT_BANNER_IMAGES,
  getTimePeriod,
  isSafeImageUrl,
  TimePeriod,
} from '../store/mediaStore';

export type HeaderVariant =
  | 'home'
  | 'entries'
  | 'calendar'
  | 'members'
  | 'shares'
  | 'budget'
  | 'more';

interface ScreenHeaderProps {
  variant: HeaderVariant;
  title: string;
  subtitle?: string;
  /** Left icon mode: 'menu' opens More on mobile, 'back' navigates to Home, 'none' hides the button */
  leftMode?: 'menu' | 'back' | 'none';
  onLeftClick?: () => void;
  rightActions?: React.ReactNode;
  /** Key figure label shown above main value (e.g. "Left this month") */
  summaryLabel?: string;
  /** Main large white figure (string or ReactNode such as AnimatedNumber) */
  summaryValue?: React.ReactNode;
  /** Plain string/short node for the collapsed sticky bar */
  compactValue?: React.ReactNode;
  /** Optional caption next to or below summaryValue */
  summaryCaption?: React.ReactNode;
  /** Optional visual on the right of the summary strip (e.g. ProgressRing, Flower badge, Avatar) */
  summaryRight?: React.ReactNode;
  /** Optional custom leading visual in the summary strip (e.g. large MemberAvatar or Flower icon) */
  summaryLeading?: React.ReactNode;
  /** Optional extra row inside the header (e.g. month selector chip or calendar prev/next controls) */
  bottomContent?: React.ReactNode;
  /** Optional background banner image override (defaults to live time-of-day / custom banner photo) */
  bannerImageUrl?: string;
  bannerImageAlt?: string;
  /** Whether to show the banner photo background (default: true on all screens) */
  showBanner?: boolean;
  /** Optional subtle controls in the bottom-right corner of the banner (e.g. photo prev/next) */
  bannerOverlayControls?: React.ReactNode;
}

const VARIANT_GRADIENTS: Record<HeaderVariant, { bg: string; glow: string }> = {
  home: {
    bg: 'bg-gradient-to-br from-[#0C4A6E] to-[#0284C7]',
    glow: 'shadow-[0_8px_24px_-10px_rgba(12,74,110,0.28)]',
  },
  entries: {
    bg: 'bg-gradient-to-br from-[#0C4A6E] to-[#0284C7]',
    glow: 'shadow-[0_8px_24px_-10px_rgba(12,74,110,0.24)]',
  },
  calendar: {
    bg: 'bg-gradient-to-br from-[#0C4A6E] to-[#0284C7]',
    glow: 'shadow-[0_8px_24px_-10px_rgba(12,74,110,0.24)]',
  },
  members: {
    bg: 'bg-gradient-to-br from-[#0C4A6E] to-[#0284C7]',
    glow: 'shadow-[0_8px_24px_-10px_rgba(12,74,110,0.24)]',
  },
  shares: {
    bg: 'bg-gradient-to-br from-[#0C4A6E] to-[#0284C7]',
    glow: 'shadow-[0_8px_24px_-10px_rgba(12,74,110,0.24)]',
  },
  budget: {
    bg: 'bg-gradient-to-br from-[#0C4A6E] to-[#0284C7]',
    glow: 'shadow-[0_8px_24px_-10px_rgba(12,74,110,0.24)]',
  },
  more: {
    bg: 'bg-gradient-to-br from-[#0C4A6E] to-[#0284C7]',
    glow: 'shadow-[0_8px_24px_-10px_rgba(12,74,110,0.24)]',
  },
};

export function ScreenHeader({
  variant,
  title,
  subtitle,
  leftMode = 'back',
  onLeftClick,
  rightActions,
  summaryLabel,
  summaryValue,
  compactValue,
  summaryCaption,
  summaryRight,
  summaryLeading,
  bottomContent,
  bannerImageUrl,
  bannerImageAlt,
  showBanner = true,
  bannerOverlayControls,
}: ScreenHeaderProps) {
  const { setScreen, setIsMoreOpen, bannerPrefs, customBanners } = useAppStore();
  const [collapsed, setCollapsed] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [period, setPeriod] = useState<TimePeriod>(() => getTimePeriod());
  const [slideIndex, setSlideIndex] = useState(0);

  useEffect(() => {
    const updatePeriod = () => {
      const next = getTimePeriod();
      setPeriod((prev) => (prev === next ? prev : next));
    };
    updatePeriod();
    const timer = window.setInterval(updatePeriod, 30_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') updatePeriod();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const usingCustomBanners = bannerPrefs.mode === 'custom' && customBanners.length > 0;
  const isRotatingCustom =
    usingCustomBanners && bannerPrefs.selectedId === 'rotate' && customBanners.length > 1;

  useEffect(() => {
    if (slideIndex >= customBanners.length) {
      setSlideIndex(0);
    }
  }, [customBanners.length, slideIndex]);

  useEffect(() => {
    if (bannerImageUrl || !isRotatingCustom) return;
    const ms = Math.max(4, bannerPrefs.rotateSeconds || 12) * 1000;
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % customBanners.length);
    }, ms);
    return () => window.clearInterval(timer);
  }, [bannerImageUrl, isRotatingCustom, bannerPrefs.rotateSeconds, customBanners.length]);

  const resolvedBanner = useMemo(() => {
    if (!showBanner) return { url: '', alt: '' };
    if (bannerImageUrl) {
      return { url: bannerImageUrl, alt: bannerImageAlt || 'Family banner' };
    }
    if (usingCustomBanners) {
      if (bannerPrefs.selectedId !== 'rotate') {
        const pinned = customBanners.find((b) => b.id === bannerPrefs.selectedId);
        if (pinned) return { url: pinned.dataUrl, alt: pinned.name };
      }
      const item = customBanners[slideIndex % customBanners.length];
      return { url: item.dataUrl, alt: item.name };
    }
    const def = DEFAULT_BANNER_IMAGES[period];
    return { url: def.url, alt: def.alt };
  }, [showBanner, bannerImageUrl, bannerImageAlt, usingCustomBanners, bannerPrefs.selectedId, customBanners, slideIndex, period]);

  useEffect(() => {
    setImgError(false);
  }, [resolvedBanner.url]);

  useEffect(() => {
    const onScroll = () => {
      setCollapsed(window.scrollY > 96);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLeft = () => {
    if (onLeftClick) {
      onLeftClick();
    } else if (leftMode === 'menu') {
      setIsMoreOpen(true);
    } else {
      setScreen('dashboard');
    }
  };

  const styles = VARIANT_GRADIENTS[variant];
  const showBannerPhoto = Boolean(
    resolvedBanner.url && isSafeImageUrl(resolvedBanner.url) && !imgError
  );

  return (
    <>
      {/* Compact Sticky Collapsed Bar on Scroll */}
      <div
        aria-hidden={!collapsed}
        className={`fixed top-0 left-0 right-0 lg:left-64 xl:left-72 z-30 ${styles.bg} text-white pt-safe shadow-lg transition-all duration-200 ${
          collapsed
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 -translate-y-full pointer-events-none'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            {leftMode !== 'none' && (
              <button
                type="button"
                tabIndex={collapsed ? 0 : -1}
                onClick={handleLeft}
                className={`min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-full text-white/90 hover:bg-white/15 pressable ${
                  leftMode === 'menu' ? 'lg:hidden' : ''
                }`}
                aria-label={leftMode === 'menu' ? 'Open menu' : 'Back to Home'}
              >
                {leftMode === 'menu' ? <Menu className="h-5 w-5" /> : <ArrowLeft className="h-5 w-5" />}
              </button>
            )}
            <span className="font-heading text-base font-bold truncate">{title}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {(compactValue ?? summaryValue) && (
              <div className="text-base font-bold tabular-nums whitespace-nowrap">
                {compactValue ?? summaryValue}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Signature Expanded Rounded Header (with optional photo backdrop + measured contrast scrim) */}
      <header
        className={`relative overflow-hidden rounded-b-[28px] md:rounded-b-[24px] lg:rounded-[18px] ${styles.bg} ${styles.glow} text-white pt-safe`}
      >
        {showBannerPhoto ? (
          <>
            <img
              key={resolvedBanner.url}
              src={resolvedBanner.url}
              alt={resolvedBanner.alt}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="absolute inset-0 h-full w-full object-cover object-right animate-banner-fade"
            />
            {/* Measured contrast scrim so white typography stays crisp across any light or dark photo */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#082F49]/92 via-[#0C4A6E]/74 to-[#082F49]/32 lg:from-[#082F49]/92 lg:via-[#0C4A6E]/68 lg:to-[#082F49]/22"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#082F49]/68 via-transparent to-[#082F49]/25"
            />
          </>
        ) : (
          <svg
            aria-hidden="true"
            viewBox="0 0 420 220"
            fill="none"
            className="pointer-events-none absolute -right-8 -top-6 h-56 w-80 opacity-25"
          >
            <circle cx="330" cy="40" r="95" fill="url(#hdr-glow)" />
            <circle cx="245" cy="145" r="64" stroke="white" strokeOpacity="0.35" strokeWidth="1.5" />
            <circle cx="355" cy="140" r="36" fill="white" fillOpacity="0.16" />
            <path
              d="M160 215C215 165 275 188 335 152C375 128 400 105 425 85"
              stroke="white"
              strokeOpacity="0.28"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <defs>
              <radialGradient
                id="hdr-glow"
                cx="0"
                cy="0"
                r="1"
                gradientUnits="userSpaceOnUse"
                gradientTransform="translate(330 40) rotate(90) scale(95)"
              >
                <stop stopColor="#38BDF8" stopOpacity="0.85" />
                <stop offset="1" stopColor="#38BDF8" stopOpacity="0" />
              </radialGradient>
            </defs>
          </svg>
        )}

        <div className="relative z-10 px-4 sm:px-6 lg:px-8 pt-4 pb-6 lg:py-7">
          {/* Top Navigation Row */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {leftMode !== 'none' && (
                <button
                  type="button"
                  onClick={handleLeft}
                  className={`min-h-[44px] min-w-[44px] -ml-1.5 flex items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white backdrop-blur-xs pressable shrink-0 ${
                    leftMode === 'menu' ? 'lg:hidden' : ''
                  }`}
                  aria-label={leftMode === 'menu' ? 'Open all screens menu' : 'Back to Home'}
                >
                  {leftMode === 'menu' ? (
                    <Menu className="h-5 w-5" />
                  ) : (
                    <ArrowLeft className="h-5 w-5" />
                  )}
                </button>
              )}

              <div className="min-w-0">
                <h1 className="font-heading text-[22px] sm:text-2xl lg:text-[28px] font-bold tracking-tight leading-snug text-white truncate">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-sm text-sky-100/92 leading-snug truncate">{subtitle}</p>
                )}
              </div>
            </div>

            {rightActions && (
              <div className="flex items-center gap-2 shrink-0">{rightActions}</div>
            )}
          </div>

          {/* Summary Strip */}
          {(summaryValue || summaryLeading || summaryRight) && (
            <div className="mt-5 lg:mt-6 flex items-end justify-between gap-4 flex-wrap sm:flex-nowrap">
              <div className="flex items-center gap-3.5 min-w-0">
                {summaryLeading}
                <div className="min-w-0">
                  {summaryLabel && (
                    <div className="text-sm font-medium text-sky-100/92">{summaryLabel}</div>
                  )}
                  {summaryValue && (
                    <div className="mt-0.5 text-[28px] sm:text-[32px] lg:text-[38px] font-bold tracking-tight leading-tight text-white tabular-nums">
                      {summaryValue}
                    </div>
                  )}
                  {summaryCaption && (
                    <div className="mt-1 text-sm text-sky-100/90">{summaryCaption}</div>
                  )}
                </div>
              </div>

              {summaryRight && <div className="shrink-0">{summaryRight}</div>}
            </div>
          )}

          {/* Optional Extra Header Row + Banner Photo Controls */}
          {(bottomContent || bannerOverlayControls) && (
            <div className="mt-4 lg:mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">{bottomContent}</div>
              {bannerOverlayControls && (
                <div className="shrink-0">{bannerOverlayControls}</div>
              )}
            </div>
          )}
        </div>
      </header>
    </>
  );
}
