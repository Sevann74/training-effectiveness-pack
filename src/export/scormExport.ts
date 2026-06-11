import JSZip from 'jszip';
import type { CourseProject } from '@/models/types';
import { renderPlayerHTML } from './scormPlayer';
import { getAsset } from '@/storage/db';

export type ScormVersion = '1.2' | '2004';

// Convert a Blob to a base64 data URL string.
function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

// Resolve a single assetId to a data URL, or return '' if unavailable.
async function resolveAssetDataUrl(assetId: string): Promise<string> {
  try {
    const blob = await getAsset(assetId);
    if (!blob) return '';
    return await blobToDataUrl(blob);
  } catch {
    return '';
  }
}

/**
 * Returns a deep clone of the project where every IndexedDB asset reference
 * (image blocks, screen backgrounds, theme logo) is replaced with an inline
 * base64 data URL, so the exported package is fully self-contained and works
 * offline / on the file:// protocol / inside any LMS.
 */
async function embedAssets(project: CourseProject): Promise<CourseProject> {
  const clone: CourseProject = JSON.parse(JSON.stringify(project));

  // Theme logo
  if (clone.theme?.logoAssetId) {
    const url = await resolveAssetDataUrl(clone.theme.logoAssetId);
    if (url) clone.theme.logoUrl = url;
  }

  for (const screen of clone.screens || []) {
    // Screen background image
    if (screen.background?.type === 'image' && screen.background.imageAssetId) {
      const url = await resolveAssetDataUrl(screen.background.imageAssetId);
      if (url) screen.background.imageUrl = url;
    }
    // Image blocks
    for (const block of screen.blocks || []) {
      const d = block.data as Record<string, any>;
      if ((block.type === 'image' || block.type === 'video') && d?.assetId && !d.url) {
        const url = await resolveAssetDataUrl(d.assetId as string);
        if (url) d.url = url;
      }
    }
  }

  return clone;
}

/**
 * Generates a SCORM-compliant ZIP package that can be uploaded to any LMS.
 * The package contains:
 *   - imsmanifest.xml (SCORM metadata + structure)
 *   - index.html (the course player UI)
 *   - course.js (the player runtime that reads project.json)
 *   - project.json (the full CourseProject data)
 *   - scorm-api.js (SCORM API wrapper for tracking)
 *   - styles.css
 */
export async function generateScormPackage(
  project: CourseProject,
  version: ScormVersion = '1.2'
): Promise<Blob> {
  const zip = new JSZip();

  // Resolve all IndexedDB asset references to inline data URLs so the
  // package is fully self-contained (images work offline and in any LMS).
  const resolved = await embedAssets(project);

  // 1. SCORM manifest
  zip.file('imsmanifest.xml', buildManifest(resolved, version));

  // 2. SCORM schema files (minimal required set)
  if (version === '1.2') {
    zip.file('adlcp_rootv1p2.xsd', ADLCP_SCHEMA);
    zip.file('ims_xml.xsd', IMS_XML_SCHEMA);
    zip.file('imscp_rootv1p1p2.xsd', IMSCP_SCHEMA);
    zip.file('imsmd_rootv1p2p1.xsd', IMSMD_SCHEMA);
  }

  // 3. Course content. The project data is inlined into index.html so the
  // player works even when opened directly via the file:// protocol (where
  // fetch() of a sibling JSON file is blocked by the browser).
  zip.file('index.html', renderPlayerHTML(resolved, version));
  zip.file('project.json', JSON.stringify(resolved, null, 2));
  zip.file('scorm-api.js', SCORM_API_WRAPPER);
  zip.file('course.js', COURSE_RUNTIME);
  zip.file('styles.css', PLAYER_STYLES);

  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

// ============================================================
// imsmanifest.xml builder
// ============================================================

function buildManifest(project: CourseProject, version: ScormVersion): string {
  const safeId = project.id.replace(/[^a-zA-Z0-9-]/g, '_');
  const title = escapeXml(project.title || 'Course');
  const passScore = (project.quizSettings.passScore || 80) / 100;

  if (version === '1.2') {
    return `<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier="MANIFEST_${safeId}" version="1.0"
  xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2"
  xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.imsproject.org/xsd/imscp_rootv1p1p2 imscp_rootv1p1p2.xsd
                      http://www.imsglobal.org/xsd/imsmd_rootv1p2p1 imsmd_rootv1p2p1.xsd
                      http://www.adlnet.org/xsd/adlcp_rootv1p2 adlcp_rootv1p2.xsd">
  <metadata>
    <schema>ADL SCORM</schema>
    <schemaversion>1.2</schemaversion>
  </metadata>
  <organizations default="ORG_${safeId}">
    <organization identifier="ORG_${safeId}">
      <title>${title}</title>
      <item identifier="ITEM_${safeId}" identifierref="RES_${safeId}" isvisible="true">
        <title>${title}</title>
        <adlcp:masteryscore>${Math.round(passScore * 100)}</adlcp:masteryscore>
      </item>
    </organization>
  </organizations>
  <resources>
    <resource identifier="RES_${safeId}" type="webcontent" adlcp:scormtype="sco" href="index.html">
      <file href="index.html"/>
      <file href="project.json"/>
      <file href="scorm-api.js"/>
      <file href="course.js"/>
      <file href="styles.css"/>
    </resource>
  </resources>
</manifest>`;
  }

  // SCORM 2004 (4th edition)
  return `<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier="MANIFEST_${safeId}" version="1.0"
  xmlns="http://www.imsglobal.org/xsd/imscp_v1p1"
  xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_v1p3"
  xmlns:adlseq="http://www.adlnet.org/xsd/adlseq_v1p3"
  xmlns:adlnav="http://www.adlnet.org/xsd/adlnav_v1p3"
  xmlns:imsss="http://www.imsglobal.org/xsd/imsss"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <metadata>
    <schema>ADL SCORM</schema>
    <schemaversion>2004 4th Edition</schemaversion>
  </metadata>
  <organizations default="ORG_${safeId}">
    <organization identifier="ORG_${safeId}">
      <title>${title}</title>
      <item identifier="ITEM_${safeId}" identifierref="RES_${safeId}">
        <title>${title}</title>
        <imsss:sequencing>
          <imsss:objectives>
            <imsss:primaryObjective objectiveID="PRIMARY" satisfiedByMeasure="true">
              <imsss:minNormalizedMeasure>${passScore}</imsss:minNormalizedMeasure>
            </imsss:primaryObjective>
          </imsss:objectives>
        </imsss:sequencing>
      </item>
    </organization>
  </organizations>
  <resources>
    <resource identifier="RES_${safeId}" type="webcontent" adlcp:scormType="sco" href="index.html">
      <file href="index.html"/>
      <file href="project.json"/>
      <file href="scorm-api.js"/>
      <file href="course.js"/>
      <file href="styles.css"/>
    </resource>
  </resources>
</manifest>`;
}

function escapeXml(s: string): string {
  return s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]!));
}

// ============================================================
// SCORM API Wrapper (cross-version: handles both 1.2 and 2004)
// ============================================================

