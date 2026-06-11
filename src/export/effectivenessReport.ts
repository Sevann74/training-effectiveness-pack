import JSZip from 'jszip';
import type {
  Block,
  CourseProject,
  LearningOptimizationReport,
  OptimizationRecommendation,
} from '@/models/types';

type ReportMode = 'newCourse' | 'optimizedCourse';

interface ReportSection {
  title: string;
  body?: string;
  bullets?: string[];
  table?: string[][];
  subsections?: ReportSubsection[];
}

interface ReportSubsection {
  title: string;
  body?: string;
  bullets?: string[];
  table?: string[][];
}

interface ActionPlanReport {
  mode: ReportMode;
  title: string;
  subtitle: string;
  summary: string;
  sections: ReportSection[];
}

const COLORS = {
  navy: '2B2E7E',
  teal: '17A2A8',
  dark: '212529',
  muted: '6C757D',
  paleTeal: 'E8F5F5',
  paleGray: 'F8F9FA',
  paleYellow: 'FFF3CD',
  white: 'FFFFFF',
};

export async function generateCompetencyOptimizationReviewDocx(project: CourseProject): Promise<Blob> {
  const report = buildActionPlanReport(project);
  const zip = new JSZip();

  zip.file('[Content_Types].xml', contentTypesXml());
  zip.folder('_rels')?.file('.rels', packageRelsXml());
  zip.folder('docProps')?.file('core.xml', corePropsXml(project.title));
  zip.folder('docProps')?.file('app.xml', appPropsXml());

  const word = zip.folder('word');
  word?.file('document.xml', documentXml(project, report));
  word?.file('styles.xml', stylesXml());
  word?.folder('_rels')?.file('document.xml.rels', documentRelsXml());

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

function buildActionPlanReport(project: CourseProject): ActionPlanReport {
  const optimizationReport = latestOptimizationReport(project);
  return optimizationReport
    ? buildOptimizedCourseReport(project, optimizationReport)
    : buildNewCourseReport(project);
}

function buildNewCourseReport(project: CourseProject): ActionPlanReport {
  const competencies = inferCompetencies(project);
  const risks = inferLearningRisks(project);

  return {
    mode: 'newCourse',
    title: 'Competency Optimization Review',
    subtitle: 'New course launch review',
    summary: 'This review defines how the new training should be monitored after launch. It connects the final course to competencies, learning risks, source-faithful design improvements, and a practical measurement approach.',
    sections: [
      {
        title: '1. Executive Summary',
        body: 'This course was generated from source content without optimization evidence. The review establishes a baseline measurement approach so effectiveness can be evaluated after rollout.',
        bullets: [
          'No optimization inputs were analyzed for this version.',
          'Effectiveness should be measured across knowledge, application, and impact signals.',
          'Future course improvements should be based on missed questions, scenario performance, observations, and operational trends.',
        ],
      },
      {
        title: '2. Competencies & Risks',
        body: 'Generated from the final course content.',
        table: competenciesAndRisksTable(competencies, risks),
      },
      {
        title: '3. Learning Design Improvements Applied',
        body: 'Source-faithful learning design improvements identified in the final course.',
        bullets: inferLearningDesignImprovementsApplied(project),
      },
      measurementApproachSection(project, null),
      continuousImprovementSection(project, null),
    ],
  };
}

function buildOptimizedCourseReport(
  project: CourseProject,
  report: LearningOptimizationReport,
): ActionPlanReport {
  const competencies = competenciesRequiringAttention(report);

  return {
    mode: 'optimizedCourse',
    title: 'Competency Optimization Review',
    subtitle: 'Existing course with optimization data',
    summary: report.executiveSummary || 'This review summarizes the optimization inputs analyzed, competencies requiring attention, course improvements applied, and recommended monitoring after rollout.',
    sections: [
      {
        title: '1. Executive Summary',
        body: report.executiveSummary || 'Optimization evidence was used to guide learning design improvements for the final course.',
        bullets: report.inputSummary.length
          ? report.inputSummary.slice(0, 6)
          : ['Optimization inputs were analyzed during course improvement.'],
      },
      {
        title: '2. Competencies & Risks',
        table: competencies.length
          ? [['Competency', 'Risk'], ...competencies]
          : [['Competency', 'Risk'], ...inferCompetencies(project).slice(0, 4).map((item) => [item, 'Monitor'])],
      },
      {
        title: '3. Learning Design Improvement Status',
        body: 'Status is based on whether the generated course contains a matching screen, interaction, question, or content element with evidence. Claims are verified by a deterministic check and an independent AI review before being marked Applied.',
        table: courseImprovementStatusTable(report),
      },
      qualityAndReviewSection(report),
      measurementApproachSection(project, report, '5'),
      continuousImprovementSection(project, report, '6'),
    ],
  };
}

function qualityAndReviewSection(report: LearningOptimizationReport): ReportSection {
  const validation = report.validationIssues || [];
  const critique = report.critiqueNotes || [];
  return {
    title: '4. Automated Quality Checks & Independent Review',
    body: 'These results come from deterministic (code-based) quality checks and a separate AI reviewer that can only downgrade overstated claims. Use them to decide what still needs human review.',
    subsections: [
      {
        title: 'Deterministic quality checks',
        bullets: validation.length ? validation.slice(0, 15) : ['No automated quality checks were recorded for this version.'],
      },
      {
        title: 'Independent reviewer notes',
        bullets: critique.length ? critique.slice(0, 15) : ['No independent reviewer notes were recorded for this version.'],
      },
    ],
  };
}

function latestOptimizationReport(project: CourseProject): LearningOptimizationReport | null {
  const reports = project.optimizationReports || [];
  if (!reports.length) return null;
  return [...reports].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0] || null;
}

