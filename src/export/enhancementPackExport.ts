import JSZip from 'jszip';
import type {
  CompetencyEnhancement,
  CompetencyEnhancementPack,
  CompetencyGap,
  LearningEffectivenessFollowUpPlan,
} from '@/models/types';

const COLORS = {
  navy: '111827',
  teal: '0F766E',
  muted: '64748B',
  paleTeal: 'ECFDF5',
  paleGray: 'F8FAFC',
  white: 'FFFFFF',
};

export async function generateCompetencyEnhancementPackDocx(pack: CompetencyEnhancementPack): Promise<Blob> {
  const zip = new JSZip();

  zip.file('[Content_Types].xml', contentTypesXml());
  zip.folder('_rels')?.file('.rels', packageRelsXml());
  zip.folder('docProps')?.file('core.xml', corePropsXml(pack.title));
  zip.folder('docProps')?.file('app.xml', appPropsXml());

  const word = zip.folder('word');
  word?.file('document.xml', documentXml(pack));
  word?.file('styles.xml', stylesXml());
  word?.folder('_rels')?.file('document.xml.rels', documentRelsXml());

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

export function buildCompetencyEnhancementPackHtml(pack: CompetencyEnhancementPack): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(pack.title)}</title>
  <style>
    body { margin: 0; font-family: Inter, Arial, sans-serif; color: #0f172a; background: #f8fafc; }
    main { max-width: 980px; margin: 0 auto; padding: 40px 24px; }
    header { background: #111827; color: white; border-radius: 16px; padding: 32px; margin-bottom: 24px; }
    h1 { margin: 0 0 10px; font-size: 30px; }
    h2 { margin: 28px 0 12px; font-size: 19px; color: #0f766e; }
    h3 { margin: 0 0 8px; font-size: 16px; }
    p, li, td, th { font-size: 13px; line-height: 1.55; }
    .panel, .enhancement { background: white; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; margin-bottom: 14px; }
    table { width: 100%; border-collapse: collapse; background: white; border: 1px solid #e2e8f0; }
    th { background: #0f766e; color: white; text-align: left; }
    th, td { padding: 9px; border: 1px solid #e2e8f0; vertical-align: top; }
    .meta { color: #cbd5e1; font-size: 12px; }
    .tag { display: inline-block; padding: 3px 7px; border-radius: 999px; background: #ecfdf5; color: #0f766e; font-size: 11px; font-weight: 700; }
    .revision { background: #fef3c7; color: #92400e; }
    pre { white-space: pre-wrap; font-family: inherit; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; }
    @media print { body { background: white; } main { padding: 0; } header, .panel, .enhancement { break-inside: avoid; } }
  </style>
</head>
<body>
  <main>
    <header>
      <h1>${escapeHtml(pack.title)} Summary Report</h1>
      <p>Client-facing summary of competency gaps, recommended learning enhancements, and follow-up measurement actions.</p>
      <div class="meta">Generated ${escapeHtml(new Date(pack.createdAt).toLocaleString())}</div>
    </header>

    <section class="panel">
      <h2>1. Executive Summary</h2>
      ${executiveSummaryHtml(pack)}
    </section>

    <section class="panel">
      <h2>2. Competency Gaps &amp; Evidence</h2>
      ${competencyTableHtml(pack.competencyGapsIdentified)}
    </section>

    <section class="panel">
      <h2>3. Recommended Learning Enhancements</h2>
      ${enhancementSummaryTableHtml(pack.recommendedLearningEnhancements)}
    </section>

    <section class="panel">
      <h2>4. Learning Effectiveness Measurement Plan</h2>
      ${effectivenessPlanHtml(pack.learningEffectivenessPlan)}
    </section>

    <section class="panel">
      <h2>5. Source &amp; Review Notes</h2>
      ${sourceReviewNotesHtml(pack)}
    </section>

    <section>
      <h2>Appendix: Copy-Ready Enhancement Content</h2>
      ${pack.recommendedLearningEnhancements.map(enhancementHtml).join('')}
    </section>
  </main>
</body>
</html>`;
}

export function buildCompetencyEnhancementPackJson(pack: CompetencyEnhancementPack): string {
  return JSON.stringify(pack, null, 2);
}

function executiveSummaryHtml(pack: CompetencyEnhancementPack): string {
  return `<ul>${executiveSummaryBullets(pack).map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
}

function executiveSummaryBullets(pack: CompetencyEnhancementPack): string[] {
  const gaps = pack.competencyGapsIdentified
    .map((gap) => gap.competency)
    .filter(Boolean)
    .slice(0, 4);
  const enhancementTypes = unique(pack.recommendedLearningEnhancements.map((item) => item.contentType));
  return [
    `Inputs analyzed: ${pack.inputsAnalyzed.length ? pack.inputsAnalyzed.join('; ') : 'Source document only.'}`,
    `Main competency gaps: ${gaps.length ? gaps.join(', ') : 'No specific competency gaps identified.'}`,
    `Enhancements generated: ${pack.recommendedLearningEnhancements.length} recommended item${pack.recommendedLearningEnhancements.length === 1 ? '' : 's'}${enhancementTypes.length ? `, including ${enhancementTypes.join(', ')}` : ''}.`,
    'Intended use: draft training enhancements for SME/training review. This step does not modify or rebuild the course.',
  ];
}

function enhancementHtml(enhancement: CompetencyEnhancement): string {
  const choices = enhancement.answerChoices?.length
    ? `<p><strong>Answer choices:</strong></p><ul>${enhancement.answerChoices.map((choice) => `<li>${escapeHtml(choice)}</li>`).join('')}</ul>`
    : '';
  return `<article class="enhancement">
    <h3>${escapeHtml(enhancement.enhancementTitle || enhancement.recommendedLearningEnhancement)}</h3>
    <p><span class="tag">${escapeHtml(enhancement.contentType)}</span> <span class="tag">${escapeHtml(enhancement.safetyClassification)}</span> <span class="tag ${enhancement.qualityStatus === 'Needs revision' ? 'revision' : ''}">${escapeHtml(enhancement.qualityStatus || 'Ready for review')}</span></p>
    <p><strong>Finding / observed issue:</strong> ${escapeHtml(enhancement.findingObservedIssue)}</p>
    <p><strong>Performance evidence:</strong> ${escapeHtml(enhancement.performanceEvidence)}</p>
    <p><strong>Competency addressed:</strong> ${escapeHtml(enhancement.competencyAddressed)}</p>
    <p><strong>Source SOP requirement:</strong> ${escapeHtml(enhancement.sourceSopRequirement)}</p>
    <p><strong>Recommended placement:</strong> ${escapeHtml(enhancement.recommendedPlacement)}</p>
    <p><strong>Source reference:</strong> ${escapeHtml(enhancement.sourceSopReference)}</p>
    <p><strong>Exact learner-facing content:</strong></p>
    <pre>${escapeHtml(enhancement.learnerFacingContent)}</pre>
    ${choices}
    ${enhancement.correctAnswer ? `<p><strong>Correct answer:</strong> ${escapeHtml(enhancement.correctAnswer)}</p>` : ''}
    ${enhancement.feedbackText ? `<p><strong>Feedback text:</strong> ${escapeHtml(enhancement.feedbackText)}</p>` : ''}
    <p><strong>SME review note:</strong> ${escapeHtml(enhancement.smeReviewNote)}</p>
    ${enhancement.qualityIssues?.length ? `<p><strong>Quality check flags:</strong></p><ul>${enhancement.qualityIssues.map((issue) => `<li>${escapeHtml(issue)}</li>`).join('')}</ul>` : ''}
  </article>`;
}

function competencyTableHtml(gaps: CompetencyGap[]): string {
  const rows = gaps.map((gap) => `<tr>
    <td>${escapeHtml(gap.competency)}</td>
    <td>${escapeHtml(gap.severity)}</td>
    <td>${escapeHtml(gap.evidence.join('; '))}</td>
  </tr>`).join('');
  return `<table><thead><tr><th>Competency</th><th>Risk</th><th>Evidence</th></tr></thead><tbody>${rows || '<tr><td colspan="3">No specific competency gaps identified.</td></tr>'}</tbody></table>`;
}

function enhancementSummaryTableHtml(enhancements: CompetencyEnhancement[]): string {
  const rows = enhancements.map((item) => `<tr>
    <td>${escapeHtml(item.findingObservedIssue)}</td>
    <td>${escapeHtml(item.enhancementTitle || item.recommendedLearningEnhancement)}</td>
    <td>${escapeHtml(item.competencyAddressed)}</td>
    <td>${escapeHtml(item.recommendedPlacement)}</td>
    <td>${escapeHtml(item.safetyClassification)}</td>
  </tr>`).join('');
  return `<table><thead><tr><th>Finding</th><th>Enhancement</th><th>Competency</th><th>Placement</th><th>Safety</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function effectivenessPlanHtml(plan: LearningEffectivenessFollowUpPlan): string {
  const levels = plan.measuresByLevel.map((level) => `<tr>
    <td>${escapeHtml(level.level)}</td>
    <td>${escapeHtml(level.purpose)}</td>
    <td>${escapeHtml(level.measures.join('; '))}</td>
  </tr>`).join('');

  const actionRows = plan.measurementActionPlan.map((row) => `<tr>
    <td>${escapeHtml(row.level)}</td>
    <td>${escapeHtml(row.measurementFocus)}</td>
    <td>${escapeHtml(row.whatToMeasure)}</td>
    <td>${escapeHtml(row.howToMeasure)}</td>
    <td>${escapeHtml(row.dataSource)}</td>
    <td>${escapeHtml(row.reviewTiming)}</td>
    <td>${escapeHtml(row.successSignal)}</td>
    <td>${escapeHtml(row.actionIfWeak)}</td>
  </tr>`).join('');

  const reviews = plan.followUpReviewPlan.map((item) => `<tr>
    <td>${escapeHtml(item.timing)}</td>
    <td>${escapeHtml(item.reviewFocus.join('; '))}</td>
    <td>${escapeHtml(item.objective)}</td>
  </tr>`).join('');

  const measurementRows = plan.measurementTableByRecommendation.map((row) => `<tr>
    <td>${escapeHtml(row.enhancementTitle)}</td>
    <td>${escapeHtml(row.competencyAddressed)}</td>
    <td>${escapeHtml(row.whatToMeasure)}</td>
    <td>${escapeHtml(row.howToMeasure)}</td>
    <td>${escapeHtml(row.dataSource)}</td>
    <td>${escapeHtml(row.reviewTiming)}</td>
    <td>${escapeHtml(row.successSignal)}</td>
    <td>${escapeHtml(row.followUpActionIfWeak)}</td>
  </tr>`).join('');

  return `
    <h3>Measurement Summary</h3>
    <p>${escapeHtml(plan.measurementSummary)}</p>
    <h3>Effectiveness Measures by Level</h3>
    <table><thead><tr><th>Level</th><th>Purpose</th><th>Measures</th></tr></thead><tbody>${levels}</tbody></table>
    <h3>Measurement Action Plan</h3>
    <table><thead><tr><th>Level</th><th>Measurement focus</th><th>What to measure</th><th>How to measure</th><th>Data source</th><th>Review timing</th><th>Success signal</th><th>Action if weak</th></tr></thead><tbody>${actionRows}</tbody></table>
    <h3>Follow-Up Review Plan</h3>
    <table><thead><tr><th>Timing</th><th>Review focus</th><th>Objective</th></tr></thead><tbody>${reviews}</tbody></table>
    <h3>Measurement Table by Recommendation</h3>
    <table><thead><tr><th>Enhancement title</th><th>Competency</th><th>What to measure</th><th>How to measure</th><th>Data source</th><th>Review timing</th><th>Success signal</th><th>Action if weak</th></tr></thead><tbody>${measurementRows}</tbody></table>
    <p>${escapeHtml(plan.baselineNote)}</p>
  `;
}

function sourceReviewNotesHtml(pack: CompetencyEnhancementPack): string {
  const notes = [
    'This is a training effectiveness support plan, not a formal quality-system CAPA, audit record, or signoff.',
    'Do not claim training effectiveness improved unless post-training data is available.',
    'Do not use numeric targets unless provided by the client. Use "target to be defined by training/QA owner" where needed.',
    ...pack.sourceReferencesAndSafetyNotes,
  ];
  return `<ul>${unique(notes).map((note) => `<li>${escapeHtml(note)}</li>`).join('')}</ul>`;
}

function documentXml(pack: CompetencyEnhancementPack): string {
  const body = [
    paragraph(`${pack.title} Summary Report`, 'Title'),
    paragraph('Client-facing summary of competency gaps, recommended learning enhancements, and follow-up measurement actions.', 'Subtitle'),
    paragraph(`Generated ${new Date(pack.createdAt).toLocaleString()}`, 'Small'),
    heading('1. Executive Summary'),
    ...bullets(executiveSummaryBullets(pack)),
    heading('2. Competency Gaps & Evidence'),
    table([
      ['Competency', 'Risk', 'Evidence'],
      ...(pack.competencyGapsIdentified.length
        ? pack.competencyGapsIdentified.map((gap) => [
          gap.competency,
          gap.severity,
          gap.evidence.join('; '),
        ])
        : [['No specific competency gaps identified.', '', '']]),
    ]),
    heading('3. Recommended Learning Enhancements'),
    table([
      ['Finding', 'Enhancement', 'Competency', 'Placement', 'Safety'],
      ...pack.recommendedLearningEnhancements.map((item) => [
        item.findingObservedIssue,
        item.enhancementTitle || item.recommendedLearningEnhancement,
        item.competencyAddressed,
        item.recommendedPlacement,
        item.safetyClassification,
      ]),
    ]),
    heading('4. Learning Effectiveness Measurement Plan'),
    ...effectivenessPlanDocxBlocks(pack.learningEffectivenessPlan),
    heading('5. Source & Review Notes'),
    ...bullets(unique([
      'This is a training effectiveness support plan, not a formal quality-system CAPA, audit record, or signoff.',
      'Do not claim training effectiveness improved unless post-training data is available.',
      'Do not use numeric targets unless provided by the client. Use "target to be defined by training/QA owner" where needed.',
      ...(pack.sourceReferencesAndSafetyNotes.length ? pack.sourceReferencesAndSafetyNotes : ['Review source references before insertion into a course.']),
    ])),
    heading('Appendix: Copy-Ready Enhancement Content'),
    ...pack.recommendedLearningEnhancements.flatMap(enhancementDocxBlocks),
  ].join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${body}
    <w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="900" w:right="900" w:bottom="900" w:left="900"/></w:sectPr>
  </w:body>
</w:document>`;
}

function enhancementDocxBlocks(item: CompetencyEnhancement): string[] {
  return [
    heading(item.enhancementTitle || item.recommendedLearningEnhancement, 3),
    paragraph(`Content type: ${item.contentType} | Safety classification: ${item.safetyClassification} | Quality status: ${item.qualityStatus || 'Ready for review'}`, 'Small'),
    paragraph(`Finding / observed issue: ${item.findingObservedIssue}`),
    paragraph(`Performance evidence: ${item.performanceEvidence}`),
    paragraph(`Competency addressed: ${item.competencyAddressed}`),
    paragraph(`Source SOP requirement: ${item.sourceSopRequirement}`),
    paragraph(`Recommended placement: ${item.recommendedPlacement}`),
    paragraph(`Source reference: ${item.sourceSopReference}`),
    paragraph('Exact learner-facing content:', 'Bold'),
    paragraph(item.learnerFacingContent),
    ...(item.answerChoices?.length ? [paragraph('Answer choices:', 'Bold'), ...bullets(item.answerChoices)] : []),
    ...(item.correctAnswer ? [paragraph(`Correct answer: ${item.correctAnswer}`)] : []),
    ...(item.feedbackText ? [paragraph(`Feedback text: ${item.feedbackText}`)] : []),
    paragraph(`SME review note: ${item.smeReviewNote}`),
    ...(item.qualityIssues?.length ? [paragraph('Quality check flags:', 'Bold'), ...bullets(item.qualityIssues)] : []),
  ];
}

function effectivenessPlanDocxBlocks(plan: LearningEffectivenessFollowUpPlan): string[] {
  return [
    heading('Measurement Summary', 3),
    paragraph(plan.measurementSummary),
    heading('Effectiveness Measures by Level', 3),
    table([
      ['Level', 'Purpose', 'Measures'],
      ...plan.measuresByLevel.map((level) => [
        level.level,
        level.purpose,
        level.measures.join('; '),
      ]),
    ]),
    heading('Measurement Action Plan', 3),
    table([
      ['Level', 'Measurement focus', 'What to measure', 'How to measure', 'Data source', 'Review timing', 'Success signal', 'Action if weak'],
      ...plan.measurementActionPlan.map((row) => [
        row.level,
        row.measurementFocus,
        row.whatToMeasure,
        row.howToMeasure,
        row.dataSource,
        row.reviewTiming,
        row.successSignal,
        row.actionIfWeak,
      ]),
    ]),
    heading('Follow-Up Review Plan', 3),
    table([
      ['Timing', 'Review focus', 'Objective'],
      ...plan.followUpReviewPlan.map((item) => [
        item.timing,
        item.reviewFocus.join('; '),
        item.objective,
      ]),
    ]),
    heading('Measurement Table by Recommendation', 3),
    table([
      ['Enhancement title', 'Competency', 'What to measure', 'How to measure', 'Data source', 'Review timing', 'Success signal', 'Action if weak'],
      ...plan.measurementTableByRecommendation.map((row) => [
        row.enhancementTitle,
        row.competencyAddressed,
        row.whatToMeasure,
        row.howToMeasure,
        row.dataSource,
        row.reviewTiming,
        row.successSignal,
        row.followUpActionIfWeak,
      ]),
    ]),
    paragraph(plan.baselineNote, 'Small'),
  ];
}

function heading(text: string, level = 2): string {
  const style = level === 3 ? 'Heading3' : 'Heading2';
  return paragraph(text, style);
}

function paragraph(text: string, style = 'Normal'): string {
  return `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr><w:r><w:t xml:space="preserve">${xml(text)}</w:t></w:r></w:p>`;
}

function bullets(items: string[]): string[] {
  return items.map((item) => `<w:p><w:pPr><w:pStyle w:val="ListParagraph"/></w:pPr><w:r><w:t xml:space="preserve">- ${xml(item)}</w:t></w:r></w:p>`);
}

function table(rows: string[][]): string {
  return `<w:tbl>
    <w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders><w:top w:val="single" w:sz="4" w:color="CBD5E1"/><w:left w:val="single" w:sz="4" w:color="CBD5E1"/><w:bottom w:val="single" w:sz="4" w:color="CBD5E1"/><w:right w:val="single" w:sz="4" w:color="CBD5E1"/><w:insideH w:val="single" w:sz="4" w:color="CBD5E1"/><w:insideV w:val="single" w:sz="4" w:color="CBD5E1"/></w:tblBorders></w:tblPr>
    ${rows.map((row, rowIndex) => `<w:tr>${row.map((cell) => `<w:tc><w:tcPr><w:shd w:fill="${rowIndex === 0 ? COLORS.teal : COLORS.white}"/></w:tcPr><w:p><w:r><w:rPr>${rowIndex === 0 ? '<w:b/><w:color w:val="FFFFFF"/>' : ''}</w:rPr><w:t xml:space="preserve">${xml(cell)}</w:t></w:r></w:p></w:tc>`).join('')}</w:tr>`).join('')}
  </w:tbl>`;
}

function contentTypesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`;
}

function packageRelsXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`;
}

function documentRelsXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>`;
}

function corePropsXml(title: string): string {
  const now = new Date().toISOString();
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>${xml(title)}</dc:title>
  <dc:creator>Course Authoring Studio</dc:creator>
  <cp:lastModifiedBy>Course Authoring Studio</cp:lastModifiedBy>
  <dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified>
</cp:coreProperties>`;
}

function appPropsXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Course Authoring Studio</Application></Properties>`;
}

function stylesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:sz w:val="22"/><w:color w:val="${COLORS.navy}"/></w:rPr><w:pPr><w:spacing w:after="160"/></w:pPr></w:style>
  <w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:rPr><w:b/><w:sz w:val="36"/><w:color w:val="${COLORS.navy}"/></w:rPr><w:pPr><w:spacing w:after="180"/></w:pPr></w:style>
  <w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:rPr><w:sz w:val="22"/><w:color w:val="${COLORS.muted}"/></w:rPr><w:pPr><w:spacing w:after="260"/></w:pPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="Heading 2"/><w:rPr><w:b/><w:sz w:val="28"/><w:color w:val="${COLORS.teal}"/></w:rPr><w:pPr><w:spacing w:before="260" w:after="120"/></w:pPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="Heading 3"/><w:rPr><w:b/><w:sz w:val="24"/><w:color w:val="${COLORS.navy}"/></w:rPr><w:pPr><w:spacing w:before="180" w:after="80"/></w:pPr></w:style>
  <w:style w:type="paragraph" w:styleId="Small"><w:name w:val="Small"/><w:rPr><w:sz w:val="18"/><w:color w:val="${COLORS.muted}"/></w:rPr><w:pPr><w:spacing w:after="120"/></w:pPr></w:style>
  <w:style w:type="paragraph" w:styleId="Bold"><w:name w:val="Bold"/><w:rPr><w:b/><w:sz w:val="22"/><w:color w:val="${COLORS.navy}"/></w:rPr><w:pPr><w:spacing w:after="80"/></w:pPr></w:style>
  <w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:rPr><w:sz w:val="22"/></w:rPr><w:pPr><w:ind w:left="360"/><w:spacing w:after="80"/></w:pPr></w:style>
</w:styles>`;
}

function xml(value: string): string {
  return (value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(value: string): string {
  return (value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function unique(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}