const SCORM_API_WRAPPER = `// Universal SCORM API wrapper - supports both SCORM 1.2 and 2004
(function () {
  var api = null;
  var apiVersion = null; // '1.2' or '2004'
  var maxFindAPITries = 500;

  function findAPI(win) {
    var tries = 0;
    while (win && !win.API && !win.API_1484_11 && tries < maxFindAPITries) {
      if (win.parent === win) return null;
      win = win.parent;
      tries++;
    }
    return win;
  }

  function getAPIHandle() {
    if (api) return api;
    var win = findAPI(window);
    if (!win) win = findAPI(window.opener || {});
    if (!win) return null;
    if (win.API_1484_11) { api = win.API_1484_11; apiVersion = '2004'; }
    else if (win.API) { api = win.API; apiVersion = '1.2'; }
    return api;
  }

  window.SCORM = {
    init: function () {
      var a = getAPIHandle();
      if (!a) { console.warn('[SCORM] API not found - running standalone'); return false; }
      var result = apiVersion === '2004' ? a.Initialize('') : a.LMSInitialize('');
      console.log('[SCORM ' + apiVersion + '] Initialize:', result);
      return result === 'true';
    },
    terminate: function () {
      var a = getAPIHandle();
      if (!a) return false;
      this.commit();
      return (apiVersion === '2004' ? a.Terminate('') : a.LMSFinish('')) === 'true';
    },
    commit: function () {
      var a = getAPIHandle();
      if (!a) return false;
      return (apiVersion === '2004' ? a.Commit('') : a.LMSCommit('')) === 'true';
    },
    set: function (key1p2, value1p2, key2004, value2004) {
      var a = getAPIHandle();
      if (!a) return false;
      if (apiVersion === '2004') return a.SetValue(key2004 || key1p2, value2004 != null ? value2004 : value1p2) === 'true';
      return a.LMSSetValue(key1p2, value1p2) === 'true';
    },
    get: function (key1p2, key2004) {
      var a = getAPIHandle();
      if (!a) return '';
      if (apiVersion === '2004') return a.GetValue(key2004 || key1p2);
      return a.LMSGetValue(key1p2);
    },
    version: function () { return apiVersion; },
    // High-level helpers
    setScore: function (score, min, max) {
      if (apiVersion === '2004') {
        this.set(null, null, 'cmi.score.raw', String(score));
        this.set(null, null, 'cmi.score.min', String(min || 0));
        this.set(null, null, 'cmi.score.max', String(max || 100));
        this.set(null, null, 'cmi.score.scaled', String((score / (max || 100)).toFixed(2)));
      } else {
        this.set('cmi.core.score.raw', String(score));
        this.set('cmi.core.score.min', String(min || 0));
        this.set('cmi.core.score.max', String(max || 100));
      }
    },
    setCompleted: function () {
      if (apiVersion === '2004') {
        this.set(null, null, 'cmi.completion_status', 'completed');
      } else {
        this.set('cmi.core.lesson_status', 'completed');
      }
    },
    setPassed: function (passed) {
      if (apiVersion === '2004') {
        this.set(null, null, 'cmi.success_status', passed ? 'passed' : 'failed');
        this.set(null, null, 'cmi.completion_status', 'completed');
      } else {
        this.set('cmi.core.lesson_status', passed ? 'passed' : 'failed');
      }
    },
    setSuspendData: function (data) {
      var str = typeof data === 'string' ? data : JSON.stringify(data);
      if (apiVersion === '2004') this.set(null, null, 'cmi.suspend_data', str);
      else this.set('cmi.suspend_data', str);
    },
    getSuspendData: function () {
      var raw = apiVersion === '2004' ? this.get(null, 'cmi.suspend_data') : this.get('cmi.suspend_data');
      try { return raw ? JSON.parse(raw) : null; } catch (e) { return raw; }
    },
    setLocation: function (loc) {
      if (apiVersion === '2004') this.set(null, null, 'cmi.location', String(loc));
      else this.set('cmi.core.lesson_location', String(loc));
    },
    getLocation: function () {
      return apiVersion === '2004' ? this.get(null, 'cmi.location') : this.get('cmi.core.lesson_location');
    },
  };
})();`;

// ============================================================
// Course Runtime (renders blocks from project.json)
// ============================================================