function actionableRecommendations(report: LearningOptimizationReport): OptimizationRecommendation[] {
  const actionable = report.recommendations.filter((rec) => ['approved', 'applied', 'partiallyApplied', 'needsReview'].includes(rec.status || ''));
  return actionable.length ? actionable : report.recommendations.slice(0, 6);
}

function courseImprovementStatusTable(report: LearningOptimizationReport): string[][] {
  const rows = actionableRecommendations(report)
    .slice(0, 8)
    .map((rec) => [
      recommendationStatusLabel(rec.status),
      changeTypeLabel(rec.actionType),
      rec.suggestedImprovement,
      (rec.implementationEvidence || []).join('; ') || 'Review generated course before claiming this improvement was applied.',
    ]);

  return [
    ['Status', 'Change type', 'Improvement', 'Evidence / review note'],
    ...(rows.length ? rows : [['Recommended', 'Reinforced', 'Review recommendations before claiming course changes were applied.', 'No generated-course evidence available.']]),
  ];
}

function recommendationStatusLabel(status: OptimizationRecommendation['status']): string {
  switch (status) {
    case 'applied':
      return 'Applied';
    case 'partiallyApplied':
      return 'Partially applied';
    case 'approved':
      return 'Approved';
    case 'needsReview':
      return 'Needs review';
    case 'notApplied':
      return 'Not applied';
    case 'rejected':
      return 'Rejected';
    default:
      return 'Recommended';
  }
}

