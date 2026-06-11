import { useProjectStore } from '@/store/useProjectStore';
import { X, ChevronLeft, ChevronRight, ChevronDown, CheckCircle2, XCircle, Award, Sparkles, Lock, Menu } from 'lucide-react';
import { useState, useMemo, useEffect } from 'react';
import type { Block, Screen, Theme, SlideCanvasBlockData } from '@/models/types';
import { SlideCanvasRenderer } from './SlideCanvasRenderer';
import { getAssetBlobUrl } from '@/storage/db';
import { TableOfContents } from './TableOfContents';
import { saveBookmark, getBookmark, clearBookmark } from '@/utils/bookmark';

export function Preview() {
  const { project, setPreviewMode, isScreenComplete, updateRuntimeState } = useProjectStore();
  const [currentIdx, setCurrentIdx] = useState(0);
  const [logoUrl, setLogoUrl] = useState('');
  const [tocOpen, setTocOpen] = useState(false);
  const [showResumePrompt, setShowResumePrompt] = useState(false);
  const [resumeBookmark, setResumeBookmark] = useState<{ screenIndex: number; screenId: string } | null>(null);

  useEffect(() => {
    if (project?.theme.logoAssetId) {
      getAssetBlobUrl(project.theme.logoAssetId).then(setLogoUrl);
    } else if (project?.theme.logoUrl) {
      setLogoUrl(project.theme.logoUrl);
    } else {
      setLogoUrl('');
    }
  }, [project?.theme.logoAssetId, project?.theme.logoUrl]);

  // Check for bookmark on mount
  useEffect(() => {
    if (!project) return;
    const bookmark = getBookmark(project.id);
    if (bookmark && bookmark.screenIndex > 0 && bookmark.screenIndex < project.screens.length) {
      // Verify screen still exists
      const screen = project.screens[bookmark.screenIndex];
      if (screen && screen.id === bookmark.screenId) {
        setResumeBookmark(bookmark);
        setShowResumePrompt(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Save bookmark and mark screen as visited when screen changes
  useEffect(() => {
    if (!project) return;
    const screen = project.screens[currentIdx];
    if (!screen) return;
    saveBookmark(project.id, {
      screenIndex: currentIdx,
      screenId: screen.id,
      timestamp: Date.now(),
    });
    updateRuntimeState(screen.id, { visited: true });
  }, [currentIdx, project, updateRuntimeState]);

  if (!project) return null;
  const screens = project.screens;
  const screen = screens[currentIdx];
  if (!screen) return null;

  const screenComplete = isScreenComplete(screen.id);
  const canAdvance = currentIdx === screens.length - 1 || screenComplete;

  const goNext = () => {
    if (canAdvance) {
      setCurrentIdx((i) => Math.min(i + 1, screens.length - 1));
    }
  };
  const goPrev = () => setCurrentIdx((i) => Math.max(i - 1, 0));

  const handleExit = () => {
    setPreviewMode(false);
  };

  const handleResume = () => {
    if (resumeBookmark) {
      setCurrentIdx(resumeBookmark.screenIndex);
    }
    setShowResumePrompt(false);
  };

  const handleStartOver = () => {
    if (project) clearBookmark(project.id);
    setCurrentIdx(0);
    setShowResumePrompt(false);
  };

  const progress = ((currentIdx + 1) / screens.length) * 100;
  const theme = project.theme;

  return (
    <div className="fixed inset-0 z-50 bg-white flex flex-col">
      {/* Top Bar - clean minimal header */}
      <header className="h-16 bg-white border-b border-slate-100 flex items-center justify-between px-6 md:px-8 flex-shrink-0">
        <div className="flex items-center gap-4 min-w-0 flex-1">
          {/* TOC Toggle */}
          <button
            onClick={() => setTocOpen(true)}
            className="p-2 -ml-2 hover:bg-slate-100 rounded-lg text-slate-700 transition-colors flex-shrink-0"
            aria-label="Open table of contents"
            title="Course menu"
          >
            <Menu size={18} />
          </button>
          {logoUrl ? (
            <img src={logoUrl} alt="Logo" className="h-8 max-w-[140px] object-contain flex-shrink-0" />
          ) : (
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: theme.primaryColor }}
            >
              <Sparkles size={16} className="text-white" />
            </div>
          )}
          <div className="h-6 w-px bg-slate-200 flex-shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 truncate leading-tight">{project.title}</div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.15em] text-slate-400 truncate">
              {labelForScreenType(screen.type)}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={handleExit}
            className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors flex items-center gap-1.5"
          >
            <X size={14} /> Exit
          </button>
        </div>
      </header>

      {/* Progress Bar - thin accent line */}
      <div className="h-0.5 bg-slate-100 flex-shrink-0">
        <div
          className="h-full transition-all duration-500 ease-out"
          style={{ width: `${progress}%`, backgroundColor: theme.primaryColor }}
        />
      </div>

      {/* Content - re-mount on screen change to reset interaction state */}
      <main key={screen.id} className="flex-1 overflow-y-auto bg-white" style={{ fontFamily: theme.fontFamily }}>
        <ScreenRenderer screen={screen} theme={theme} screenIndex={currentIdx} totalScreens={screens.length} screenId={screen.id} goNext={goNext} />
      </main>

      {/* Table of Contents */}
      <TableOfContents
        isOpen={tocOpen}
        onClose={() => setTocOpen(false)}
        currentIdx={currentIdx}
        onSelectScreen={(idx) => setCurrentIdx(idx)}
        theme={theme}
      />

      {/* Resume Prompt */}
      {showResumePrompt && resumeBookmark && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 text-center">
            <div
              className="inline-flex items-center justify-center w-14 h-14 rounded-full mb-4"
              style={{ backgroundColor: `${theme.primaryColor}15` }}
            >
              <CheckCircle2 size={28} style={{ color: theme.primaryColor }} />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Welcome back!</h2>
            <p className="text-sm text-slate-600 mb-6">
              You were on screen {resumeBookmark.screenIndex + 1} of {screens.length}.
              <br />
              Would you like to continue where you left off?
            </p>
            <div className="flex gap-3">
              <button
                onClick={handleStartOver}
                className="flex-1 px-4 py-2.5 text-sm font-semibold rounded-lg border-2 border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Start Over
              </button>
              <button
                onClick={handleResume}
                className="flex-1 px-4 py-2.5 text-sm font-semibold rounded-lg text-white shadow-sm"
                style={{ backgroundColor: theme.primaryColor }}
              >
                Resume
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Nav */}
      <footer className="h-16 bg-white border-t border-slate-200 flex items-center justify-between px-6 flex-shrink-0">
        <button
          onClick={goPrev}
          disabled={currentIdx === 0}
          className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg text-slate-700 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronLeft size={16} /> Previous
        </button>

        <div className="flex items-center gap-3 flex-1 max-w-md mx-8">
          <div className="flex-1 h-1 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500 ease-out"
              style={{ width: `${progress}%`, backgroundColor: theme.primaryColor }}
            />
          </div>
          <div className="text-[11px] font-semibold tabular-nums text-slate-600 whitespace-nowrap">
            {currentIdx + 1} <span className="text-slate-400 font-normal">of</span> {screens.length}
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Gating message */}
          {!screenComplete && screen.gating?.enabled && (
            <div className="flex items-center gap-2 text-xs text-amber-700 bg-amber-50 px-3 py-1.5 rounded-md border border-amber-200">
              <Lock size={14} />
              <span>{screen.gating.message || 'Complete this screen to continue'}</span>
            </div>
          )}
          
          <button
            onClick={goNext}
            disabled={!canAdvance}
            className="flex items-center gap-1.5 px-5 py-2 text-sm font-semibold rounded-lg text-white shadow-sm hover:shadow transition-all disabled:opacity-30 disabled:cursor-not-allowed"
            style={{ backgroundColor: theme.primaryColor }}
            title={!canAdvance ? (screen.gating?.message || 'Complete this screen first') : ''}
          >
            Continue <ChevronRight size={16} />
          </button>
        </div>
      </footer>
    </div>
  );
}

// ============================================================
// Per-Screen-Type Layouts
// ============================================================

function ScreenRenderer({ screen, theme, screenIndex, totalScreens, screenId, goNext }: {
  screen: Screen;
  theme: Theme;
  screenIndex: number;
  totalScreens: number;
  screenId: string;
  goNext: () => void;
}) {
  switch (screen.type) {
    case 'slide':
      return <SlideScreenLayout screen={screen} />;
    case 'title':
      return <TitleScreenLayout screen={screen} theme={theme} screenId={screenId} goNext={goNext} />;
    case 'finalQuiz':
    case 'knowledgeCheck':
      return <QuizScreenLayout screen={screen} theme={theme} />;
    case 'summary':
    case 'acknowledgment':
      return <SummaryScreenLayout screen={screen} theme={theme} screenIndex={screenIndex} totalScreens={totalScreens} />;
    default:
      return <ContentScreenLayout screen={screen} theme={theme} screenId={screenId} />;
  }
}

// ----- Faithful Slide Layout (preserves original PPT design) -----
function SlideScreenLayout({ screen }: { screen: Screen }) {
  const canvasBlock = screen.blocks.find((b) => b.type === 'slideCanvas');
  if (!canvasBlock) return <div className="p-8 text-slate-500">Empty slide</div>;
  const data = canvasBlock.data as unknown as SlideCanvasBlockData;
  return (
    <div className="max-w-6xl mx-auto px-6 py-8 w-full">
      <SlideCanvasRenderer data={data} />
    </div>
  );
}

// ----- Helper: Renders screen background (banner/fullscreen/split) -----
function ScreenBackground({ background, theme, children }: { background?: import('@/models/types').ScreenBackground; theme: Theme; children: React.ReactNode }) {
  const [bgImageUrl, setBgImageUrl] = useState('');

  useEffect(() => {
    if (background?.imageAssetId) {
      getAssetBlobUrl(background.imageAssetId).then(setBgImageUrl);
    } else if (background?.imageUrl) {
      setBgImageUrl(background.imageUrl);
    } else {
      setBgImageUrl('');
    }
  }, [background?.imageAssetId, background?.imageUrl]);

  if (!background || background.type === 'none') {
    return <>{children}</>;
  }

  let bgStyle: React.CSSProperties = {};
  if (background.type === 'solid') {
    bgStyle.backgroundColor = background.color || theme.primaryColor;
  } else if (background.type === 'gradient') {
    bgStyle.background = `linear-gradient(135deg, ${background.gradientFrom || theme.primaryColor} 0%, ${background.gradientTo || theme.secondaryColor} 100%)`;
  } else if (background.type === 'image' && bgImageUrl) {
    bgStyle.backgroundImage = `url(${bgImageUrl})`;
    bgStyle.backgroundSize = 'cover';
    bgStyle.backgroundPosition = 'center';
  }

  return (
    <div className="relative" style={bgStyle}>
      {/* Dark overlay for image backgrounds */}
      {background.type === 'image' && (background.overlayOpacity || 0) > 0 && (
        <div
          className="absolute inset-0"
          style={{ backgroundColor: `rgba(0,0,0,${(background.overlayOpacity || 0) / 100})` }}
        />
      )}
      <div className="relative">{children}</div>
    </div>
  );
}

// ----- Title Screen: Flexible cover with multiple layout variants -----
function TitleScreenLayout({ screen, theme, screenId, goNext }: { screen: Screen; theme: Theme; screenId: string; goNext: () => void }) {
  const heroImage = screen.blocks.find((b) => b.type === 'image');
  const otherBlocks = screen.blocks.filter((b) => b.type !== 'image');
  const heroData = heroImage?.data as any;
  const [heroSrc, setHeroSrc] = useState('');

  useEffect(() => {
    if (heroData?.assetId) {
      getAssetBlobUrl(heroData.assetId).then(setHeroSrc);
    } else if (heroData?.url) {
      setHeroSrc(heroData.url);
    }
  }, [heroData?.assetId, heroData?.url]);

  const bg = screen.background;
  const hasCustomBg = bg && bg.type !== 'none';
  const textLight = bg?.textColor === 'light';
  const layout = bg?.layout || 'banner';
  const cover = screen.cover;
  const variant = cover?.variant || 'auto';
  const accent = cover?.accentColor || theme.accentColor || theme.primaryColor;

  // SPLIT-HERO: Magazine-style cover (text left, image right, curved divider)
  // All cover fields optional — falls back gracefully when empty.
  if (variant === 'split-hero') {
    return (
      <SplitHeroCover
        screen={screen}
        theme={theme}
        screenId={screenId}
        heroSrc={heroSrc}
        otherBlocks={otherBlocks}
        cover={cover}
        accent={accent}
        goNext={goNext}
      />
    );
  }

  // FULLSCREEN: Big image/color with text overlay
  if (hasCustomBg && layout === 'fullscreen') {
    return (
      <ScreenBackground background={bg} theme={theme}>
        <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-8 py-20">
          <div className="max-w-3xl text-center">
            <div
              className={`w-16 h-1 rounded-full mb-8 mx-auto ${textLight ? 'bg-white/80' : ''}`}
              style={!textLight ? { backgroundColor: theme.primaryColor } : {}}
            />
            <div
              className={`text-xs font-bold uppercase tracking-[0.25em] mb-6 ${textLight ? 'text-white/80' : ''}`}
              style={!textLight ? { color: theme.primaryColor } : {}}
            >
              Welcome
            </div>
            <h1 className={`text-5xl md:text-7xl font-bold leading-[1.05] tracking-tight mb-8 ${textLight ? 'text-white drop-shadow-lg' : 'text-slate-900'}`}>
              {screen.title}
            </h1>
            {otherBlocks.length > 0 && (
              <div className={`max-w-2xl mx-auto text-lg leading-relaxed space-y-4 ${textLight ? 'text-white/90' : 'text-slate-600'}`}>
                {otherBlocks.map((block) => (
                  <div key={block.id}><RenderBlock block={block} theme={theme} screenId={screenId} /></div>
                ))}
              </div>
            )}
          </div>
        </div>
      </ScreenBackground>
    );
  }

  // SPLIT: Image on one side, text on the other
  if (hasCustomBg && (layout === 'split-left' || layout === 'split-right')) {
    const imageFirst = layout === 'split-left';
    return (
      <div className="min-h-[calc(100vh-8rem)] grid grid-cols-1 md:grid-cols-2">
        <ScreenBackground background={bg} theme={theme}>
          <div className={`min-h-[300px] md:min-h-[calc(100vh-8rem)] ${imageFirst ? '' : 'md:order-2'}`} />
        </ScreenBackground>
        <div className={`flex items-center px-12 py-16 bg-white ${imageFirst ? '' : 'md:order-1'}`}>
          <div>
            <div className="w-12 h-1 rounded-full mb-6" style={{ backgroundColor: theme.primaryColor }} />
            <div className="text-xs font-bold uppercase tracking-[0.2em] mb-4" style={{ color: theme.primaryColor }}>
              Welcome
            </div>
            <h1 className="text-4xl md:text-5xl font-bold text-slate-900 leading-tight tracking-tight mb-6">
              {screen.title}
            </h1>
            {otherBlocks.length > 0 && (
              <div className="text-base text-slate-600 leading-relaxed space-y-3">
                {otherBlocks.map((block) => (
                  <div key={block.id}><RenderBlock block={block} theme={theme} screenId={screenId} /></div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // BANNER (default with custom bg): Hero banner section, then content below
  if (hasCustomBg) {
    return (
      <div className="min-h-full bg-white">
        <ScreenBackground background={bg} theme={theme}>
          <div className="px-8 py-24 text-center">
            <div
              className={`w-16 h-1 rounded-full mb-6 mx-auto ${textLight ? 'bg-white/80' : ''}`}
              style={!textLight ? { backgroundColor: theme.primaryColor } : {}}
            />
            <div className={`text-xs font-bold uppercase tracking-[0.25em] mb-5 ${textLight ? 'text-white/90' : ''}`}
              style={!textLight ? { color: theme.primaryColor } : {}}
            >
              Welcome
            </div>
            <h1 className={`text-5xl md:text-6xl font-bold leading-[1.1] tracking-tight max-w-4xl mx-auto ${textLight ? 'text-white drop-shadow' : 'text-slate-900'}`}>
              {screen.title}
            </h1>
          </div>
        </ScreenBackground>
        {otherBlocks.length > 0 && (
          <div className="max-w-3xl mx-auto px-8 py-12 text-lg text-slate-600 leading-relaxed space-y-4">
            {otherBlocks.map((block) => (
              <div key={block.id}><RenderBlock block={block} theme={theme} screenId={screenId} /></div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // DEFAULT: Clean white hero (no custom background)
  return (
    <div className="min-h-full bg-white">
      <div className="relative max-w-4xl mx-auto px-8 pt-20 pb-12">
        <div className="w-12 h-1 rounded-full mb-8 mx-auto" style={{ backgroundColor: theme.primaryColor }} />
        <div className="text-center">
          <div className="text-xs font-bold uppercase tracking-[0.2em] mb-5" style={{ color: theme.primaryColor }}>
            Welcome
          </div>
          <h1 className="text-5xl md:text-6xl font-bold text-slate-900 leading-[1.1] tracking-tight mb-6">
            {screen.title}
          </h1>
          {otherBlocks.length > 0 && (
            <div className="max-w-2xl mx-auto text-lg text-slate-600 leading-relaxed space-y-4">
              {otherBlocks.map((block) => (
                <div key={block.id}><RenderBlock block={block} theme={theme} screenId={screenId} /></div>
              ))}
            </div>
          )}
        </div>
        {heroSrc && (
          <div className="mt-12">
            <img src={heroSrc} alt={heroData?.altText || ''} className="w-full rounded-2xl shadow-xl ring-1 ring-slate-200" />
          </div>
        )}
      </div>
    </div>
  );
}

// ----- Split-Hero (magazine) cover: flexible, every field optional -----
function SplitHeroCover({
  screen,
  theme,
  screenId,
  heroSrc,
  otherBlocks,
  cover,
  accent,
  goNext,
}: {
  screen: Screen;
  theme: Theme;
  screenId: string;
  heroSrc: string;
  otherBlocks: Block[];
  cover?: import('@/models/types').ScreenCover;
  accent: string;
  goNext: () => void;
}) {
  const bg = screen.background;
  const eyebrow = cover?.eyebrow;
  const chips = cover?.metaChips || [];
  const objectives = cover?.objectives || [];
  const objectivesTitle = cover?.objectivesTitle || (objectives.length ? "In This Course, You'll Learn:" : '');
  const quote = cover?.quote;
  const quoteHl = cover?.quoteHighlight;
  const ctaLabel = cover?.ctaLabel;

  // Image source: prefer cover image (background image) then first image block
  const [bgSrc, setBgSrc] = useState('');
  useEffect(() => {
    if (bg?.imageAssetId) {
      getAssetBlobUrl(bg.imageAssetId).then(setBgSrc);
    } else if (bg?.imageUrl) {
      setBgSrc(bg.imageUrl);
    } else {
      setBgSrc('');
    }
  }, [bg?.imageAssetId, bg?.imageUrl]);
  const imgSrc = bgSrc || heroSrc;

  return (
    <div className="min-h-full bg-slate-50 relative overflow-hidden" style={{ fontFamily: theme.fontFamily }}>
      <div className="grid grid-cols-1 md:grid-cols-2 min-h-[calc(100vh-8rem)]">
        {/* LEFT: text */}
        <div className="relative px-8 md:px-16 py-14 md:py-20 flex flex-col justify-center bg-slate-50">
          {/* Eyebrow with optional underline */}
          {eyebrow && (
            <div className="mb-10 inline-block">
              <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-900">{eyebrow}</div>
              <div className="w-12 h-0.5 mt-2 rounded-full" style={{ backgroundColor: accent }} />
            </div>
          )}

          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold leading-[1.05] tracking-tight text-slate-900 mb-6"
              style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}>
            {screen.title}
          </h1>

          {otherBlocks.length > 0 && (
            <div className="text-base md:text-[15px] text-slate-600 leading-relaxed max-w-md space-y-3 mb-8">
              {otherBlocks.map((block) => (
                <div key={block.id}><RenderBlock block={block} theme={theme} screenId={screenId} /></div>
              ))}
            </div>
          )}

          {/* Meta chips */}
          {chips.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mb-8 text-[11px] font-bold uppercase tracking-[0.15em] text-slate-700">
              {chips.map((c, i) => (
                <span key={i} className="inline-flex items-center gap-2">
                  <span className="w-3.5 h-3.5 rounded-full border" style={{ borderColor: accent }} />
                  {c}
                </span>
              ))}
            </div>
          )}

          {/* CTA — clickable button to navigate to next screen */}
          {ctaLabel && (
            <button
              onClick={goNext}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-md text-white font-semibold text-sm tracking-wide w-max shadow-sm hover:shadow-md transition-all hover:scale-[1.02] active:scale-[0.98]"
              style={{ backgroundColor: theme.primaryColor }}
            >
              {ctaLabel.toUpperCase()}
              <ChevronRight size={16} />
            </button>
          )}
        </div>

        {/* RIGHT: image with curved divider */}
        <div className="relative bg-slate-200 min-h-[300px] md:min-h-[calc(100vh-8rem)] overflow-hidden">
          {imgSrc ? (
            <img src={imgSrc} alt="" className="absolute inset-0 w-full h-full object-cover" />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-sm">
              Add a background image (Screen → Background) or an image block
            </div>
          )}
          {/* Curved divider */}
          <svg className="absolute inset-y-0 -left-px h-full w-16 hidden md:block" viewBox="0 0 64 100" preserveAspectRatio="none" aria-hidden>
            <path d="M64,0 C16,30 16,70 64,100 L0,100 L0,0 Z" fill="rgb(248 250 252)" />
          </svg>

          {/* Objectives floating card */}
          {objectives.length > 0 && (
            <div className="absolute bottom-8 right-6 md:right-10 max-w-xs bg-slate-900/95 backdrop-blur text-white rounded-xl shadow-2xl p-5">
              {objectivesTitle && (
                <div className="text-sm font-semibold mb-3">{objectivesTitle}</div>
              )}
              <ul className="space-y-2 text-[13px]">
                {objectives.map((o, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 size={15} className="mt-0.5 flex-shrink-0" style={{ color: accent }} />
                    <span className="leading-snug">{o}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Optional bottom quote banner */}
      {quote && (
        <div className="bg-slate-900 text-white px-8 md:px-16 py-5 flex items-center gap-4">
          <div className="w-9 h-9 rounded-full border-2 flex items-center justify-center flex-shrink-0" style={{ borderColor: accent }}>
            <Sparkles size={16} style={{ color: accent }} />
          </div>
          <p className="text-sm md:text-[15px] leading-relaxed">
            <span className="text-white/85">{quote}</span>
            {quoteHl && <span className="ml-2 font-semibold" style={{ color: accent }}>{quoteHl}</span>}
          </p>
        </div>
      )}
    </div>
  );
}

// ----- Standard Content Screen - Rise-style with optional background banner -----
function ContentScreenLayout({ screen, theme, screenId }: { screen: Screen; theme: Theme; screenId: string }) {
  const bg = screen.background;
  const hasCustomBg = bg && bg.type !== 'none';
  const textLight = bg?.textColor === 'light';

  return (
    <div className="min-h-full bg-white">
      {/* Optional background banner header */}
      {hasCustomBg && (
        <ScreenBackground background={bg} theme={theme}>
          <div className="px-8 py-16">
            <div className="max-w-3xl mx-auto">
              <div
                className={`w-10 h-0.5 rounded-full mb-4 ${textLight ? 'bg-white/80' : ''}`}
                style={!textLight ? { backgroundColor: theme.primaryColor } : {}}
              />
              <div className={`text-[11px] font-bold uppercase tracking-[0.2em] mb-3 ${textLight ? 'text-white/90' : ''}`}
                style={!textLight ? { color: theme.primaryColor } : {}}
              >
                {labelForScreenType(screen.type)}
              </div>
              <h1 className={`text-3xl md:text-4xl font-bold tracking-tight leading-tight ${textLight ? 'text-white drop-shadow' : 'text-slate-900'}`}>
                {screen.title}
              </h1>
            </div>
          </div>
        </ScreenBackground>
      )}

      <div className="max-w-3xl mx-auto px-8 py-14">
        {/* Standard header (when no custom bg) */}
        {!hasCustomBg && (
          <div className="mb-10">
            <div className="w-10 h-0.5 rounded-full mb-5" style={{ backgroundColor: theme.primaryColor }} />
            <div className="text-[11px] font-bold uppercase tracking-[0.15em] mb-3" style={{ color: theme.primaryColor }}>
              {labelForScreenType(screen.type)}
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight leading-tight">{screen.title}</h1>
          </div>
        )}
      <div className="space-y-7">
        {screen.blocks.map((block) => (
          <div key={block.id}><RenderBlock block={block} theme={theme} screenId={screenId} /></div>
        ))}
        {screen.blocks.length === 0 && (
          <p className="text-slate-400 italic">This screen has no content yet.</p>
        )}
      </div>
      </div>
    </div>
  );
}

// ----- Summary Screen: Editorial completion design -----
function SummaryScreenLayout({ screen, theme, screenIndex, totalScreens }: {
  screen: Screen; theme: Theme; screenIndex: number; totalScreens: number;
}) {
  const isLast = screenIndex === totalScreens - 1;
  const accent = theme.accentColor || theme.primaryColor;
  return (
    <div className="min-h-full bg-slate-50">
      {/* Hero band */}
      <div className="relative overflow-hidden" style={{ backgroundColor: '#0f172a' }}>
        <div
          className="absolute inset-0 opacity-30"
          style={{
            background: `radial-gradient(ellipse at top right, ${theme.primaryColor} 0%, transparent 60%)`,
          }}
        />
        <div className="relative max-w-3xl mx-auto px-8 py-16 text-center">
          <div
            className="inline-flex items-center justify-center w-20 h-20 rounded-2xl mb-6 shadow-2xl ring-4 ring-white/10"
            style={{ backgroundColor: theme.primaryColor }}
          >
            <Award size={36} className="text-white" />
          </div>
          <div className="text-[11px] font-bold uppercase tracking-[0.25em] mb-3" style={{ color: accent }}>
            {isLast ? 'Course Complete' : 'Module Recap'}
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-white tracking-tight leading-tight"
              style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}>
            {screen.title}
          </h1>
          <div className="w-12 h-0.5 mx-auto mt-6 rounded-full" style={{ backgroundColor: accent }} />
        </div>
      </div>

      {/* Body */}
      <div className="max-w-3xl mx-auto px-8 -mt-8 pb-16 relative z-10">
        <div className="bg-white rounded-2xl shadow-xl ring-1 ring-slate-100 p-8 md:p-12 space-y-7">
          {screen.blocks.map((block) => (
            <div key={block.id}><RenderBlock block={block} theme={theme} screenId={screen.id} /></div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ----- Quiz Screen: Rise-style one-question-at-a-time with immediate feedback -----
function QuizScreenLayout({ screen, theme }: { screen: Screen; theme: Theme }) {
  const project = useProjectStore((s) => s.project);
  const updateRuntimeState = useProjectStore((s) => s.updateRuntimeState);
  const passScore = project?.quizSettings.passScore || 80;
  const maxAttempts = project?.quizSettings.maxAttempts || 3;
  const showFeedback = project?.quizSettings.showFeedback !== false;

  const questions = screen.quizQuestions || [];
  const [currentQ, setCurrentQ] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submittedQ, setSubmittedQ] = useState<Record<string, boolean>>({});
  const [finished, setFinished] = useState(false);
  const [attemptCount, setAttemptCount] = useState(1);

  const question = questions[currentQ];
  const userAnswer = question ? answers[question.id] : undefined;
  const isAnswered = question ? !!submittedQ[question.id] : false;
  const isCorrect = question && userAnswer
    ? !!question.options?.find((o) => o.id === userAnswer)?.isCorrect
    : false;

  const score = useMemo(() => {
    let correct = 0;
    questions.forEach((q) => {
      const selectedId = answers[q.id];
      const opt = q.options?.find((o) => o.id === selectedId);
      if (opt?.isCorrect) correct++;
    });
    return questions.length > 0 ? Math.round((correct / questions.length) * 100) : 0;
  }, [answers, questions]);

  const passed = score >= passScore;

  // Update runtime state for gating
  useEffect(() => {
    if (finished) {
      updateRuntimeState(screen.id, {
        quizScore: score,
        quizPassed: passed,
        completed: true,
      });
    }
  }, [finished, score, passed, screen.id, updateRuntimeState]);

  // Empty state
  if (questions.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-8 py-20 text-center">
        <p className="text-slate-400 italic">This quiz has no questions yet.</p>
      </div>
    );
  }

  // Results screen
  if (finished) {
    const correctCount = questions.filter((q) => {
      const selectedId = answers[q.id];
      return q.options?.find((o) => o.id === selectedId)?.isCorrect;
    }).length;
    const canRetake = attemptCount < maxAttempts;

    return (
      <div className="max-w-2xl mx-auto px-8 py-16">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-12 text-center">
          {/* Score Circle */}
          <div className="relative inline-flex items-center justify-center mb-6">
            <svg className="w-32 h-32 -rotate-90">
              <circle cx="64" cy="64" r="56" stroke="#e2e8f0" strokeWidth="10" fill="none" />
              <circle
                cx="64"
                cy="64"
                r="56"
                stroke={passed ? '#10b981' : '#ef4444'}
                strokeWidth="10"
                fill="none"
                strokeDasharray={`${(score / 100) * 351.86} 351.86`}
                strokeLinecap="round"
                className="transition-all duration-1000"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <div className="text-4xl font-bold text-slate-900">{score}%</div>
            </div>
          </div>

          <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide mb-4 ${
            passed ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
          }`}>
            {passed ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
            {passed ? 'Passed' : 'Failed'}
          </div>

          <h2 className="text-3xl font-bold text-slate-900 mb-2">
            {passed ? 'Great job!' : 'Keep practicing'}
          </h2>
          <p className="text-slate-600 mb-2">
            You answered <span className="font-semibold text-slate-900">{correctCount} of {questions.length}</span> questions correctly.
          </p>
          <p className="text-xs text-slate-500 mb-8">
            Passing score: {passScore}% &middot; Attempt {attemptCount} of {maxAttempts}
          </p>

          {/* Per-question breakdown */}
          <div className="text-left bg-slate-50 rounded-xl p-5 mb-8 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3">Review</div>
            {questions.map((q, i) => {
              const aId = answers[q.id];
              const correct = q.options?.find((o) => o.id === aId)?.isCorrect;
              return (
                <div key={q.id} className="flex items-start gap-3">
                  {correct ? (
                    <CheckCircle2 size={18} className="text-emerald-500 mt-0.5 flex-shrink-0" />
                  ) : (
                    <XCircle size={18} className="text-red-500 mt-0.5 flex-shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-slate-900">Q{i + 1}: {q.text}</div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex gap-3 justify-center">
            {canRetake && (
              <button
                onClick={() => {
                  setAnswers({});
                  setSubmittedQ({});
                  setCurrentQ(0);
                  setFinished(false);
                  setAttemptCount((n) => n + 1);
                }}
                className="px-6 py-2.5 text-sm font-semibold rounded-lg border-2 border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Retake Quiz
              </button>
            )}
            {!canRetake && !passed && (
              <p className="text-sm text-slate-500 italic">No attempts remaining</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Question screen
  const quizProgress = ((currentQ + (isAnswered ? 1 : 0)) / questions.length) * 100;

  const handleSelect = (optId: string) => {
    if (isAnswered) return;
    setAnswers((a) => ({ ...a, [question.id]: optId }));
  };

  const handleSubmit = () => {
    if (!userAnswer) return;
    setSubmittedQ((s) => ({ ...s, [question.id]: true }));
  };

  const handleNext = () => {
    if (currentQ < questions.length - 1) {
      setCurrentQ((i) => i + 1);
    } else {
      setFinished(true);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-8 py-12">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-2">
          <div className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: theme.primaryColor }}>
            {screen.type === 'finalQuiz' ? 'Final Assessment' : 'Knowledge Check'}
          </div>
          <div className="text-xs text-slate-500 font-medium">
            Question {currentQ + 1} of {questions.length}
          </div>
        </div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{screen.title}</h1>

        {/* Quiz Progress Bar */}
        <div className="mt-4 h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full transition-all duration-500"
            style={{ width: `${quizProgress}%`, backgroundColor: theme.primaryColor }}
          />
        </div>
      </div>

      {/* Question Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
        <h2 className="text-xl font-semibold text-slate-900 leading-snug mb-6">
          {question.text}
        </h2>

        <div className="space-y-2.5">
          {question.options?.map((opt) => {
            const isSelected = userAnswer === opt.id;
            const isCorrectOpt = opt.isCorrect;
            const showResult = isAnswered;

            let borderColor = '#e2e8f0';
            let bgColor = 'white';
            let textColor = '#1e293b';
            let icon = null;

            if (showResult) {
              if (isSelected && isCorrectOpt) {
                // User selected correct answer - show green
                borderColor = '#10b981';
                bgColor = '#ecfdf5';
                icon = <CheckCircle2 size={18} className="text-emerald-500 flex-shrink-0" />;
              } else if (isSelected && !isCorrectOpt) {
                // User selected wrong answer - show red
                borderColor = '#ef4444';
                bgColor = '#fef2f2';
                icon = <XCircle size={18} className="text-red-500 flex-shrink-0" />;
              } else {
                // Don't reveal correct answer - just dim unselected options
                bgColor = '#f8fafc';
                textColor = '#94a3b8';
              }
            } else if (isSelected) {
              borderColor = theme.primaryColor;
              bgColor = `${theme.primaryColor}08`;
            }

            return (
              <button
                key={opt.id}
                onClick={() => handleSelect(opt.id)}
                disabled={isAnswered}
                className="w-full text-left px-4 py-3.5 rounded-lg border-2 transition-all flex items-center gap-3 disabled:cursor-default"
                style={{ borderColor, backgroundColor: bgColor, color: textColor }}
              >
                <div
                  className="w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0"
                  style={{ borderColor: isSelected || (showResult && isCorrectOpt) ? borderColor : '#cbd5e1' }}
                >
                  {isSelected && !showResult && (
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: theme.primaryColor }} />
                  )}
                </div>
                <span className="text-sm flex-1">{opt.text}</span>
                {icon}
              </button>
            );
          })}
        </div>

        {/* Feedback Section */}
        {isAnswered && showFeedback && (
          <div
            className={`mt-6 p-5 rounded-xl border-l-4 ${
              isCorrect ? 'bg-emerald-50 border-emerald-500' : 'bg-red-50 border-red-500'
            }`}
          >
            <div className={`flex items-center gap-2 text-sm font-bold mb-2 ${
              isCorrect ? 'text-emerald-700' : 'text-red-700'
            }`}>
              {isCorrect ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
              {isCorrect ? 'Correct!' : 'Not quite'}
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">
              {isCorrect ? question.feedbackCorrect : question.feedbackIncorrect}
            </p>
            {!isCorrect && question.remediationText && (
              <p className="text-sm text-slate-600 leading-relaxed mt-2 pt-2 border-t border-red-200/50">
                <span className="font-semibold">Hint: </span>{question.remediationText}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="mt-6 flex items-center justify-between">
        <button
          onClick={() => setCurrentQ((i) => Math.max(0, i - 1))}
          disabled={currentQ === 0}
          className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg text-slate-700 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronLeft size={16} /> Previous
        </button>

        {!isAnswered ? (
          <button
            onClick={handleSubmit}
            disabled={!userAnswer}
            className="px-6 py-2.5 text-sm font-semibold rounded-lg text-white shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ backgroundColor: theme.primaryColor }}
          >
            Submit Answer
          </button>
        ) : (
          <button
            onClick={handleNext}
            className="flex items-center gap-1.5 px-6 py-2.5 text-sm font-semibold rounded-lg text-white shadow-sm"
            style={{ backgroundColor: theme.primaryColor }}
          >
            {currentQ === questions.length - 1 ? 'See Results' : 'Next Question'}
            <ChevronRight size={16} />
          </button>
        )}
      </div>
    </div>
  );
}

// ============================================================
// Block Renderer with WORKING interactivity
// ============================================================

function RenderBlock({ block, theme, screenId }: { block: Block; theme: Theme; screenId?: string }) {
  const d = block.data as Record<string, any>;

  switch (block.type) {
    case 'heading': {
      const level = d.level || 2;
      const styles: Record<number, string> = {
        1: 'text-3xl font-bold text-slate-900 tracking-tight',
        2: 'text-2xl font-bold text-slate-900 tracking-tight',
        3: 'text-xl font-semibold text-slate-800',
      };
      const Tag = `h${level}` as 'h1' | 'h2' | 'h3';
      return <Tag className={styles[level]}>{d.text || 'Untitled'}</Tag>;
    }

    case 'paragraph':
      return <p className="text-base text-slate-700 leading-relaxed whitespace-pre-wrap">{d.text}</p>;

    case 'bulletList':
      return (
        <ul className="space-y-2">
          {(d.items as string[])?.map((item, i) => (
            <li key={i} className="flex items-start gap-3 text-slate-700">
              <div className="w-1.5 h-1.5 rounded-full mt-2.5 flex-shrink-0" style={{ backgroundColor: theme.primaryColor }} />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      );

    case 'numberedList':
      return (
        <ol className="space-y-2">
          {(d.items as string[])?.map((item, i) => (
            <li key={i} className="flex items-start gap-3 text-slate-700">
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5"
                style={{ backgroundColor: `${theme.primaryColor}15`, color: theme.primaryColor }}
              >
                {i + 1}
              </div>
              <span>{item}</span>
            </li>
          ))}
        </ol>
      );

    case 'image': {
      const ImageRenderer = () => {
        const [imgSrc, setImgSrc] = useState('');
        
        useEffect(() => {
          if (d.assetId) {
            getAssetBlobUrl(d.assetId as string).then(setImgSrc);
          } else if (d.url) {
            setImgSrc(d.url as string);
          }
        }, []);

        const width = (d.width as string) || 'normal';
        const align = (d.align as string) || 'center';
        const padding = (d.padding as number) || 0;
        
        const widthClasses = {
          'narrow': 'max-w-[50%]',
          'normal': 'max-w-[70%]',
          'wide': 'max-w-[90%]',
          'full-bleed': 'max-w-full -mx-8',
        };
        
        const alignClasses = {
          'left': 'mr-auto',
          'center': 'mx-auto',
          'right': 'ml-auto',
        };

        return (
          <figure className={`${widthClasses[width as keyof typeof widthClasses]} ${alignClasses[align as keyof typeof alignClasses]}`} style={{ padding: `${padding}px` }}>
            {imgSrc ? (
              <img src={imgSrc} alt={d.altText as string || ''} className="w-full rounded-2xl shadow-lg ring-1 ring-slate-200" />
            ) : (
              <div className="w-full h-56 bg-slate-100 rounded-2xl flex items-center justify-center text-slate-400 text-sm border-2 border-dashed border-slate-300">
                [Image placeholder]
              </div>
            )}
            {d.caption && <figcaption className="text-sm text-slate-600 mt-3 text-center">{d.caption as string}</figcaption>}
          </figure>
        );
      };
      
      return <ImageRenderer />;
    }

    case 'video': {
      const VideoRenderer = () => {
        const [fileSrc, setFileSrc] = useState('');
        const embed = (d.embedCode as string) || (d.text as string) || '';

        useEffect(() => {
          if (d.assetId) {
            getAssetBlobUrl(d.assetId as string).then(setFileSrc);
          } else if (d.url) {
            setFileSrc(d.url as string);
          }
        }, []);

        // Raw embed/iframe code pasted by the author
        if (embed && embed.includes('<')) {
          return (
            <div className="my-2">
              <div
                className="relative w-full overflow-hidden rounded-2xl shadow-lg ring-1 ring-slate-200 [&_iframe]:absolute [&_iframe]:inset-0 [&_iframe]:w-full [&_iframe]:h-full"
                style={{ paddingBottom: '56.25%' }}
                dangerouslySetInnerHTML={{ __html: embed }}
              />
              {d.altText && <div className="text-sm text-slate-600 mt-3 text-center">{d.altText as string}</div>}
            </div>
          );
        }

        if (fileSrc) {
          let embedUrl = fileSrc;
          let isEmbed = false;
          if (fileSrc.includes('youtube.com/watch')) {
            const id = new URL(fileSrc).searchParams.get('v');
            embedUrl = `https://www.youtube.com/embed/${id}`; isEmbed = true;
          } else if (fileSrc.includes('youtu.be/')) {
            embedUrl = `https://www.youtube.com/embed/${fileSrc.split('youtu.be/')[1]?.split('?')[0]}`; isEmbed = true;
          } else if (fileSrc.includes('vimeo.com/')) {
            embedUrl = `https://player.vimeo.com/video/${fileSrc.split('vimeo.com/')[1]?.split('?')[0]}`; isEmbed = true;
          }

          if (isEmbed) {
            return (
              <div className="my-2">
                <div className="relative w-full rounded-2xl overflow-hidden shadow-lg ring-1 ring-slate-200" style={{ paddingBottom: '56.25%' }}>
                  <iframe src={embedUrl} className="absolute inset-0 w-full h-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen title={(d.altText as string) || 'Video'} />
                </div>
                {d.altText && <div className="text-sm text-slate-600 mt-3 text-center">{d.altText as string}</div>}
              </div>
            );
          }

          return (
            <div className="my-2">
              <video src={fileSrc} controls className="w-full rounded-2xl shadow-lg ring-1 ring-slate-200" aria-label={(d.altText as string) || 'Video'}>
                Your browser does not support the video tag.
              </video>
              {d.altText && <div className="text-sm text-slate-600 mt-3 text-center">{d.altText as string}</div>}
            </div>
          );
        }

        return (
          <div className="my-2 aspect-video bg-slate-100 rounded-2xl flex items-center justify-center text-slate-400 text-sm border-2 border-dashed border-slate-300">
            [Add a video embed code or URL]
          </div>
        );
      };
      return <VideoRenderer />;
    }

    case 'callout':
    case 'warning':
    case 'note': {
      const styles: Record<string, { bg: string; border: string; icon: string; iconBg: string; iconColor: string }> = {
        info: { bg: 'bg-blue-50', border: 'border-blue-200', icon: 'ℹ', iconBg: 'bg-blue-100', iconColor: 'text-blue-700' },
        warning: { bg: 'bg-amber-50', border: 'border-amber-200', icon: '⚠', iconBg: 'bg-amber-100', iconColor: 'text-amber-700' },
        note: { bg: 'bg-slate-50', border: 'border-slate-200', icon: '✎', iconBg: 'bg-slate-100', iconColor: 'text-slate-700' },
        tip: { bg: 'bg-emerald-50', border: 'border-emerald-200', icon: '💡', iconBg: 'bg-emerald-100', iconColor: 'text-emerald-700' },
        important: { bg: 'bg-red-50', border: 'border-red-200', icon: '!', iconBg: 'bg-red-100', iconColor: 'text-red-700' },
      };
      const c = styles[d.variant as string] || styles.info;
      return (
        <div className={`${c.bg} border ${c.border} rounded-xl p-5 flex gap-4`}>
          <div className={`w-9 h-9 rounded-lg ${c.iconBg} ${c.iconColor} flex items-center justify-center text-base font-bold flex-shrink-0`}>
            {c.icon}
          </div>
          <div className="flex-1">
            {d.title && <div className="font-semibold text-slate-900 mb-1">{d.title}</div>}
            <p className="text-slate-700 text-sm leading-relaxed">{d.text}</p>
          </div>
        </div>
      );
    }

    case 'accordion':
      return <AccordionRenderer items={(d.items as any[]) || []} theme={theme} screenId={screenId} />;

    case 'tabs':
      return <TabsRenderer items={(d.items as any[]) || []} theme={theme} screenId={screenId} />;

    case 'cards':
      return <FlipCardsRenderer items={(d.items as any[]) || []} theme={theme} />;

    case 'steps':
      return <StepsRenderer items={(d.items as any[]) || []} theme={theme} />;

    case 'table': {
      const headers = d.headers as string[];
      const rows = d.rows as string[][];
      return (
        <div className="overflow-hidden rounded-xl border border-slate-200 shadow-sm">
          <table className="w-full text-sm">
            {headers && (
              <thead>
                <tr style={{ backgroundColor: `${theme.primaryColor}10` }}>
                  {headers.map((h, i) => (
                    <th key={i} className="px-5 py-3 text-left font-semibold text-slate-900">{h}</th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody className="divide-y divide-slate-200 bg-white">
              {rows?.map((row, ri) => (
                <tr key={ri} className="hover:bg-slate-50 transition-colors">
                  {row.map((cell, ci) => (
                    <td key={ci} className="px-5 py-3 text-slate-700">{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    default:
      return <p className="text-slate-400 italic text-sm">[{block.type} block]</p>;
  }
}

// --- Interactive sub-components ---

function AccordionRenderer({ items, theme, screenId }: { items: { title: string; content: string }[]; theme: Theme; screenId?: string }) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const [revealed, setRevealed] = useState<Set<number>>(new Set([0]));
  const updateRuntimeState = useProjectStore((s) => s.updateRuntimeState);

  useEffect(() => {
    if (screenId) {
      updateRuntimeState(screenId, {
        totalInteractions: items.length,
        interactionsRevealed: revealed.size,
      });
    }
  }, [revealed.size, items.length, screenId, updateRuntimeState]);

  const handleToggle = (idx: number) => {
    setOpenIdx(openIdx === idx ? null : idx);
    if (openIdx !== idx) {
      setRevealed((prev) => new Set(prev).add(idx));
    }
  };
  return (
    <div className="rounded-2xl border border-slate-100 bg-white overflow-hidden divide-y divide-slate-100 shadow-sm">
      {items.map((item, i) => {
        const isOpen = openIdx === i;
        return (
          <div key={i} className="relative">
            {/* Accent left line when open */}
            {isOpen && (
              <div
                className="absolute left-0 top-0 bottom-0 w-1 transition-all"
                style={{ backgroundColor: theme.primaryColor }}
              />
            )}
            <button
              onClick={() => handleToggle(i)}
              className={`w-full px-6 py-5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors ${isOpen ? 'pl-7' : ''}`}
            >
              <span className={`font-semibold text-base ${isOpen ? 'text-slate-900' : 'text-slate-800'}`}>
                {item.title || `Section ${i + 1}`}
              </span>
              <ChevronDown
                size={18}
                className="transition-transform duration-300 flex-shrink-0 ml-4"
                style={{
                  color: isOpen ? theme.primaryColor : '#94a3b8',
                  transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                }}
              />
            </button>
            <div
              className="overflow-hidden transition-all duration-300 ease-out"
              style={{ maxHeight: isOpen ? 600 : 0 }}
            >
              <div className={`px-6 pb-5 text-slate-600 text-[15px] leading-relaxed ${isOpen ? 'pl-7' : ''}`}>
                {item.content}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function TabsRenderer({ items, theme, screenId }: { items: { label: string; content: string }[]; theme: Theme; screenId?: string }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [viewed, setViewed] = useState<Set<number>>(new Set([0]));
  const updateRuntimeState = useProjectStore((s) => s.updateRuntimeState);

  useEffect(() => {
    if (screenId) {
      updateRuntimeState(screenId, {
        totalInteractions: items.length,
        interactionsRevealed: viewed.size,
      });
    }
  }, [viewed.size, items.length, screenId, updateRuntimeState]);

  const handleTabClick = (idx: number) => {
    setActiveIdx(idx);
    setViewed((prev) => new Set(prev).add(idx));
  };
  return (
    <div className="rounded-2xl border border-slate-100 bg-white shadow-sm overflow-hidden">
      <div
        role="tablist"
        className="flex flex-wrap gap-1.5 p-2 bg-slate-50 border-b border-slate-100"
      >
        {items.map((item, i) => {
          const active = activeIdx === i;
          return (
            <button
              key={i}
              role="tab"
              aria-selected={active}
              onClick={() => handleTabClick(i)}
              className="px-3.5 py-2 text-sm font-semibold rounded-lg transition-all flex-shrink-0"
              style={{
                color: active ? '#ffffff' : '#475569',
                backgroundColor: active ? theme.primaryColor : 'transparent',
                boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
              }}
              onMouseEnter={(e) => {
                if (!active) e.currentTarget.style.backgroundColor = '#e2e8f0';
              }}
              onMouseLeave={(e) => {
                if (!active) e.currentTarget.style.backgroundColor = 'transparent';
              }}
            >
              {item.label || `Tab ${i + 1}`}
            </button>
          );
        })}
      </div>
      <div className="px-6 py-6 text-slate-700 text-[15px] leading-relaxed min-h-[120px] whitespace-pre-wrap">
        {items[activeIdx]?.content}
      </div>
    </div>
  );
}

function FlipCardsRenderer({ items, theme }: { items: { front: string; back: string }[]; theme: Theme }) {
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {items.map((item, i) => {
        const isFlipped = flipped[i];
        return (
          <button
            key={i}
            onClick={() => setFlipped((f) => ({ ...f, [i]: !f[i] }))}
            className="relative h-48 rounded-2xl text-left group transition-transform hover:-translate-y-0.5"
            style={{ perspective: 1000 }}
          >
            <div
              className="absolute inset-0 transition-transform duration-500"
              style={{
                transformStyle: 'preserve-3d',
                transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
              }}
            >
              {/* Front */}
              <div
                className="absolute inset-0 rounded-2xl p-7 flex flex-col items-center justify-center text-center shadow-lg group-hover:shadow-xl transition-shadow"
                style={{
                  backfaceVisibility: 'hidden',
                  background: `linear-gradient(135deg, ${theme.primaryColor} 0%, ${darken(theme.primaryColor, 20)} 100%)`,
                }}
              >
                <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/70 mb-4">Tap to reveal</div>
                <div className="text-xl font-bold text-white leading-tight">{item.front}</div>
              </div>
              {/* Back */}
              <div
                className="absolute inset-0 rounded-2xl p-6 bg-white shadow-lg flex items-center justify-center text-center overflow-y-auto"
                style={{
                  backfaceVisibility: 'hidden',
                  transform: 'rotateY(180deg)',
                  borderTop: `4px solid ${theme.primaryColor}`,
                }}
              >
                <div className="text-[15px] text-slate-700 leading-relaxed">{item.back}</div>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function StepsRenderer({ items, theme }: { items: { title: string; description: string }[]; theme: Theme }) {
  return (
    <div className="relative">
      {/* Vertical line */}
      <div
        className="absolute left-5 top-5 bottom-5 w-0.5"
        style={{ backgroundColor: `${theme.primaryColor}30` }}
      />
      <div className="space-y-6">
        {items.map((item, i) => (
          <div key={i} className="flex gap-5 relative">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold flex-shrink-0 shadow-md ring-4 ring-white relative z-10"
              style={{ backgroundColor: theme.primaryColor }}
            >
              {i + 1}
            </div>
            <div className="flex-1 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="font-semibold text-slate-900 text-lg mb-1">{item.title}</div>
              <div className="text-sm text-slate-600 leading-relaxed">{item.description}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// --- Helpers ---

function darken(hex: string, amount: number): string {
  // Simple darken for gradient end. Returns a slightly darker hex.
  const m = hex.replace('#', '').match(/.{2}/g);
  if (!m) return hex;
  const [r, g, b] = m.map((x) => Math.max(0, parseInt(x, 16) - amount));
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function labelForScreenType(type: string): string {
  const labels: Record<string, string> = {
    content: 'Content',
    imageText: 'Lesson',
    video: 'Video',
    accordion: 'Explore',
    tabs: 'Tabs',
    flipCards: 'Flip Cards',
    processSteps: 'Process',
    timeline: 'Timeline',
    clickReveal: 'Click & Reveal',
    hotspot: 'Hotspot',
    checklist: 'Checklist',
    scenario: 'Scenario',
    branchingChoice: 'Choice',
    knowledgeCheck: 'Knowledge Check',
  };
  return labels[type] || 'Lesson';
}