const COURSE_RUNTIME = `// Course runtime - renders the player from inlined course data
(function () {
  var project = window.__COURSE__ || null;
  if (!project) {
    try {
      var res = fetch('project.json');
      // Note: fetch returns a Promise; we handle it synchronously below for file:// fallback
    } catch (e) {
      project = null;
    }
  }
  if (!project || !project.screens) {
    document.getElementById('app').innerHTML = '<div class="error">Failed to load course data.</div>';
    return;
  }

  var hasScorm = window.SCORM && window.SCORM.init();
  var resumed = hasScorm ? window.SCORM.getSuspendData() : null;
  var state = {
    currentIdx: (resumed && typeof resumed.currentIdx === 'number') ? resumed.currentIdx : 0,
    answers: (resumed && resumed.answers) || {},
    quizSubmitted: (resumed && resumed.quizSubmitted) || {},
    quizPos: (resumed && resumed.quizPos) || {},
    quizChecked: (resumed && resumed.quizChecked) || {},
    visited: (resumed && resumed.visited) || {},
  };

  function save() {
    if (!hasScorm) return;
    window.SCORM.setSuspendData({
      currentIdx: state.currentIdx,
      answers: state.answers,
      quizSubmitted: state.quizSubmitted,
      quizPos: state.quizPos,
      quizChecked: state.quizChecked,
      visited: state.visited,
    });
    window.SCORM.setLocation(state.currentIdx);
    window.SCORM.commit();
  }

  function goto(idx) {
    state.currentIdx = Math.max(0, Math.min(project.screens.length - 1, idx));
    state.visited[project.screens[state.currentIdx].id] = true;
    render();
    save();
  }

  function render() {
    var screen = project.screens[state.currentIdx];
    var theme = project.theme;
    var accent = theme.accentColor || theme.primaryColor;
    document.documentElement.style.setProperty('--brand', theme.primaryColor);
    document.documentElement.style.setProperty('--brand-dark', shade(theme.primaryColor, -20));
    document.documentElement.style.setProperty('--accent', accent);
    document.body.style.fontFamily = theme.fontFamily || 'Inter, system-ui, sans-serif';

    var progressPct = ((state.currentIdx + 1) / project.screens.length) * 100;
    var logoUrl = theme.logoUrl || '';

    var topbar = '<header class="topbar">' +
      '<div class="topbar-left">' +
        '<button class="menu-btn" title="Menu" onclick="window.__toggleToc()">☰</button>' +
        (logoUrl ? '<img src="' + esc(logoUrl) + '" alt="Logo" class="topbar-logo" />' : '') +
        '<div class="topbar-divider"></div>' +
        '<div class="topbar-info">' +
          '<div class="topbar-title">' + esc(project.title) + '</div>' +
          '<div class="topbar-type">' + esc(screenTypeLabel(screen.type)) + '</div>' +
        '</div>' +
      '</div>' +
      '<button class="exit-btn" onclick="window.__exit()">Exit</button>' +
    '</header>';

    var progress = '<div class="progress-track"><div class="progress-bar" style="width:' + progressPct + '%"></div></div>';

    var main = '<main class="main">' + renderScreen(screen) + '</main>';

    var footer = '<footer class="footer">' +
      '<button class="btn-secondary" onclick="window.__nav(-1)" ' + (state.currentIdx === 0 ? 'disabled' : '') + '><span class="arr">←</span> Previous</button>' +
      '<div class="footer-progress">' +
        '<div class="footer-track"><div class="footer-bar" style="width:' + progressPct + '%"></div></div>' +
        '<span class="footer-count">' + (state.currentIdx + 1) + ' <span>of</span> ' + project.screens.length + '</span>' +
      '</div>' +
      '<button class="btn-primary" onclick="window.__nav(1)" ' + (state.currentIdx === project.screens.length - 1 ? 'disabled' : '') + '>Continue <span class="arr">→</span></button>' +
    '</footer>';

    var viewedCount = project.screens.filter(function(s) { return !!state.visited[s.id]; }).length;
    var overallPct = (viewedCount / project.screens.length) * 100;
    var tocItems = project.screens.map(function(s, i) {
      var isCurrent = i === state.currentIdx;
      var isVisited = !!state.visited[s.id];
      var status = isVisited ? '✓' : '○';
      var statusColor = isVisited ? theme.primaryColor : '#cbd5e1';
      return '<button class="toc-item' + (isCurrent ? ' active' : '') + '" onclick="window.__gotoScreen(' + i + ')"' +
        (isCurrent ? ' style="border-left:3px solid ' + theme.primaryColor + ';padding-left:21px"' : '') + '>' +
        '<div class="toc-status" style="color:' + statusColor + '">' + status + '</div>' +
        '<div class="toc-info">' +
          '<div class="toc-type">' + esc(screenTypeLabel(s.type)) + '</div>' +
          '<div class="toc-name' + (isCurrent ? ' current' : '') + '"' + (isCurrent ? ' style="color:' + theme.primaryColor + '"' : '') + '>' + esc(s.title || 'Untitled') + '</div>' +
        '</div>' +
      '</button>';
    }).join('');
    var toc = '<div class="toc-overlay" id="toc-overlay" onclick="window.__closeToc()"></div>' +
      '<aside class="toc-sidebar" id="toc-sidebar">' +
        '<div class="toc-header">' +
          '<div class="toc-header-top">' +
            '<span class="toc-title">Course Contents</span>' +
            '<button class="toc-close" onclick="window.__closeToc()">✕</button>' +
          '</div>' +
          '<div class="toc-progress-labels">' +
            '<span>' + viewedCount + ' of ' + project.screens.length + ' viewed</span>' +
            '<span>' + Math.round(overallPct) + '%</span>' +
          '</div>' +
          '<div class="toc-progress-track"><div class="toc-progress-bar" style="width:' + overallPct + '%;background:' + theme.primaryColor + '"></div></div>' +
        '</div>' +
        '<div class="toc-list">' + tocItems + '</div>' +
      '</aside>';

    document.getElementById('app').innerHTML = topbar + progress + main + footer + toc;
  }

  function renderScreen(screen) {
    if (screen.type === 'title') return renderTitle(screen);
    if (screen.type === 'finalQuiz' || screen.type === 'knowledgeCheck') return renderQuiz(screen);
    if (screen.type === 'summary' || screen.type === 'acknowledgment') return renderSummary(screen);
    return renderContent(screen);
  }

  function renderTitle(screen) {
    var cover = screen.cover || {};
    var bg = screen.background || {};
    var bgUrl = (bg.type === 'image' && bg.imageUrl) ? bg.imageUrl : '';
    var eyebrow = cover.eyebrow || 'Course Module';
    var chips = cover.metaChips || [];
    var objectives = cover.objectives || [];
    var objectivesTitle = cover.objectivesTitle || (objectives.length ? "In This Course, You\'ll Learn:" : '');
    var ctaLabel = cover.ctaLabel || 'Start Course';
    var rest = screen.blocks;

    var left = '<div class="split-left">' +
      (eyebrow ? '<div class="eyebrow-row"><div class="eyebrow-text">' + esc(eyebrow) + '</div><div class="eyebrow-line"></div></div>' : '') +
      '<h1 class="split-title">' + esc(screen.title) + '</h1>' +
      (rest.length ? '<div class="split-intro">' + rest.map(renderBlock).join('') + '</div>' : '') +
      (chips.length ? '<div class="split-chips">' + chips.map(function(c) {
        return '<span class="chip"><span class="chip-dot"></span>' + esc(c) + '</span>';
      }).join('') + '</div>' : '') +
      '<button class="split-cta" onclick="window.__nav(1)">' + esc(ctaLabel).toUpperCase() + ' <span class="arr">→</span></button>' +
    '</div>';

    var right = '<div class="split-right"' + (bgUrl ? ' style="background-image:url(' + esc(bgUrl) + ')"' : '') + '>' +
      '<svg class="split-curve" viewBox="0 0 64 100" preserveAspectRatio="none" aria-hidden="true"><path d="M64,0 C16,30 16,70 64,100 L0,100 L0,0 Z" fill="rgb(248,250,252)"/></svg>' +
      (objectives.length ? '<div class="obj-card">' +
        (objectivesTitle ? '<div class="obj-title">' + esc(objectivesTitle) + '</div>' : '') +
        '<ul>' + objectives.map(function(o) {
          return '<li><span class="obj-check">✓</span>' + esc(o) + '</li>';
        }).join('') + '</ul>' +
      '</div>' : '') +
    '</div>';

    return '<div class="split-hero">' + left + right + '</div>';
  }

  function renderContent(screen) {
    var th = project.theme;
    var bg = screen.background || {};
    var hasBg = bg.type && bg.type !== 'none';
    var blocksHtml = '<div class="content-wrap">' +
      '<div class="blocks">' + screen.blocks.map(renderBlock).join('') + '</div>' +
    '</div>';

    if (hasBg) {
      var bgStyle = '';
      if (bg.type === 'solid') bgStyle = 'background-color:' + (bg.color || th.primaryColor);
      else if (bg.type === 'gradient') bgStyle = 'background:linear-gradient(135deg,' + (bg.gradientFrom || th.primaryColor) + ' 0%,' + (bg.gradientTo || th.secondaryColor || th.primaryColor) + ' 100%)';
      else if (bg.type === 'image' && bg.imageUrl) bgStyle = 'background-image:url(' + bg.imageUrl + ');background-size:cover;background-position:center';
      var light = bg.textColor !== 'dark';
      var overlay = (bg.type === 'image' && (bg.overlayOpacity || 0) > 0)
        ? '<div class="cbg-overlay" style="background:rgba(0,0,0,' + ((bg.overlayOpacity || 0) / 100) + ')"></div>' : '';
      var banner = '<div class="content-banner" style="' + bgStyle + '">' + overlay +
        '<div class="content-banner-inner">' +
          '<div class="cbg-line"' + (light ? '' : ' style="background:' + th.primaryColor + '"') + '></div>' +
          '<div class="cbg-tag' + (light ? ' light' : '') + '"' + (light ? '' : ' style="color:' + th.primaryColor + '"') + '>' + esc(screenTypeLabel(screen.type)) + '</div>' +
          '<h1 class="cbg-title' + (light ? ' light' : '') + '">' + esc(screen.title) + '</h1>' +
        '</div>' +
      '</div>';
      return banner + blocksHtml;
    }

    return '<div class="content-wrap">' +
      '<div class="screen-tag">' + esc(screenTypeLabel(screen.type)) + '</div>' +
      '<h1 class="screen-title">' + esc(screen.title) + '</h1>' +
      '<div class="blocks">' + screen.blocks.map(renderBlock).join('') + '</div>' +
    '</div>';
  }

  function renderSummary(screen) {
    var theme = project.theme;
    var isLast = state.currentIdx === project.screens.length - 1;
    return '<div class="summary-hero">' +
      '<div class="summary-hero-inner">' +
        '<div class="summary-hero-badge">' + (isLast ? 'Course Complete' : 'Module Recap') + '</div>' +
        '<h1 class="summary-hero-title">' + esc(screen.title) + '</h1>' +
        '<div class="summary-hero-line" style="background-color:' + (theme.accentColor || theme.primaryColor) + '"></div>' +
      '</div>' +
    '</div>' +
    '<div class="summary-body">' +
      '<div class="summary-card">' + screen.blocks.map(renderBlock).join('') + '</div>' +
    '</div>';
  }

  function renderQuiz(screen) {
    var questions = screen.quizQuestions || [];
    var sid = screen.id;
    var submitted = state.quizSubmitted[sid];
    var answers = state.answers[sid] || {};
    var checked = state.quizChecked[sid] || {};
    var pos = state.quizPos[sid] || 0;
    var passScore = project.quizSettings.passScore || 80;

    if (submitted) {
      var correctCount = 0;
      questions.forEach(function(q) {
        var selId = answers[q.id];
        var opt = (q.options || []).find(function(o) { return o.id === selId; });
        if (opt && opt.isCorrect) correctCount++;
      });
      var score = questions.length ? Math.round((correctCount / questions.length) * 100) : 0;
      var passed = score >= passScore;

      if (hasScorm) {
        window.SCORM.setScore(score, 0, 100);
        window.SCORM.setPassed(passed);
        save();
      }

      var dash = (score / 100) * 351.86;
      return '<div class="quiz-results">' +
        '<div class="quiz-results-card">' +
          '<div class="score-circle">' +
            '<svg class="score-svg" viewBox="0 0 128 128"><circle cx="64" cy="64" r="56" stroke="#e2e8f0" stroke-width="10" fill="none"/>' +
            '<circle cx="64" cy="64" r="56" stroke="' + (passed ? '#10b981' : '#ef4444') + '" stroke-width="10" fill="none" stroke-dasharray="' + dash + ' 351.86" stroke-linecap="round" transform="rotate(-90 64 64)"/>' +
            '</svg><div class="score-text">' + score + '%</div>' +
          '</div>' +
          '<div class="score-badge ' + (passed ? 'pass' : 'fail') + '">' + (passed ? '✓ Passed' : '✗ Failed') + '</div>' +
          '<h2>' + (passed ? 'Great job!' : 'Keep practicing') + '</h2>' +
          '<p class="score-sub">You answered <strong>' + correctCount + ' of ' + questions.length + '</strong> questions correctly.</p>' +
          '<p class="score-meta">Passing score: ' + passScore + '%</p>' +
          '<button class="btn-primary" onclick="window.__qretake(\\'' + sid + '\\')">Retake Quiz</button>' +
        '</div>' +
      '</div>';
    }

    // One question at a time
    var q = questions[pos];
    if (!q) return '<div class="content-wrap"><p class="muted">No questions available.</p></div>';

    var qid = q.id;
    var userAns = answers[qid];
    var isChecked = !!checked[qid];
    var isCorrect = false;
    if (isChecked && userAns) {
      var chosen = (q.options || []).find(function(o) { return o.id === userAns; });
      isCorrect = !!(chosen && chosen.isCorrect);
    }

    var quizLabel = screen.type === 'finalQuiz' ? 'Final Assessment' : 'Knowledge Check';
    var quizProgress = questions.length ? ((pos + (isChecked ? 1 : 0)) / questions.length) * 100 : 0;

    var optsHtml = (q.options || []).map(function(opt) {
      var sel = userAns === opt.id;
      var correctOpt = opt.isCorrect;
      var cls = 'q-opt';
      var border = '#e2e8f0';
      var bg = 'white';
      var text = '#1e293b';
      var radioBorder = '#cbd5e1';
      var radioFill = '';
      var icon = '';

      if (isChecked) {
        if (sel && correctOpt) {
          border = '#10b981'; bg = '#ecfdf5'; icon = '<span class="q-icon ok">✓</span>';
        } else if (sel && !correctOpt) {
          border = '#ef4444'; bg = '#fef2f2'; icon = '<span class="q-icon bad">✗</span>';
        } else {
          bg = '#f8fafc'; text = '#94a3b8';
        }
      } else if (sel) {
        border = 'var(--brand)'; bg = 'rgba(13,148,136,0.04)'; radioBorder = 'var(--brand)'; radioFill = '<div class="radio-fill"></div>';
      }

      return '<button class="' + cls + '" onclick="window.__qsel(\\'' + sid + '\\',\\'' + qid + '\\',\\'' + opt.id + '\\')" ' + (isChecked ? 'disabled' : '') + ' style="border-color:' + border + ';background:' + bg + ';color:' + text + '">' +
        '<div class="radio" style="border-color:' + radioBorder + '">' + radioFill + '</div>' +
        '<span class="q-opt-text">' + esc(opt.text) + '</span>' + icon +
      '</button>';
    }).join('');

    var feedbackHtml = '';
    if (isChecked && q.feedbackCorrect && q.feedbackIncorrect) {
      var fbText = isCorrect ? q.feedbackCorrect : q.feedbackIncorrect;
      var fbClass = isCorrect ? 'fb-ok' : 'fb-bad';
      var fbTitle = isCorrect ? 'Correct!' : 'Not quite';
      var fbIcon = isCorrect ? '✓' : '✗';
      feedbackHtml = '<div class="feedback ' + fbClass + '">' +
        '<div class="feedback-title">' + fbIcon + ' ' + fbTitle + '</div>' +
        '<p>' + esc(fbText) + '</p>' +
      '</div>';
    }

    return '<div class="quiz-wrap">' +
      '<div class="quiz-header">' +
        '<div class="quiz-label">' + esc(quizLabel) + '</div>' +
        '<div class="quiz-counter">Question ' + (pos + 1) + ' of ' + questions.length + '</div>' +
      '</div>' +
      '<h1 class="quiz-title">' + esc(screen.title) + '</h1>' +
      '<div class="quiz-progress"><div class="quiz-progress-fill" style="width:' + quizProgress + '%"></div></div>' +
      '<div class="quiz-card">' +
        '<h2 class="quiz-qtext">' + esc(q.text) + '</h2>' +
        '<div class="quiz-opts">' + optsHtml + '</div>' +
        feedbackHtml +
      '</div>' +
      '<div class="quiz-actions">' +
        '<button class="btn-secondary" onclick="window.__qprev(\\'' + sid + '\\')" ' + (pos === 0 ? 'disabled' : '') + '><span class="arr">←</span> Previous</button>' +
        (!isChecked
          ? '<button class="btn-primary" onclick="window.__qsubmit(\\'' + sid + '\\',\\'' + qid + '\\')" ' + (!userAns ? 'disabled' : '') + '>Submit Answer</button>'
          : '<button class="btn-primary" onclick="window.__qnext(\\'' + sid + '\\')">' + (pos === questions.length - 1 ? 'See Results' : 'Next Question') + ' <span class="arr">→</span></button>') +
      '</div>' +
    '</div>';
  }

  function renderBlock(b) {
    var d = b.data || {};
    switch (b.type) {
      case 'heading':
        var lv = d.level || 2;
        return '<h' + lv + ' class="bh bh-' + lv + '">' + esc(d.text || '') + '</h' + lv + '>';
      case 'paragraph':
        return '<p class="bp">' + esc(d.text || '').replace(/\\n/g, '<br>') + '</p>';
      case 'bulletList':
        return '<ul class="bl">' + (d.items || []).map(function(i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul>';
      case 'numberedList':
        return '<ol class="bnl">' + (d.items || []).map(function(i, n) { return '<li><span class="num">' + (n + 1) + '</span>' + esc(i) + '</li>'; }).join('') + '</ol>';
      case 'image':
        return d.url ? '<figure class="bi"><img src="' + esc(d.url) + '" alt="' + esc(d.altText || '') + '"/>' + (d.altText ? '<figcaption>' + esc(d.altText) + '</figcaption>' : '') + '</figure>' : '';
      case 'video':
        var embed = d.embedCode || d.text || '';
        var vcap = d.altText ? '<div class="video-caption">' + esc(d.altText) + '</div>' : '';
        if (embed && embed.indexOf('<') !== -1) {
          return '<div class="video-block"><div class="video-embed">' + embed + '</div>' + vcap + '</div>';
        }
        var vurl = d.url || '';
        if (vurl) {
          var isEmbed = false;
          if (vurl.indexOf('youtube.com/watch') !== -1) { var ytm = vurl.match(/[?&]v=([^&]+)/); if (ytm) { vurl = 'https://www.youtube.com/embed/' + ytm[1]; isEmbed = true; } }
          else if (vurl.indexOf('youtu.be/') !== -1) { vurl = 'https://www.youtube.com/embed/' + vurl.split('youtu.be/')[1].split('?')[0]; isEmbed = true; }
          else if (vurl.indexOf('vimeo.com/') !== -1) { vurl = 'https://player.vimeo.com/video/' + vurl.split('vimeo.com/')[1].split('?')[0]; isEmbed = true; }
          if (isEmbed) {
            return '<div class="video-block"><div class="video-embed"><iframe src="' + esc(vurl) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen title="' + esc(d.altText || 'Video') + '"></iframe></div>' + vcap + '</div>';
          }
          return '<div class="video-block"><video src="' + esc(vurl) + '" controls aria-label="' + esc(d.altText || 'Video') + '">Your browser does not support the video tag.</video>' + vcap + '</div>';
        }
        return '<div class="video-placeholder">Video</div>';
      case 'callout': case 'warning': case 'note':
        var v = d.variant || 'info';
        var icons = { info: 'ℹ', warning: '⚠', note: '✎', tip: '💡', important: '!' };
        return '<div class="callout ' + v + '"><div class="callout-icon">' + (icons[v] || 'ℹ') + '</div><div><div class="callout-title">' + esc(d.title || '') + '</div><p>' + esc(d.text || '') + '</p></div></div>';
      case 'accordion':
        return '<div class="acc">' + (d.items || []).map(function(it, i) {
          return '<details class="acc-item"' + (i === 0 ? ' open' : '') + '><summary>' + esc(it.title) + '<span class="acc-chev">▾</span></summary><div class="acc-body">' + esc(it.content) + '</div></details>';
        }).join('') + '</div>';
      case 'tabs':
        var tabId = 'tabs-' + Math.random().toString(36).slice(2);
        return '<div class="tabs" id="' + tabId + '"><div class="tab-bar">' +
          (d.items || []).map(function(it, i) { return '<button class="tab' + (i === 0 ? ' active' : '') + '" onclick="window.__tab(\\'' + tabId + '\\',' + i + ')">' + esc(it.label) + '</button>'; }).join('') +
        '</div>' +
          (d.items || []).map(function(it, i) { return '<div class="tab-panel' + (i === 0 ? ' active' : '') + '">' + esc(it.content) + '</div>'; }).join('') +
        '</div>';
      case 'cards':
        return '<div class="cards">' + (d.items || []).map(function(it, i) {
          var cid = 'card-' + Math.random().toString(36).slice(2);
          return '<div class="card" id="' + cid + '" onclick="window.__flip(\\'' + cid + '\\')"><div class="card-inner"><div class="card-front"><div class="card-hint">Click to flip</div><div class="card-text">' + esc(it.front) + '</div></div><div class="card-back">' + esc(it.back) + '</div></div></div>';
        }).join('') + '</div>';
      case 'steps':
        return '<div class="steps">' + (d.items || []).map(function(it, i) {
          return '<div class="step"><div class="step-num">' + (i + 1) + '</div><div class="step-body"><h4>' + esc(it.title) + '</h4><p>' + esc(it.description) + '</p></div></div>';
        }).join('') + '</div>';
      case 'table':
        return '<div class="table-wrap"><table><thead><tr>' + (d.headers || []).map(function(h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          (d.rows || []).map(function(r) { return '<tr>' + r.map(function(c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') +
        '</tbody></table></div>';
      default: return '';
    }
  }

  function screenTypeLabel(t) {
    var m = { content: 'Lesson', imageText: 'Lesson', video: 'Video', accordion: 'Explore', tabs: 'Topics', flipCards: 'Flip Cards', processSteps: 'Process', timeline: 'Timeline', scenario: 'Scenario', knowledgeCheck: 'Quick Check' };
    return m[t] || 'Lesson';
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[<>&"']/g, function(c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function shade(hex, amt) { var m = hex.replace('#', '').match(/.{2}/g); if (!m) return hex; var r = m.map(function(x) { return Math.max(0, Math.min(255, parseInt(x, 16) + amt)); }); return '#' + r.map(function(v) { return v.toString(16).padStart(2, '0'); }).join(''); }

  // Global handlers
  window.__nav = function(dir) { goto(state.currentIdx + dir); window.scrollTo(0, 0); };
  window.__exit = function() { if (confirm('Exit course? Your progress will be saved.')) { if (hasScorm) window.SCORM.terminate(); window.close(); } };

  // Quiz one-question-at-a-time handlers
  window.__qsel = function(sid, qid, oid) {
    state.answers[sid] = state.answers[sid] || {};
    state.answers[sid][qid] = oid;
    render(); save();
  };
  window.__qsubmit = function(sid, qid) {
    state.quizChecked[sid] = state.quizChecked[sid] || {};
    state.quizChecked[sid][qid] = true;
    render(); save();
  };
  window.__qnext = function(sid) {
    var questions = (project.screens.find(function(s) { return s.id === sid; }) || {}).quizQuestions || [];
    var pos = state.quizPos[sid] || 0;
    if (pos < questions.length - 1) {
      state.quizPos[sid] = pos + 1;
    } else {
      state.quizSubmitted[sid] = true;
    }
    render(); save();
  };
  window.__qprev = function(sid) {
    var pos = state.quizPos[sid] || 0;
    if (pos > 0) { state.quizPos[sid] = pos - 1; render(); save(); }
  };
  window.__qretake = function(sid) {
    delete state.quizSubmitted[sid];
    delete state.quizChecked[sid];
    state.quizPos[sid] = 0;
    state.answers[sid] = {};
    render(); save();
  };

  // TOC handlers
  window.__toggleToc = function() {
    var overlay = document.getElementById('toc-overlay');
    var sidebar = document.getElementById('toc-sidebar');
    if (!overlay || !sidebar) return;
    if (sidebar.classList.contains('open')) { window.__closeToc(); }
    else { overlay.classList.add('open'); sidebar.classList.add('open'); }
  };
  window.__closeToc = function() {
    var overlay = document.getElementById('toc-overlay');
    var sidebar = document.getElementById('toc-sidebar');
    if (overlay) overlay.classList.remove('open');
    if (sidebar) sidebar.classList.remove('open');
  };
  window.__gotoScreen = function(idx) { window.__closeToc(); goto(idx); window.scrollTo(0, 0); };

  window.__flip = function(id) { var el = document.getElementById(id); if (el) el.classList.toggle('flipped'); };
  window.__tab = function(tid, idx) {
    var el = document.getElementById(tid); if (!el) return;
    el.querySelectorAll('.tab').forEach(function(b, i) { b.classList.toggle('active', i === idx); });
    el.querySelectorAll('.tab-panel').forEach(function(p, i) { p.classList.toggle('active', i === idx); });
  };

  // Track completion when reaching last screen
  function checkCompletion() {
    var lastIdx = project.screens.length - 1;
    var hasQuiz = project.screens.some(function(s) { return s.type === 'finalQuiz'; });
    if (state.currentIdx === lastIdx && !hasQuiz && hasScorm) {
      window.SCORM.setCompleted();
      save();
    }
  }

  // Unload handler
  window.addEventListener('beforeunload', function() {
    if (hasScorm) window.SCORM.terminate();
  });

  goto(state.currentIdx);
  var origRender = render;
  render = function() { origRender(); checkCompletion(); };
})();`