function inferCompetencies(project: CourseProject): string[] {
  const text = courseText(project);
  const matches: string[] = [];
  const rules: { pattern: RegExp; label: string }[] = [
    { pattern: /\bdeviation\b.*\breport|\breport\b.*\bdeviation\b/i, label: 'Deviation Reporting' },
    { pattern: /\bescalat|\bnotify|\btimeline|\bbusiness day|\bwithout delay/i, label: 'Escalation Decisions' },
    { pattern: /\bCAPA\b|corrective and preventive|action plan/i, label: 'CAPA Ownership' },
    { pattern: /\bdocumentation\b|\brecord\b|\bGDP\b|Part 11|signature|log/i, label: 'Documentation Quality' },
    { pattern: /\binvestigation\b|root cause|subject matter expert/i, label: 'Investigation and Root Cause Analysis' },
    { pattern: /\btraining\b|communication|periodic training/i, label: 'SOP Training Compliance' },
    { pattern: /\bquality assurance\b|\bQA\b|review and approval/i, label: 'QA Review and Approval' },
  ];

  rules.forEach((rule) => {
    if (rule.pattern.test(text)) matches.push(rule.label);
  });

  const titleFallbacks = project.screens
    .filter((screen) => !['title', 'summary', 'finalQuiz', 'knowledgeCheck'].includes(screen.type))
    .map((screen) => screen.title)
    .map(cleanLabel)
    .filter((title) => title && !/^(purpose|scope|overview|summary|final quiz)$/i.test(title))
    .slice(0, 5);

  return unique([...matches, ...titleFallbacks]).slice(0, 6);
}

function inferLearningRisks(project: CourseProject): string[] {
  const text = courseText(project);
  const screenTypes = new Set(project.screens.map((screen) => screen.type));
  const paragraphCount = project.screens.flatMap((screen) => screen.blocks).filter((block) => block.type === 'paragraph').length;
  const risks: string[] = [];

  if (/\bSOP\b|\bCAPA\b|\bdeviation\b|\bGxP\b|\b21 CFR\b/i.test(text)) {
    risks.push('High procedural complexity');
  }
  if (/\bshall\b|\bmust\b|\bwithin\b|\bwhere applicable\b|\bunless\b|\brequired\b/i.test(text)) {
    risks.push('Heavy reliance on recall of requirements and qualifiers');
  }
  if (!screenTypes.has('scenario') && !screenTypes.has('branchingChoice')) {
    risks.push('Limited opportunities for decision practice');
  }
  if (paragraphCount > 10 || project.screens.length > 14) {
    risks.push('Dense content that may need reinforcement over time');
  }
  if (project.screens.some((screen) => screen.type === 'processSteps')) {
    risks.push('Process steps may be confused without application checks');
  }

  return unique(risks).slice(0, 4);
}

function inferRecommendedEnhancements(project: CourseProject): string[] {
  const text = courseText(project);
  const screenTypes = new Set(project.screens.map((screen) => screen.type));
  const enhancements: string[] = [];

  if (!screenTypes.has('scenario')) {
    enhancements.push('Add a short scenario for the highest-risk decision point.');
  }
  if (/\bescalat|\bnotify|\btimeline|\bbusiness day|\bwithout delay/i.test(text)) {
    enhancements.push('Add a simple decision tree for escalation and reporting timing.');
  }
  if (/\bdocumentation\b|\brecord\b|\bGDP\b|Part 11/i.test(text)) {
    enhancements.push('Add a documentation quality check using realistic examples.');
  }
  enhancements.push('Add reinforcement questions after dense procedure sections.');
  if (!screenTypes.has('branchingChoice')) {
    enhancements.push('Add branching practice where learners choose the next action.');
  }

  return unique(enhancements).slice(0, 4);
}

function competenciesAndRisksTable(competencies: string[], risks: string[]): string[][] {
  const rows = competencies.length
    ? competencies.map((competency, index) => [competency, risks[index % Math.max(risks.length, 1)] || 'Monitor performance after rollout.'])
    : risks.map((risk) => ['General course performance', risk]);

  return [
    ['Competency / Risk Area', 'Risk or monitoring rationale'],
    ...rows.slice(0, 7),
  ];
}

function inferLearningDesignImprovementsApplied(project: CourseProject): string[] {
  const types = new Set(project.screens.map((screen) => screen.type));
  const improvements: string[] = [];

  if (types.has('scenario')) improvements.push('Added scenario-based practice to help learners apply source requirements.');
  if (types.has('branchingChoice')) improvements.push('Added branching decision practice for next-action choices.');
  if (types.has('processSteps')) improvements.push('Added process-step structure or decision-support visuals where the source supports sequencing.');
  if (types.has('accordion') || types.has('tabs')) improvements.push('Reduced cognitive load by grouping related information and using progressive disclosure.');
  if (types.has('knowledgeCheck') || types.has('finalQuiz')) improvements.push('Added reinforcement and assessment checks to monitor knowledge retention.');

  improvements.push('Improved content structure and readability while preserving source meaning and intent.');
  return unique(improvements).slice(0, 6);
}

function measurementApproachSection(project: CourseProject, report: LearningOptimizationReport | null, number = '4'): ReportSection {
  return {
    title: `${number}. Training Effectiveness Measurement Approach`,
    body: 'Use the framework from the GxP training effectiveness model: define success, capture the right data, then analyze high-risk areas.',
    subsections: [
      {
        title: 'Define Success',
        body: 'Desired outcomes generated from the final course, competencies, and available optimization evidence.',
        table: desiredOutcomesTable(project, report),
      },
      {
        title: 'Capture the Right Data',
        table: captureDataTable(project),
      },
      {
        title: 'Analyze High-Risk Areas',
        body: report
          ? 'High-priority monitoring areas generated from uploaded optimization inputs.'
          : 'Initial monitoring areas generated from the source content and final course design.',
        table: highPriorityMonitoringTable(project, report),
      },
    ],
  };
}

function desiredOutcomesTable(project: CourseProject, report: LearningOptimizationReport | null): string[][] {
  const competencies = report?.weakCompetencies.length
    ? report.weakCompetencies.map((gap) => gap.competency)
    : inferCompetencies(project);
  const text = courseText(project);
  const primaryFocus = formatList(competencies.slice(0, 2));
  const deviationCourse = /\bdeviation\b|\bCAPA\b/i.test(text);

  return [
    ['Level', 'Desired outcomes'],
    [
      'Knowledge',
      [
        primaryFocus ? `Understand requirements related to ${primaryFocus}.` : 'Understand the key source requirements.',
        'Understand timelines, responsibilities, conditions, and qualifiers presented in the source content.',
      ].join(' '),
    ],
    [
      'Application',
      deviationCourse
        ? 'Correctly identify and report deviations, execute containment actions, and apply CAPA-related responsibilities according to the procedure.'
        : 'Correctly apply the procedure in role-based situations and select the appropriate next action.',
    ],
    [
      'Impact',
      deviationCourse
        ? 'Reduce repeat reporting errors, improve deviation quality, and reduce audit observations related to the process.'
        : 'Reduce recurring process errors, improve execution quality, and reduce audit observations related to the process.',
    ],
  ];
}

function captureDataTable(project: CourseProject): string[][] {
  const text = courseText(project);
  const impactExamples = /\bdeviation\b|\bCAPA\b/i.test(text)
    ? 'Deviation trends, CAPA recurrence, audit findings, escalation errors'
    : 'Operational errors, quality trends, audit findings, recurring issues';

  return [
    ['Signal type', 'Data to capture'],
    ['Knowledge Signals', 'Quiz performance by competency, most frequently missed questions, scenario completion rate, confidence ratings'],
    ['Application Signals', 'Manager observations, QA spot checks, documentation reviews, process adherence checks'],
    ['Impact Signals', impactExamples],
  ];
}

function highPriorityMonitoringTable(project: CourseProject, report: LearningOptimizationReport | null): string[][] {
  if (report) {
    const fromGaps = report.weakCompetencies
      .slice(0, 5)
      .map((gap) => [
        gap.competency,
        evidenceForCompetency(gap.competency, report) || `${capitalize(gap.severity)} risk competency; monitor related knowledge, application, and impact signals.`,
      ]);

    if (fromGaps.length) return [['High Priority Monitoring Area', 'Evidence to review'], ...fromGaps];

    const fromFindings = report.findings
      .slice(0, 5)
      .map((finding) => [finding.title, finding.evidence || finding.observation]);
    if (fromFindings.length) return [['High Priority Monitoring Area', 'Evidence to review'], ...fromFindings];
  }

  const rows = inferCompetencies(project)
    .slice(0, 4)
    .map((competency) => [competency, defaultEvidenceSignalsForCompetency(competency)]);

  return [
    ['High Priority Monitoring Area', 'Evidence to review'],
    ...(rows.length ? rows : [['Course application', 'Review missed questions, scenario responses, observations, and recurring operational errors.']]),
  ];
}