// ============================================================
// Player HTML and CSS imported from scormPlayer
// ============================================================

const PLAYER_STYLES = `/* SCORM Player Styles — matches in-app preview */
:root { --brand: #0d9488; --brand-dark: #0a7268; --accent: #0d9488; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { height: 100%; }
body { font-family: 'Inter', system-ui, sans-serif; background: #f8fafc; color: #0f172a; line-height: 1.6; }
#app { min-height: 100vh; display: flex; flex-direction: column; }

/* Topbar */
.topbar { background: white; border-bottom: 1px solid #f1f5f9; padding: 0 24px; height: 64px; display: flex; align-items: center; justify-content: space-between; flex-shrink: 0; }
.topbar-left { display: flex; align-items: center; gap: 16px; min-width: 0; flex: 1; }
.menu-btn { width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; border: none; background: transparent; border-radius: 8px; cursor: pointer; font-size: 18px; color: #475569; flex-shrink: 0; }
.menu-btn:hover { background: #f1f5f9; }
.topbar-logo { height: 40px; max-width: 180px; object-fit: contain; flex-shrink: 0; }
.topbar-divider { width: 1px; height: 24px; background: #e2e8f0; flex-shrink: 0; }
.topbar-info { min-width: 0; }
.topbar-title { font-size: 14px; font-weight: 600; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.3; }
.topbar-type { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.15em; color: #94a3b8; }
.exit-btn { padding: 8px 16px; border-radius: 8px; border: none; background: transparent; color: #64748b; font-size: 13px; font-weight: 500; cursor: pointer; }
.exit-btn:hover { background: #f1f5f9; color: #334155; }

/* Progress */
.progress-track { height: 3px; background: #f1f5f9; flex-shrink: 0; }
.progress-bar { height: 100%; background: var(--brand); transition: width .4s ease; }

/* Main & Footer */
.main { flex: 1; overflow-y: auto; }
.footer { background: white; border-top: 1px solid #f1f5f9; padding: 0 24px; height: 64px; display: flex; align-items: center; justify-content: space-between; flex-shrink: 0; }
.btn-primary { background: var(--brand); color: white; padding: 10px 20px; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; font-size: 14px; transition: opacity .15s; }
.btn-primary:disabled { opacity: .35; cursor: not-allowed; }
.btn-secondary { background: transparent; color: #475569; padding: 10px 20px; border: none; border-radius: 8px; cursor: pointer; font-size: 14px; transition: background .15s; }
.btn-secondary:hover { background: #f1f5f9; }
.btn-secondary:disabled { opacity: .35; cursor: not-allowed; }
.arr { display: inline-block; }
.footer-progress { display: flex; align-items: center; gap: 12px; flex: 1; max-width: 400px; margin: 0 24px; }
.footer-track { flex: 1; height: 6px; background: #f1f5f9; border-radius: 999px; overflow: hidden; }
.footer-bar { height: 100%; border-radius: 999px; background: var(--brand); transition: width .4s ease; }
.footer-count { font-size: 11px; font-weight: 600; color: #475569; white-space: nowrap; }
.footer-count span { color: #94a3b8; font-weight: 400; }

/* Split-Hero Title */
.split-hero { display: grid; grid-template-columns: 1fr 1fr; min-height: calc(100vh - 131px); }
.split-left { padding: 56px 64px; display: flex; flex-direction: column; justify-content: center; background: #f8fafc; }
.eyebrow-row { margin-bottom: 32px; display: inline-block; }
.eyebrow-text { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.2em; color: #0f172a; }
.eyebrow-line { width: 48px; height: 3px; background: var(--accent); border-radius: 2px; margin-top: 8px; }
.split-title { font-family: Georgia, 'Times New Roman', serif; font-size: 52px; font-weight: 700; line-height: 1.05; letter-spacing: -0.025em; color: #0f172a; margin-bottom: 24px; }
.split-intro { font-size: 15px; color: #475569; line-height: 1.7; max-width: 480px; margin-bottom: 28px; }
.split-intro p { margin-bottom: 12px; }
.split-chips { display: flex; flex-wrap: wrap; gap: 16px; margin-bottom: 32px; }
.chip { display: inline-flex; align-items: center; gap: 8px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.15em; color: #334155; }
.chip-dot { width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--accent); }
.split-cta { display: inline-flex; align-items: center; gap: 8px; padding: 14px 28px; background: var(--brand); color: white; border: none; border-radius: 8px; font-size: 13px; font-weight: 700; letter-spacing: 0.05em; cursor: pointer; width: max-content; box-shadow: 0 2px 8px rgba(13,148,136,0.25); }
.split-cta:hover { opacity: .92; }
.split-right { position: relative; background: #e2e8f0; background-size: cover; background-position: center; min-height: 300px; overflow: hidden; }
.missing-bg { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #f1f5f9; color: #64748b; z-index: 1; }
.missing-bg-icon { font-size: 48px; margin-bottom: 12px; opacity: 0.5; }
.missing-bg-text { font-size: 14px; font-weight: 600; margin-bottom: 8px; }
.missing-bg-id { font-size: 10px; font-family: monospace; background: #e2e8f0; padding: 4px 8px; border-radius: 4px; }
.missing-img { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 48px 24px; background: #f8fafc; border: 2px dashed #cbd5e1; border-radius: 16px; color: #64748b; text-align: center; margin: 24px 0; }
.missing-img-icon { font-size: 36px; margin-bottom: 8px; opacity: 0.5; }
.missing-img-text { font-size: 13px; font-weight: 600; margin-bottom: 6px; }
.missing-img-id { font-size: 10px; font-family: monospace; background: #e2e8f0; padding: 3px 6px; border-radius: 4px; }
.split-curve { position: absolute; left: -1px; top: 0; bottom: 0; height: 100%; width: 64px; z-index: 2; }
.obj-card { position: absolute; bottom: 32px; right: 40px; max-width: 280px; background: rgba(15,23,42,0.92); backdrop-filter: blur(8px); color: white; border-radius: 16px; padding: 24px; box-shadow: 0 12px 40px rgba(0,0,0,0.25); z-index: 3; }
.obj-title { font-size: 14px; font-weight: 700; margin-bottom: 16px; }
.obj-card ul { list-style: none; padding: 0; display: grid; gap: 10px; }
.obj-card li { display: flex; align-items: flex-start; gap: 10px; font-size: 13px; line-height: 1.45; }
.obj-check { width: 18px; height: 18px; border-radius: 50%; background: rgba(255,255,255,0.15); display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; flex-shrink: 0; margin-top: 1px; }

/* Content Screens */
.content-wrap { max-width: 720px; margin: 0 auto; padding: 48px 24px; }
.screen-tag { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.15em; color: var(--brand); margin-bottom: 10px; }
.screen-title { font-size: 32px; font-weight: 700; letter-spacing: -0.02em; margin-bottom: 28px; padding-bottom: 16px; border-bottom: 1px solid #e2e8f0; }
.screen-title.center { text-align: center; }
.muted { color: #64748b; }

.blocks > * + * { margin-top: 24px; }
.bh-1 { font-size: 28px; font-weight: 700; color: #0f172a; }
.bh-2 { font-size: 24px; font-weight: 700; color: #0f172a; }
.bh-3 { font-size: 20px; font-weight: 600; color: #1e293b; }
.bp { color: #475569; font-size: 15px; line-height: 1.7; }
.bl, .bnl { list-style: none; padding-left: 0; }
.bl li { padding-left: 20px; position: relative; margin: 10px 0; color: #475569; font-size: 15px; }
.bl li:before { content: ''; position: absolute; left: 0; top: 10px; width: 6px; height: 6px; border-radius: 50%; background: var(--brand); }
.bnl li { display: flex; gap: 12px; margin: 10px 0; color: #475569; font-size: 15px; }
.bnl .num { background: color-mix(in srgb, var(--brand) 12%, white); color: var(--brand); width: 26px; height: 26px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; flex-shrink: 0; }

/* Summary */
.summary-hero { background: linear-gradient(135deg, var(--brand), var(--brand-dark)); padding: 80px 24px; text-align: center; color: white; position: relative; }
.summary-hero-inner { max-width: 640px; margin: 0 auto; }
.summary-hero-badge { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.25em; margin-bottom: 16px; opacity: .9; }
.summary-hero-title { font-family: Georgia, 'Times New Roman', serif; font-size: 44px; font-weight: 700; line-height: 1.1; letter-spacing: -0.02em; }
.summary-hero-line { width: 48px; height: 3px; border-radius: 2px; margin: 24px auto 0; }
.summary-body { max-width: 720px; margin: -32px auto 0; padding: 0 24px 48px; position: relative; z-index: 1; }
.summary-card { background: white; border-radius: 16px; padding: 32px; box-shadow: 0 4px 20px rgba(0,0,0,0.06); }
.summary-card > * + * { margin-top: 20px; }

.bi { margin: 0; }
.bi img { width: 100%; border-radius: 16px; box-shadow: 0 4px 12px rgba(0,0,0,.08); }
.bi figcaption { text-align: center; font-size: 12px; color: #94a3b8; margin-top: 8px; font-style: italic; }

.callout { display: flex; gap: 16px; padding: 20px; border-radius: 12px; border: 1px solid; }
.callout-icon { width: 36px; height: 36px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-weight: 700; flex-shrink: 0; }
.callout-title { font-weight: 600; margin-bottom: 4px; }
.callout.info { background: #eff6ff; border-color: #bfdbfe; } .callout.info .callout-icon { background: #dbeafe; color: #1e40af; }
.callout.warning { background: #fffbeb; border-color: #fde68a; } .callout.warning .callout-icon { background: #fef3c7; color: #b45309; }
.callout.note { background: #f8fafc; border-color: #e2e8f0; } .callout.note .callout-icon { background: #f1f5f9; color: #475569; }
.callout.tip { background: #ecfdf5; border-color: #a7f3d0; } .callout.tip .callout-icon { background: #d1fae5; color: #047857; }
.callout.important { background: #fef2f2; border-color: #fecaca; } .callout.important .callout-icon { background: #fee2e2; color: #b91c1c; }

.acc { background: white; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; }
.acc-item { border-bottom: 1px solid #e2e8f0; }
.acc-item:last-child { border-bottom: none; }
.acc-item summary { padding: 16px 20px; cursor: pointer; font-weight: 600; list-style: none; display: flex; justify-content: space-between; align-items: center; }
.acc-item summary::-webkit-details-marker { display: none; }
.acc-chev { background: color-mix(in srgb, var(--brand) 15%, white); color: var(--brand); width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; transition: transform .2s; }
.acc-item[open] .acc-chev { transform: rotate(180deg); }
.acc-body { padding: 0 20px 16px; color: #475569; }

.tabs { background: white; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 1px 2px rgba(0,0,0,0.04); }
.tab-bar { background: #f8fafc; border-bottom: 1px solid #f1f5f9; display: flex; flex-wrap: wrap; gap: 6px; padding: 8px; }
.tab { padding: 8px 14px; background: transparent; border: none; border-radius: 8px; cursor: pointer; font-size: 14px; font-weight: 600; color: #475569; transition: background 0.15s, color 0.15s; flex-shrink: 0; }
.tab:hover { background: #e2e8f0; }
.tab.active { background: var(--brand); color: white; box-shadow: 0 1px 2px rgba(0,0,0,0.06); }
.tab.active:hover { background: var(--brand); }
.tab-panel { display: none; padding: 24px; color: #475569; line-height: 1.6; white-space: pre-wrap; }
.tab-panel.active { display: block; }

.cards { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
.card { height: 180px; cursor: pointer; perspective: 1000px; }
.card-inner { position: relative; width: 100%; height: 100%; transition: transform .5s; transform-style: preserve-3d; }
.card.flipped .card-inner { transform: rotateY(180deg); }
.card-front, .card-back { position: absolute; inset: 0; backface-visibility: hidden; border-radius: 12px; padding: 24px; display: flex; align-items: center; justify-content: center; text-align: center; box-shadow: 0 4px 12px rgba(0,0,0,.1); }
.card-front { background: linear-gradient(135deg, var(--brand), var(--brand-dark)); color: white; flex-direction: column; }
.card-back { background: white; border: 2px solid var(--brand); transform: rotateY(180deg); color: #334155; font-size: 14px; overflow-y: auto; }
.card-hint { font-size: 10px; text-transform: uppercase; letter-spacing: .1em; opacity: .7; margin-bottom: 12px; }
.card-text { font-size: 18px; font-weight: 700; }

.steps { position: relative; }
.steps:before { content: ''; position: absolute; left: 20px; top: 20px; bottom: 20px; width: 2px; background: color-mix(in srgb, var(--brand) 30%, transparent); }
.step { display: flex; gap: 20px; margin-bottom: 20px; position: relative; }
.step-num { width: 40px; height: 40px; border-radius: 50%; background: var(--brand); color: white; display: flex; align-items: center; justify-content: center; font-weight: 700; flex-shrink: 0; box-shadow: 0 0 0 4px white; z-index: 1; }
.step-body { background: white; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px 20px; flex: 1; }
.step-body h4 { font-size: 16px; margin-bottom: 4px; }
.step-body p { font-size: 14px; color: #64748b; }

.table-wrap { overflow: hidden; border-radius: 12px; border: 1px solid #e2e8f0; }
.table-wrap table { width: 100%; border-collapse: collapse; }
.table-wrap th { background: color-mix(in srgb, var(--brand) 10%, white); padding: 12px 20px; text-align: left; font-weight: 600; font-size: 14px; }
.table-wrap td { padding: 12px 20px; border-top: 1px solid #e2e8f0; background: white; font-size: 14px; color: #475569; }

/* Quiz — one question at a time */
.quiz-wrap { max-width: 640px; margin: 0 auto; padding: 48px 24px; }
.quiz-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
.quiz-label { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.2em; color: var(--brand); }
.quiz-counter { font-size: 12px; font-weight: 500; color: #64748b; }
.quiz-title { font-size: 26px; font-weight: 700; letter-spacing: -0.02em; color: #0f172a; }
.quiz-progress { margin-top: 16px; height: 6px; background: #f1f5f9; border-radius: 999px; overflow: hidden; }
.quiz-progress-fill { height: 100%; background: var(--brand); border-radius: 999px; transition: width .4s ease; }
.quiz-card { background: white; border: 1px solid #e2e8f0; border-radius: 16px; padding: 32px; margin-top: 24px; box-shadow: 0 1px 3px rgba(0,0,0,0.04); }
.quiz-qtext { font-size: 19px; font-weight: 600; color: #0f172a; line-height: 1.4; margin-bottom: 24px; }
.quiz-opts { display: flex; flex-direction: column; gap: 10px; }
.q-opt { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border: 2px solid #e2e8f0; border-radius: 10px; background: white; cursor: pointer; text-align: left; font-size: 14px; color: #1e293b; transition: all .15s; width: 100%; }
.q-opt:not(:disabled):hover { border-color: #cbd5e1; }
.q-opt:disabled { cursor: default; }
.radio { width: 20px; height: 20px; border-radius: 50%; border: 2px solid #cbd5e1; position: relative; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
.radio-fill { width: 10px; height: 10px; border-radius: 50%; background: var(--brand); }
.q-opt-text { flex: 1; }
.q-icon { font-weight: 700; flex-shrink: 0; }
.q-icon.ok { color: #10b981; }
.q-icon.bad { color: #ef4444; }

.feedback { margin-top: 24px; padding: 20px; border-radius: 12px; border-left: 4px solid; }
.feedback.fb-ok { background: #ecfdf5; border-color: #10b981; }
.feedback.fb-bad { background: #fef2f2; border-color: #ef4444; }
.feedback-title { font-size: 14px; font-weight: 700; margin-bottom: 6px; }
.fb-ok .feedback-title { color: #047857; }
.fb-bad .feedback-title { color: #b91c1c; }
.feedback p { font-size: 14px; color: #475569; line-height: 1.6; }

.quiz-actions { display: flex; align-items: center; justify-content: space-between; margin-top: 24px; }

/* Quiz Results */
.quiz-results { max-width: 560px; margin: 0 auto; padding: 56px 24px; }
.quiz-results-card { background: white; border: 1px solid #e2e8f0; border-radius: 16px; padding: 48px; text-align: center; box-shadow: 0 1px 3px rgba(0,0,0,0.04); }
.score-circle { position: relative; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 24px; }
.score-svg { width: 128px; height: 128px; }
.score-text { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 36px; font-weight: 700; color: #0f172a; }
.score-badge { display: inline-flex; align-items: center; gap: 6px; padding: 5px 14px; border-radius: 999px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 16px; }
.score-badge.pass { background: #ecfdf5; color: #047857; }
.score-badge.fail { background: #fef2f2; color: #b91c1c; }
.quiz-results-card h2 { font-size: 28px; font-weight: 700; color: #0f172a; margin-bottom: 8px; }
.score-sub { color: #475569; font-size: 15px; margin-bottom: 4px; }
.score-meta { font-size: 12px; color: #94a3b8; margin-bottom: 28px; }

/* TOC Sidebar */
.toc-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.3); z-index: 90; opacity: 0; pointer-events: none; transition: opacity .3s ease; }
.toc-overlay.open { opacity: 1; pointer-events: auto; }
.toc-sidebar { position: fixed; left: 0; top: 0; bottom: 0; width: 320px; max-width: 85vw; background: white; z-index: 100; transform: translateX(-100%); transition: transform .3s ease; box-shadow: 4px 0 24px rgba(0,0,0,0.1); display: flex; flex-direction: column; }
.toc-sidebar.open { transform: translateX(0); }
.toc-header { padding: 20px 24px; border-bottom: 1px solid #e2e8f0; flex-shrink: 0; }
.toc-header-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.toc-title { font-size: 16px; font-weight: 600; color: #0f172a; }
.toc-close { width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; border: none; background: transparent; border-radius: 6px; cursor: pointer; font-size: 16px; color: #64748b; }
.toc-close:hover { background: #f1f5f9; }
.toc-progress-labels { display: flex; align-items: center; justify-content: space-between; font-size: 12px; color: #64748b; font-weight: 500; margin-bottom: 6px; }
.toc-progress-track { height: 6px; background: #f1f5f9; border-radius: 999px; overflow: hidden; }
.toc-progress-bar { height: 100%; border-radius: 999px; transition: width .5s ease; }
.toc-list { flex: 1; overflow-y: auto; padding: 8px 0; }
.toc-item { width: 100%; display: flex; align-items: flex-start; gap: 12px; padding: 12px 24px; border: none; background: transparent; cursor: pointer; text-align: left; transition: background .15s ease; }
.toc-item:hover { background: #f8fafc; }
.toc-item.active { background: #f8fafc; }
.toc-status { flex-shrink: 0; margin-top: 2px; font-size: 14px; font-weight: 700; width: 16px; text-align: center; }
.toc-info { min-width: 0; flex: 1; }
.toc-type { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #94a3b8; margin-bottom: 2px; }
.toc-name { font-size: 13px; font-weight: 500; line-height: 1.4; color: #1e293b; }
.toc-name.current { font-weight: 600; }

/* Content background banner */
.content-banner { position: relative; }
.cbg-overlay { position: absolute; inset: 0; }
.content-banner-inner { position: relative; max-width: 768px; margin: 0 auto; padding: 64px 24px; }
.cbg-line { width: 40px; height: 3px; border-radius: 999px; margin-bottom: 16px; background: rgba(255,255,255,0.8); }
.cbg-tag { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.2em; margin-bottom: 12px; }
.cbg-tag.light { color: rgba(255,255,255,0.9); }
.cbg-title { font-size: 36px; font-weight: 700; letter-spacing: -0.02em; line-height: 1.1; color: #0f172a; }
.cbg-title.light { color: white; text-shadow: 0 2px 12px rgba(0,0,0,0.2); }

/* Video */
.video-block { margin: 8px 0; }
.video-embed { position: relative; width: 100%; padding-bottom: 56.25%; height: 0; overflow: hidden; border-radius: 16px; box-shadow: 0 4px 12px rgba(0,0,0,.1); }
.video-embed iframe { position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: none; }
.video-block video { width: 100%; border-radius: 16px; box-shadow: 0 4px 12px rgba(0,0,0,.1); background: #000; }
.video-caption { text-align: center; font-size: 12px; color: #94a3b8; margin-top: 8px; }
.video-placeholder { padding: 48px 24px; background: #f8fafc; border: 2px dashed #cbd5e1; border-radius: 16px; text-align: center; color: #94a3b8; font-size: 14px; }

@media (max-width: 820px) {
  .split-hero { grid-template-columns: 1fr; }
  .split-left { padding: 40px 28px; }
  .split-title { font-size: 38px; }
  .split-right { min-height: 320px; }
  .split-curve { display: none; }
}
@media (max-width: 640px) {
  .cards { grid-template-columns: 1fr; }
  .screen-title, .quiz-title { font-size: 24px; }
  .footer-progress { display: none; }
}`;

export { PLAYER_STYLES };

// SCORM schema XSD files - minimal stubs (real LMS validators don't always require these, but include for compliance)
const ADLCP_SCHEMA = `<?xml version="1.0"?><xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema" targetNamespace="http://www.adlnet.org/xsd/adlcp_rootv1p2" elementFormDefault="qualified"><xs:element name="masteryscore" type="xs:string"/><xs:attribute name="scormtype" type="xs:string"/></xs:schema>`;
const IMS_XML_SCHEMA = `<?xml version="1.0"?><xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema"/>`;
const IMSCP_SCHEMA = `<?xml version="1.0"?><xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema" targetNamespace="http://www.imsproject.org/xsd/imscp_rootv1p1p2" elementFormDefault="qualified"/>`;
const IMSMD_SCHEMA = `<?xml version="1.0"?><xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema" targetNamespace="http://www.imsglobal.org/xsd/imsmd_rootv1p2p1" elementFormDefault="qualified"/>`;