function continuousImprovementSection(project: CourseProject, report: LearningOptimizationReport | null, number = '5'): ReportSection {
  return {
    title: `${number}. Continuous Improvement Recommendations`,
    body: 'Use review cycles to move from data to targeted improvement. Avoid treating this as owner assignment, RACI, CAPA tracking, or formal quality-system signoff.',
    subsections: [
      {
        title: 'Recommended Follow-Up Reviews',
        table: [
          ['Timing', 'Review', 'Objective'],
          ['30 Days', 'Missed questions, scenario performance, learner feedback', 'Identify knowledge gaps.'],
          ['60 Days', 'Manager observations, QA spot checks, documentation quality', 'Validate application on the job.'],
          ['90 Days', 'Audit findings, CAPA trends, deviation trends', 'Determine operational impact.'],
        ],
      },
      {
        title: 'Suggested Improvement Actions',
        table: suggestedImprovementActionsTable(project, report),
      },
    ],
  };
}

function suggestedImprovementActionsTable(project: CourseProject, report: LearningOptimizationReport | null): string[][] {
  if (report) {
    const approved = actionableRecommendations(report);
    const rows = report.findings.slice(0, 5).map((finding) => {
      const related = approved.find((rec) => overlaps(rec.competencyFocus, finding.relatedCompetencies)
        || rec.observedIssue.toLowerCase().includes(finding.title.toLowerCase())
        || finding.title.toLowerCase().includes(rec.observedIssue.toLowerCase()));
      return [
        finding.title || finding.observation,
        related?.suggestedImprovement || defaultRecommendationForFinding(finding),
      ];
    });
    if (rows.length) return [['Finding', 'Recommendation'], ...rows];
  }

  const risks = inferLearningRisks(project);
  const enhancements = inferRecommendedEnhancements(project);
  const rows = risks.slice(0, 4).map((risk, index) => [risk, enhancements[index % enhancements.length] || 'Add targeted reinforcement and review after rollout.']);
  return [['Finding', 'Recommendation'], ...rows];
}

function competenciesRequiringAttention(report: LearningOptimizationReport): string[][] {
  if (report.weakCompetencies.length) {
    return report.weakCompetencies
      .slice(0, 7)
      .map((gap) => [gap.competency, capitalize(gap.severity)]);
  }

  const names = unique(report.recommendations.flatMap((rec) => rec.competencyFocus));
  return names.slice(0, 5).map((name) => [name, 'Monitor']);
}

function evidenceForCompetency(competency: string, report: LearningOptimizationReport): string {
  const key = competency.toLowerCase();
  const evidence = [
    ...report.weakCompetencies
      .filter((gap) => gap.competency.toLowerCase() === key)
      .flatMap((gap) => gap.evidence),
    ...report.findings
      .filter((finding) => finding.relatedCompetencies.some((item) => item.toLowerCase().includes(key) || key.includes(item.toLowerCase())))
      .map((finding) => finding.evidence || finding.observation),
    ...report.recommendations
      .filter((rec) => rec.competencyFocus.some((item) => item.toLowerCase().includes(key) || key.includes(item.toLowerCase())))
      .map((rec) => rec.evidence),
  ];

  return unique(evidence).slice(0, 3).join('; ');
}

function defaultEvidenceSignalsForCompetency(competency: string): string {
  const text = competency.toLowerCase();
  if (text.includes('deviation') || text.includes('report')) {
    return 'Review missed questions, scenario responses, deviation trends, escalation errors, and related audit observations.';
  }
  if (text.includes('documentation') || text.includes('record')) {
    return 'Review documentation quality, QA spot checks, manager observations, and recurring record errors.';
  }
  if (text.includes('capa')) {
    return 'Review CAPA recurrence, action-plan quality, completion patterns, and related audit findings.';
  }
  if (text.includes('investigation') || text.includes('root cause')) {
    return 'Review scenario performance, investigation quality, root-cause trends, and QA review comments.';
  }
  return 'Review missed questions, scenario performance, observations, and recurring process issues.';
}

function defaultRecommendationForFinding(finding: LearningOptimizationReport['findings'][number]): string {
  const text = `${finding.title} ${finding.observation}`.toLowerCase();
  if (text.includes('scenario') || text.includes('decision') || text.includes('escalat')) {
    return 'Add scenario-based practice, a decision-support visual, and additional reinforcement checks.';
  }
  if (text.includes('documentation') || text.includes('record')) {
    return 'Add worked examples, a documentation practice activity, and targeted refresher training.';
  }
  if (text.includes('capa')) {
    return 'Add CAPA-focused practice questions, decision support, and reinforcement around action-plan execution.';
  }
  return 'Add targeted practice, reinforce the weak content area, and reassess after the next review cycle.';
}

function overlaps(a: string[], b: string[]): boolean {
  return a.some((left) => b.some((right) => {
    const l = left.toLowerCase();
    const r = right.toLowerCase();
    return l.includes(r) || r.includes(l);
  }));
}

function changeTypeLabel(actionType: OptimizationRecommendation['actionType']): string {
  const labels: Record<OptimizationRecommendation['actionType'], string> = {
    add: 'Added',
    revise: 'Enhanced',
    remove: 'Removed',
    reinforce: 'Reinforced',
    assess: 'Assessed',
  };
  return labels[actionType] || 'Updated';
}

function courseText(project: CourseProject): string {
  return project.screens
    .map((screen) => [
      screen.title,
      screen.sourceReference,
      screen.blocks.map(blockToText).join('\n'),
      (screen.quizQuestions || []).map((question) => question.text).join('\n'),
    ].filter(Boolean).join('\n'))
    .join('\n\n');
}

function blockToText(block: Block): string {
  const data = block.data as Record<string, unknown>;
  switch (block.type) {
    case 'heading':
    case 'paragraph':
    case 'callout':
    case 'warning':
    case 'note':
      return [data.title, data.text].map(textFromUnknown).filter(Boolean).join(': ');
    case 'bulletList':
    case 'numberedList':
      return asArray(data.items).map(textFromUnknown).join('\n');
    case 'accordion':
    case 'tabs':
    case 'cards':
    case 'steps':
      return JSON.stringify(data);
    case 'table':
      return [asArray(data.headers).join(' '), ...asArray(data.rows).map((row) => asArray(row).join(' '))].join('\n');
    default:
      return '';
  }
}

function documentXml(project: CourseProject, report: ActionPlanReport): string {
  const body = [
    accentBar(),
    paragraph(report.title, { style: 'Title' }),
    paragraph(report.subtitle, { style: 'Subtitle' }),
    metaTable([
      ['Course', project.title],
      ['Report type', report.mode === 'optimizedCourse' ? 'Existing course + optimization data' : 'New course'],
      ['Generated', new Date().toLocaleDateString()],
      ['Screens reviewed', String(project.screens.length)],
    ]),
    callout(report.summary),
    ...report.sections.flatMap(sectionXml),
    paragraph('Note', { style: 'Heading2' }),
    paragraph('This review supports training effectiveness monitoring and course improvement. It does not modify the source procedure or replace formal quality system records.', { color: COLORS.muted, italic: true }),
    sectionProperties(),
  ].join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>${body}</w:body>
</w:document>`;
}

function sectionXml(section: ReportSection): string[] {
  const parts = [paragraph(section.title, { style: 'Heading1' })];
  if (section.body) parts.push(paragraph(section.body, { color: COLORS.muted }));
  if (section.bullets?.length) parts.push(...section.bullets.map((item) => bullet(item)));
  if (section.table?.length) parts.push(table(section.table));
  if (section.subsections?.length) parts.push(...section.subsections.flatMap(subsectionXml));
  parts.push(paragraph('', { spacingAfter: 120 }));
  return parts;
}

function subsectionXml(section: ReportSubsection): string[] {
  const parts = [paragraph(section.title, { style: 'Heading2' })];
  if (section.body) parts.push(paragraph(section.body, { color: COLORS.muted }));
  if (section.bullets?.length) parts.push(...section.bullets.map((item) => bullet(item)));
  if (section.table?.length) parts.push(table(section.table));
  return parts;
}

function paragraph(
  text: string,
  opts: { style?: string; color?: string; bold?: boolean; italic?: boolean; spacingAfter?: number } = {},
): string {
  const pStyle = opts.style ? `<w:pStyle w:val="${opts.style}"/>` : '';
  const spacing = `<w:spacing w:after="${opts.spacingAfter ?? 160}"/>`;
  const pPr = `<w:pPr>${pStyle}${spacing}</w:pPr>`;
  const rPr = runProperties(opts);
  return `<w:p>${pPr}<w:r>${rPr}<w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r></w:p>`;
}

function bullet(text: string): string {
  return `<w:p>
    <w:pPr><w:ind w:left="420" w:hanging="220"/><w:spacing w:after="120"/></w:pPr>
    <w:r><w:rPr><w:color w:val="${COLORS.teal}"/><w:b/></w:rPr><w:t>- </w:t></w:r>
    <w:r><w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r>
  </w:p>`;
}

function callout(text: string): string {
  return `<w:tbl>
    <w:tblPr>${tableBorders('D9EDEE')}<w:tblW w:w="5000" w:type="pct"/><w:tblCellMar><w:left w:w="180" w:type="dxa"/><w:right w:w="180" w:type="dxa"/><w:top w:w="160" w:type="dxa"/><w:bottom w:w="160" w:type="dxa"/></w:tblCellMar></w:tblPr>
    <w:tr><w:tc><w:tcPr><w:shd w:fill="${COLORS.paleTeal}"/></w:tcPr>${paragraph(text, { color: COLORS.dark, spacingAfter: 0 })}</w:tc></w:tr>
  </w:tbl>${paragraph('', { spacingAfter: 120 })}`;
}

function metaTable(rows: string[][]): string {
  return `<w:tbl>
    <w:tblPr><w:tblW w:w="5000" w:type="pct"/>${tableBorders('E5E7EB')}</w:tblPr>
    ${rows.map((row) => `<w:tr>${cell(row[0], { fill: COLORS.paleGray, bold: true, width: 1800 })}${cell(row[1], { width: 6200 })}</w:tr>`).join('')}
  </w:tbl>${paragraph('', { spacingAfter: 160 })}`;
}

function table(rows: string[][]): string {
  const [header, ...body] = rows;
  return `<w:tbl>
    <w:tblPr><w:tblW w:w="5000" w:type="pct"/>${tableBorders('DDE3EA')}</w:tblPr>
    <w:tr>${header.map((value) => cell(value, { fill: COLORS.navy, color: COLORS.white, bold: true })).join('')}</w:tr>
    ${body.map((row, index) => `<w:tr>${row.map((value) => cell(value, { fill: index % 2 ? COLORS.white : COLORS.paleGray })).join('')}</w:tr>`).join('')}
  </w:tbl>${paragraph('', { spacingAfter: 160 })}`;
}

function cell(
  text: string,
  opts: { fill?: string; color?: string; bold?: boolean; width?: number } = {},
): string {
  const width = opts.width ? `<w:tcW w:w="${opts.width}" w:type="dxa"/>` : '';
  const shading = opts.fill ? `<w:shd w:fill="${opts.fill}"/>` : '';
  return `<w:tc><w:tcPr>${width}${shading}<w:tcMar><w:left w:w="120" w:type="dxa"/><w:right w:w="120" w:type="dxa"/><w:top w:w="100" w:type="dxa"/><w:bottom w:w="100" w:type="dxa"/></w:tcMar></w:tcPr>${paragraph(text, { color: opts.color, bold: opts.bold, spacingAfter: 0 })}</w:tc>`;
}

function accentBar(): string {
  return `<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="18" w:space="1" w:color="${COLORS.teal}"/></w:pBdr><w:spacing w:after="220"/></w:pPr></w:p>`;
}

function tableBorders(color: string): string {
  return `<w:tblBorders>
    <w:top w:val="single" w:sz="4" w:space="0" w:color="${color}"/>
    <w:left w:val="single" w:sz="4" w:space="0" w:color="${color}"/>
    <w:bottom w:val="single" w:sz="4" w:space="0" w:color="${color}"/>
    <w:right w:val="single" w:sz="4" w:space="0" w:color="${color}"/>
    <w:insideH w:val="single" w:sz="4" w:space="0" w:color="${color}"/>
    <w:insideV w:val="single" w:sz="4" w:space="0" w:color="${color}"/>
  </w:tblBorders>`;
}

function runProperties(opts: { color?: string; bold?: boolean; italic?: boolean }): string {
  const props = [
    '<w:rFonts w:ascii="Arial" w:hAnsi="Arial"/>',
    opts.color ? `<w:color w:val="${opts.color}"/>` : '',
    opts.bold ? '<w:b/>' : '',
    opts.italic ? '<w:i/>' : '',
  ].filter(Boolean).join('');
  return props ? `<w:rPr>${props}</w:rPr>` : '';
}

function sectionProperties(): string {
  return `<w:sectPr>
    <w:pgSz w:w="12240" w:h="15840"/>
    <w:pgMar w:top="900" w:right="900" w:bottom="900" w:left="900" w:header="720" w:footer="720" w:gutter="0"/>
  </w:sectPr>`;
}

function stylesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="21"/><w:color w:val="${COLORS.dark}"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="42"/><w:color w:val="${COLORS.navy}"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="Normal"/><w:rPr><w:sz w:val="24"/><w:color w:val="${COLORS.muted}"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="Heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="240" w:after="120"/></w:pPr><w:rPr><w:b/><w:sz w:val="28"/><w:color w:val="${COLORS.teal}"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="Heading 2"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="160" w:after="80"/></w:pPr><w:rPr><w:b/><w:sz w:val="22"/><w:color w:val="${COLORS.navy}"/></w:rPr></w:style>
</w:styles>`;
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
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;
}

function corePropsXml(title: string): string {
  const now = new Date().toISOString();
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>${xmlEscape(title)} Competency Optimization Review</dc:title>
  <dc:creator>Course Authoring Studio</dc:creator>
  <cp:lastModifiedBy>Course Authoring Studio</cp:lastModifiedBy>
  <dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified>
</cp:coreProperties>`;
}

function appPropsXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">
  <Application>Course Authoring Studio</Application>
</Properties>`;
}

function textFromUnknown(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(textFromUnknown).filter(Boolean).join(', ');
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return textFromUnknown(record.text ?? record.title ?? record.label ?? record.content ?? record.description ?? '');
  }
  return '';
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function unique(items: string[]): string[] {
  const seen = new Set<string>();
  return items
    .map(cleanLabel)
    .filter(Boolean)
    .filter((item) => {
      const key = item.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function cleanLabel(value: string): string {
  return value.replace(/\s+/g, ' ').replace(/^[\d.:\-\s]+/, '').trim();
}

function capitalize(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

function formatList(items: string[]): string {
  const clean = items.map(cleanLabel).filter(Boolean);
  if (clean.length <= 1) return clean[0] || '';
  if (clean.length === 2) return `${clean[0]} and ${clean[1]}`;
  return `${clean.slice(0, -1).join(', ')}, and ${clean[clean.length - 1]}`;
}

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
