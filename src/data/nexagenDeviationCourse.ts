import { v4 as uuid } from 'uuid';
import type { CourseProject } from '@/models/types';
import { DEFAULT_THEME, DEFAULT_QUIZ_SETTINGS, DEFAULT_TRACKING_SETTINGS } from '@/models/types';

// NexaGen — fictional pharma/biotech brand.
// Recreated logo (DNA double-helix mark + "NexaGen" wordmark) embedded as an
// inline SVG data URL so the course stays self-contained.
const NEXAGEN_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 64">
  <g fill="none" stroke-linecap="round">
    <path d="M18 8 C 46 22, 18 42, 46 56" stroke="#16335c" stroke-width="4"/>
    <path d="M46 8 C 18 22, 46 42, 18 56" stroke="#1aa0b0" stroke-width="4"/>
    <line x1="22" y1="16" x2="42" y2="16" stroke="#16335c" stroke-width="2.5"/>
    <line x1="20" y1="32" x2="44" y2="32" stroke="#1aa0b0" stroke-width="2.5"/>
    <line x1="22" y1="48" x2="42" y2="48" stroke="#16335c" stroke-width="2.5"/>
  </g>
  <g>
    <circle cx="46" cy="10" r="3.4" fill="#1aa0b0"/>
    <circle cx="18" cy="10" r="3.4" fill="#16335c"/>
    <circle cx="44" cy="54" r="3.4" fill="#16335c"/>
    <circle cx="20" cy="54" r="3.4" fill="#1aa0b0"/>
  </g>
  <text x="70" y="42" font-family="Inter, system-ui, sans-serif" font-size="30" font-weight="800" letter-spacing="-0.5"><tspan fill="#16335c">Nexa</tspan><tspan fill="#1aa0b0">Gen</tspan></text>
</svg>`;

const LOGO_DATA_URL = `data:image/svg+xml;utf8,${encodeURIComponent(NEXAGEN_LOGO_SVG)}`;

// Professional Unsplash photos (CDN, free to use).
const IMG = {
  hero: 'https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?w=1920&h=1080&fit=crop&q=80',
  lab: 'https://images.unsplash.com/photo-1581093450021-4a7360e9a6b5?w=1600&h=900&fit=crop&q=80',
  documents: 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=1600&h=900&fit=crop&q=80',
  investigation: 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=1600&h=900&fit=crop&q=80',
  team: 'https://images.unsplash.com/photo-1552664730-d307ca884978?w=1600&h=900&fit=crop&q=80',
  records: 'https://images.unsplash.com/photo-1568667256549-094345857637?w=1600&h=900&fit=crop&q=80',
  audit: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=1600&h=900&fit=crop&q=80',
  training: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=1600&h=900&fit=crop&q=80',
  meeting: 'https://images.unsplash.com/photo-1600880292203-757bb62b4baf?w=1600&h=900&fit=crop&q=80',
  certificate: 'https://images.unsplash.com/photo-1531545514256-b1400bc00f31?w=1600&h=900&fit=crop&q=80',
};

export function createNexaGenDeviationCourse(): CourseProject {
  return {
    id: uuid(),
    title: 'Deviation Management & CAPA',
    description: 'A practical, interactive walkthrough of SOP-QA-045 v2.0. Learn how to identify, report, investigate, and resolve deviations — and how to drive effective Corrective and Preventive Actions (CAPA) that keep products compliant and patients safe.',
    version: '2.0',
    theme: {
      ...DEFAULT_THEME,
      id: uuid(),
      name: 'NexaGen',
      logoUrl: LOGO_DATA_URL,
      primaryColor: '#1aa0b0', // Teal — NexaGen accent
      secondaryColor: '#16335c', // Navy — NexaGen wordmark
      accentColor: '#0ea5b5',
      fontFamily: 'Inter, system-ui, sans-serif',
      buttonStyle: 'rounded',
      coverStyle: 'image',
    },
    assets: [],
    screens: [
      // ============================================================
      // 1. TITLE — Split hero
      // ============================================================
      {
        id: uuid(),
        title: 'Deviation Management & CAPA',
        type: 'title',
        background: { type: 'image', imageUrl: IMG.hero },
        cover: {
          variant: 'split-hero',
          eyebrow: 'SOP-QA-045 v2.0 · QUALITY ASSURANCE',
          metaChips: ['20–25 minutes', 'Interactive Course', 'Confidential — Internal Use'],
          objectivesTitle: "In This Course, You'll Learn To:",
          objectives: [
            'Identify and report deviations correctly',
            'Document and investigate within required timelines',
            'Drive CAPA to verified effectiveness',
            'Maintain compliant records and training',
          ],
          ctaLabel: 'Start Course',
          quote: 'A deviation is not a failure to hide.',
          quoteHighlight: 'It is an opportunity to improve.',
          accentColor: '#1aa0b0',
        },
        blocks: [
          {
            id: uuid(),
            type: 'paragraph',
            data: {
              text: 'Deviations happen in every manufacturing environment. What separates a compliant, high-quality operation is how quickly and thoroughly those deviations are identified, documented, investigated, and prevented from recurring. This course walks you through NexaGen\u2019s end-to-end process.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 2. PURPOSE & WHAT YOU'LL LEARN
      // ============================================================
      {
        id: uuid(),
        title: 'Purpose & Objectives',
        type: 'content',
        background: {
          type: 'gradient',
          gradientFrom: '#16335c',
          gradientTo: '#0e7d8c',
          textColor: 'light',
          layout: 'banner',
        },
        blocks: [
          { id: uuid(), type: 'heading', data: { level: 2, text: 'Why This SOP Exists' } },
          {
            id: uuid(),
            type: 'paragraph',
            data: {
              text: 'SOP-QA-045 establishes a systematic, transparent, and compliant approach for managing deviations and implementing Corrective and Preventive Actions (CAPA) across pharmaceutical and biotech manufacturing. The goal: every deviation is promptly identified, investigated, documented, and resolved.',
            },
          },
          {
            id: uuid(),
            type: 'image',
            data: {
              url: IMG.lab,
              altText: 'Pharmaceutical manufacturing laboratory environment',
              width: 'wide',
              align: 'center',
              caption: 'Consistent deviation management protects product quality, regulatory compliance, and patient safety.',
            },
          },
          { id: uuid(), type: 'heading', data: { level: 3, text: 'This SOP is designed to:' } },
          {
            id: uuid(),
            type: 'bulletList',
            data: {
              items: [
                'Establish a standardized approach for identifying, documenting, and managing deviations in the manufacturing process.',
                'Ensure all deviations are thoroughly investigated and addressed through effective corrective and preventive actions.',
                'Promote continuous improvement and regulatory compliance by preventing the recurrence of deviations.',
              ],
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'info',
              title: 'How to use this course',
              text: 'Estimated time: 20\u201325 minutes. Your progress is saved automatically. A score of 80% on the final assessment is required for completion and retraining credit.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 3. SCOPE
      // ============================================================
      {
        id: uuid(),
        title: 'Scope: Where This Applies',
        type: 'content',
        blocks: [
          { id: uuid(), type: 'heading', data: { level: 2, text: 'Who and What This Covers' } },
          {
            id: uuid(),
            type: 'paragraph',
            data: {
              text: 'This SOP applies to all personnel, processes, and departments involved in the manufacturing, testing, packaging, and distribution of pharmaceutical and biotechnology products at this facility.',
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'note',
              title: 'It covers deviations related to:',
              text: 'Equipment \u00b7 Processes \u00b7 Materials \u00b7 Documentation \u00b7 Quality systems \u2014 and it defines the CAPA process for addressing and preventing recurrence of those deviations.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 4. KEY DEFINITIONS — Flip cards
      // ============================================================
      {
        id: uuid(),
        title: 'Key Definitions',
        type: 'flipCards',
        blocks: [
          { id: uuid(), type: 'heading', data: { level: 2, text: 'Speak the Same Language' } },
          {
            id: uuid(),
            type: 'paragraph',
            data: { text: 'Clear, shared definitions keep investigations objective. Tap each card to reveal the meaning.' },
          },
          {
            id: uuid(),
            type: 'cards',
            data: {
              items: [
                { front: 'Deviation', back: 'Any unplanned event that departs from approved procedures, specifications, or standards.' },
                { front: 'CAPA', back: 'Corrective and Preventive Action \u2014 a systematic approach to investigate, address, and prevent the recurrence of deviations and non-conformances.' },
                { front: 'Root Cause Analysis', back: 'The process of identifying the fundamental reason a deviation occurred.' },
                { front: 'Quality Assurance (QA)', back: 'The department responsible for overseeing deviation management and verifying CAPA effectiveness.' },
                { front: 'Non-conformance', back: 'Failure to meet established requirements or standards.' },
                { front: 'Immediate Action', back: 'Short-term steps taken to mitigate the impact of a deviation.' },
                { front: 'Corrective Action', back: 'Steps taken to eliminate the cause of a detected deviation or non-conformance.' },
                { front: 'Preventive Action', back: 'Steps taken to eliminate the cause of a potential deviation before it occurs.' },
              ],
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 5. ROLES & RESPONSIBILITIES — Tabs (gated: all-revealed)
      // ============================================================
      {
        id: uuid(),
        title: 'Roles & Responsibilities',
        type: 'tabs',
        gating: { enabled: true, type: 'all-revealed', message: 'Review all five roles to continue' },
        blocks: [
          { id: uuid(), type: 'heading', data: { level: 2, text: 'Who Does What' } },
          {
            id: uuid(),
            type: 'paragraph',
            data: { text: 'Effective deviation management depends on everyone knowing their part. Click each tab to see the responsibilities for each role.' },
          },
          {
            id: uuid(),
            type: 'tabs',
            data: {
              items: [
                { label: 'Quality Assurance', content: 'QA oversees the entire deviation and CAPA process, logs and tracks deviations, leads investigations, and \u2014 in v2.0 \u2014 now verifies CAPA effectiveness after implementation.' },
                { label: 'Manufacturing Staff', content: 'Identifies and reports deviations, participates in investigations, and implements assigned actions.' },
                { label: 'Supervisors / Managers', content: 'Ensures staff compliance, supports investigations, and reviews and approves deviation reports.' },
                { label: 'CAPA Owner', content: 'The assigned individual responsible for driving CAPA actions to completion and providing regular updates on progress.' },
                { label: 'Training Department', content: 'Ensures SOP retraining is completed after revisions and maintains training records.' },
              ],
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'important',
              title: "What's new in v2.0",
              text: 'QA now explicitly verifies CAPA effectiveness, and the Training Department is responsible for ensuring SOP retraining after revisions. Make sure your day-to-day habits reflect these updates.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 6. DEVIATION REPORTING — Process steps
      // ============================================================
      {
        id: uuid(),
        title: 'Reporting a Deviation',
        type: 'processSteps',
        blocks: [
          { id: uuid(), type: 'heading', data: { level: 2, text: 'Five Steps, In Order' } },
          {
            id: uuid(),
            type: 'paragraph',
            data: { text: 'When a deviation is found, speed and accuracy matter. Follow these five steps every time.' },
          },
          {
            id: uuid(),
            type: 'image',
            data: { url: IMG.documents, altText: 'Completing documentation at a desk', width: 'wide', align: 'center' },
          },
          {
            id: uuid(),
            type: 'steps',
            data: {
              items: [
                { title: 'Identification', description: 'All personnel shall report any deviation from approved procedures, specifications, or standards immediately upon identification.' },
                { title: 'Immediate Action', description: 'Notify your Supervisor/Manager and QA without delay, and implement immediate containment actions where applicable to protect product quality and patient safety.' },
                { title: 'Documentation', description: 'Complete a Deviation Report Form within one (1) business day of identification, with an accurate, objective, and complete description of the deviation.' },
                { title: 'Submission & Review', description: 'Submit the completed Deviation Report Form to the Supervisor/Manager and QA for initial review and assessment.' },
                { title: 'Logging', description: 'QA logs the deviation in the deviation management system and assigns a unique tracking number. Additional containment or corrective measures may be initiated pending the investigation.' },
              ],
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'warning',
              title: 'Documentation must include, at minimum:',
              text: 'Description of the deviation \u00b7 Date and time of occurrence (if known) and detection \u00b7 Affected process, material, equipment, or batch \u00b7 Immediate actions taken \u00b7 Identification of impacted systems or records, if applicable.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 7. KNOWLEDGE CHECK #1 — Reporting (gated)
      // ============================================================
      {
        id: uuid(),
        title: 'Knowledge Check: Reporting',
        type: 'knowledgeCheck',
        gating: { enabled: true, type: 'quiz-passed', minScore: 67, message: 'Pass this knowledge check to continue' },
        blocks: [
          { id: uuid(), type: 'paragraph', data: { text: 'A quick check before we move into investigations. You need 2 of 3 correct to continue.' } },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [
          {
            id: uuid(),
            type: 'multipleChoice',
            text: 'Within what timeframe must the Deviation Report Form be completed?',
            options: [
              { id: uuid(), text: 'Within one (1) business day of identification', isCorrect: true },
              { id: uuid(), text: 'Within 30 calendar days', isCorrect: false },
              { id: uuid(), text: 'Within five (5) years', isCorrect: false },
              { id: uuid(), text: 'Whenever the next batch review occurs', isCorrect: false },
            ],
            feedbackCorrect: 'Correct. The Deviation Report Form must be completed within one (1) business day of identification.',
            feedbackIncorrect: 'The Deviation Report Form must be completed within one (1) business day of identification. The 30-day timeline applies to completing the investigation.',
            remediationText: 'Report form: 1 business day. Investigation: 30 calendar days. Record retention: 5 years minimum.',
            points: 1,
            required: true,
          },
          {
            id: uuid(),
            type: 'multipleChoice',
            text: 'You identify a deviation. Who must you notify, and how quickly?',
            options: [
              { id: uuid(), text: 'Only QA, at the end of the shift', isCorrect: false },
              { id: uuid(), text: 'Your Supervisor/Manager and QA, without delay', isCorrect: true },
              { id: uuid(), text: 'The CAPA Owner, within one week', isCorrect: false },
              { id: uuid(), text: 'No one \u2014 wait until the report form is complete', isCorrect: false },
            ],
            feedbackCorrect: 'Right. Notify your Supervisor/Manager and QA without delay, and implement immediate containment where applicable.',
            feedbackIncorrect: 'You must notify your Supervisor/Manager and QA without delay \u2014 not at end of shift, and not only after the form is complete.',
            points: 1,
            required: true,
          },
          {
            id: uuid(),
            type: 'trueFalse',
            text: 'A deviation only needs to be reported if it clearly affects the final product.',
            options: [
              { id: uuid(), text: 'True', isCorrect: false },
              { id: uuid(), text: 'False', isCorrect: true },
            ],
            feedbackCorrect: 'Correct. A deviation is ANY unplanned departure from approved procedures, specifications, or standards \u2014 it must be reported immediately upon identification, regardless of perceived impact.',
            feedbackIncorrect: 'False. Any unplanned departure from approved procedures, specifications, or standards is a deviation and must be reported immediately \u2014 impact is assessed during the investigation, not before reporting.',
            points: 1,
            required: true,
          },
        ],
      },

      // ============================================================
      // 8. INVESTIGATION PROCESS
      // ============================================================
      {
        id: uuid(),
        title: 'The Investigation Process',
        type: 'content',
        blocks: [
          { id: uuid(), type: 'heading', data: { level: 2, text: 'Finding the Root Cause' } },
          {
            id: uuid(),
            type: 'image',
            data: { url: IMG.investigation, altText: 'Analyzing data and records during an investigation', width: 'wide', align: 'center' },
          },
          {
            id: uuid(),
            type: 'paragraph',
            data: { text: 'Upon notification, QA initiates a formal investigation to determine the root cause of the deviation. The investigation team may include subject matter experts from relevant departments.' },
          },
          { id: uuid(), type: 'heading', data: { level: 3, text: 'A thorough investigation includes:' } },
          {
            id: uuid(),
            type: 'bulletList',
            data: {
              items: [
                'Data collection from affected processes, equipment, and batches',
                'Interviews with personnel involved',
                'Review of batch records',
                'Trend analysis, where applicable',
                'Documented findings and conclusions in the investigation report',
              ],
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'important',
              title: 'The 30-day rule',
              text: 'The investigation must be completed within 30 calendar days unless an extension is approved by QA management. Any immediate actions taken must be recorded, and their effectiveness evaluated.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 9. CAPA IMPLEMENTATION
      // ============================================================
      {
        id: uuid(),
        title: 'CAPA Implementation',
        type: 'content',
        blocks: [
          { id: uuid(), type: 'heading', data: { level: 2, text: 'From Plan to Verified Effectiveness' } },
          {
            id: uuid(),
            type: 'image',
            data: { url: IMG.meeting, altText: 'Team reviewing a CAPA action plan', width: 'wide', align: 'center' },
          },
          {
            id: uuid(),
            type: 'paragraph',
            data: { text: 'The CAPA Owner executes the action plan according to the established timeline. Progress is tracked in the CAPA tracking log, and updates are provided to QA at regular intervals.' },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'tip',
              title: 'Effectiveness must be verified',
              text: 'Upon completion, the effectiveness of corrective and preventive actions is verified through follow-up audits or monitoring \u2014 QA confirms the fix actually worked.',
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'warning',
              title: 'When the plan changes',
              text: 'Any delays, obstacles, or changes to the action plan must be documented and communicated to QA for review and approval.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 10. DOCUMENTATION & RECORDS — Accordion (gated)
      // ============================================================
      {
        id: uuid(),
        title: 'Documentation & Records',
        type: 'accordion',
        gating: { enabled: true, type: 'all-revealed', message: 'Review all record requirements to continue' },
        blocks: [
          { id: uuid(), type: 'heading', data: { level: 2, text: 'Keeping Records Audit-Ready' } },
          {
            id: uuid(),
            type: 'image',
            data: { url: IMG.records, altText: 'Secure storage of controlled records', width: 'wide', align: 'center' },
          },
          {
            id: uuid(),
            type: 'paragraph',
            data: { text: 'All deviation and CAPA documentation \u2014 reports, forms, logs, supporting evidence, and investigation records \u2014 must be maintained in accordance with Good Documentation Practices (GDP). Expand each requirement below.' },
          },
          {
            id: uuid(),
            type: 'accordion',
            data: {
              items: [
                { title: 'Secure & retrievable storage', content: 'Documents and records shall be stored in a secure and retrievable manner to protect them from loss, damage, or unauthorized access.' },
                { title: 'Restricted electronic access', content: 'Access to electronic records shall be limited to authorized personnel.' },
                { title: '21 CFR Part 11 compliance', content: 'Electronic records must be managed in compliance with 21 CFR Part 11 and applicable data integrity standards.' },
                { title: 'Retention period', content: 'Deviation and CAPA records shall be retained for a minimum of five (5) years \u2014 or longer if required by regulatory requirements, product-specific requirements, or internal record retention policies.' },
              ],
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 11. TRAINING & COMMUNICATION
      // ============================================================
      {
        id: uuid(),
        title: 'Training & Communication',
        type: 'content',
        blocks: [
          { id: uuid(), type: 'heading', data: { level: 2, text: 'Staying Current' } },
          {
            id: uuid(),
            type: 'image',
            data: { url: IMG.training, altText: 'Team in a training session', width: 'wide', align: 'center' },
          },
          {
            id: uuid(),
            type: 'bulletList',
            data: {
              items: [
                'All personnel involved in deviation management and CAPA activities must complete initial and periodic training on this SOP.',
                'Training records shall be maintained by the Training Department.',
                'Updated SOP revisions shall be communicated to impacted personnel in a timely manner.',
              ],
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'note',
              title: 'Why retraining matters',
              text: 'Because v2.0 changed responsibilities (QA verifies CAPA effectiveness; Training owns retraining), everyone impacted must be retrained on the revised SOP.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 12. DEVIATION LOG — Table
      // ============================================================
      {
        id: uuid(),
        title: 'The Deviation Log',
        type: 'content',
        blocks: [
          { id: uuid(), type: 'heading', data: { level: 2, text: 'Tracking Every Deviation' } },
          {
            id: uuid(),
            type: 'paragraph',
            data: { text: 'Every logged deviation is tracked from open to closed, with a unique ID and a responsible person. Here is a sample of the live deviation log.' },
          },
          {
            id: uuid(),
            type: 'table',
            data: {
              headers: ['Deviation ID', 'Date Reported', 'Description', 'Status', 'Responsible Person'],
              rows: [
                ['DV-2025-001', '12/01/2025', 'Temperature excursion in storage area', 'Open', 'John Smith'],
                ['DV-2025-002', '12/03/2025', 'Incorrect batch record entry', 'Closed', 'Jane Doe'],
                ['DV-2025-003', '12/04/2025', 'Equipment calibration overdue', 'In Progress', 'Emily Brown'],
                ['DV-2025-004', '12/05/2025', 'Unlabeled raw material', 'Open', 'Michael Lee'],
                ['DV-2025-005', '12/06/2025', 'Deviation in cleaning procedure', 'Closed', 'Sarah Kim'],
                ['DV-2025-006', '12/06/2025', 'Missing signature on log', 'Open', 'David Chen'],
                ['DV-2025-007', '12/07/2025', 'Improper gowning observed', 'In Progress', 'Linda White'],
                ['DV-2025-008', '12/07/2025', 'Material mix-up in weighing area', 'Open', 'Kevin Patel'],
              ],
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'tip',
              title: 'Read the log like QA does',
              text: 'A growing number of "Open" items in one area (for example, documentation errors) is an early trend signal \u2014 exactly the kind of pattern that should trigger a preventive action.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 13. SCENARIO PRACTICE
      // ============================================================
      {
        id: uuid(),
        title: 'Scenario: Your Turn',
        type: 'scenario',
        blocks: [
          { id: uuid(), type: 'heading', data: { level: 2, text: 'Apply What You Have Learned' } },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'note',
              title: 'The situation',
              text: 'During a routine check, you notice the storage area temperature briefly exceeded its approved range overnight. A batch was in storage at the time. It is 9:00 AM on a Tuesday.',
            },
          },
          { id: uuid(), type: 'heading', data: { level: 3, text: 'A weak response (avoid)' } },
          {
            id: uuid(),
            type: 'paragraph',
            data: { text: '"The temperature is back to normal now and the batch looks fine. I\u2019ll mention it at the team meeting on Friday and write it up if anyone thinks it matters."' },
          },
          { id: uuid(), type: 'heading', data: { level: 3, text: 'A strong response (do this)' } },
          {
            id: uuid(),
            type: 'paragraph',
            data: { text: 'Notify your Supervisor/Manager and QA without delay. Implement immediate containment where applicable (for example, segregate the affected batch). Then complete the Deviation Report Form within one (1) business day, capturing the description, the date/time of occurrence and detection, the affected batch and equipment, and the immediate actions taken.' },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'tip',
              title: 'What happens next',
              text: 'QA logs the deviation with a unique tracking number and opens an investigation to determine root cause \u2014 to be completed within 30 calendar days unless QA management approves an extension. A CAPA Owner then drives corrective and preventive actions to verified effectiveness.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 14. SUMMARY & QUICK REFERENCE
      // ============================================================
      {
        id: uuid(),
        title: 'Summary & Quick Reference',
        type: 'summary',
        blocks: [
          { id: uuid(), type: 'heading', data: { level: 2, text: 'You Now Know How To:' } },
          {
            id: uuid(),
            type: 'bulletList',
            data: {
              items: [
                'Recognize a deviation and report it immediately upon identification',
                'Notify your Supervisor/Manager and QA without delay and contain the impact',
                'Complete the Deviation Report Form within one (1) business day, with all minimum fields',
                'Support a root-cause investigation completed within 30 calendar days',
                'Drive CAPA to verified effectiveness and maintain compliant records',
              ],
            },
          },
          { id: uuid(), type: 'heading', data: { level: 3, text: 'Timelines cheat sheet' } },
          {
            id: uuid(),
            type: 'table',
            data: {
              headers: ['Action', 'Required Timeline', 'Owner'],
              rows: [
                ['Notify Supervisor/Manager & QA', 'Without delay', 'Person who identifies it'],
                ['Complete Deviation Report Form', 'Within 1 business day', 'Person who identifies it'],
                ['Complete investigation', 'Within 30 calendar days*', 'QA + SMEs'],
                ['Retain deviation & CAPA records', 'Minimum 5 years', 'QA / Records'],
              ],
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'note',
              title: '*Extensions',
              text: 'The 30-day investigation timeline may be extended only when approved by QA management.',
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'info',
              title: 'Ready for the assessment?',
              text: 'The final assessment has 5 questions. You need 80% to pass and earn retraining credit. You have up to 3 attempts.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 15. FINAL ASSESSMENT
      // ============================================================
      {
        id: uuid(),
        title: 'Final Assessment',
        type: 'finalQuiz',
        gating: { enabled: true, type: 'quiz-passed', minScore: 80, message: 'Pass the final assessment to complete the course' },
        blocks: [
          { id: uuid(), type: 'paragraph', data: { text: 'Five questions. You need 4 out of 5 (80%) to pass. You have up to 3 attempts.' } },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [
          {
            id: uuid(),
            type: 'multipleChoice',
            text: 'How is a "deviation" defined in this SOP?',
            options: [
              { id: uuid(), text: 'Any unplanned event that departs from approved procedures, specifications, or standards', isCorrect: true },
              { id: uuid(), text: 'A customer complaint about product quality', isCorrect: false },
              { id: uuid(), text: 'A planned change to a manufacturing process', isCorrect: false },
              { id: uuid(), text: 'A failed audit conducted by a regulator', isCorrect: false },
            ],
            feedbackCorrect: 'Correct. A deviation is any unplanned departure from approved procedures, specifications, or standards.',
            feedbackIncorrect: 'A deviation is any unplanned event that departs from approved procedures, specifications, or standards \u2014 not a complaint, a planned change, or an audit.',
            points: 1,
            required: true,
          },
          {
            id: uuid(),
            type: 'multipleChoice',
            text: 'How long must the investigation take, and what is the only exception?',
            options: [
              { id: uuid(), text: 'Within 1 business day; no exceptions', isCorrect: false },
              { id: uuid(), text: 'Within 30 calendar days, unless an extension is approved by QA management', isCorrect: true },
              { id: uuid(), text: 'Within 5 years; extensions approved by the CAPA Owner', isCorrect: false },
              { id: uuid(), text: 'There is no required timeline for investigations', isCorrect: false },
            ],
            feedbackCorrect: 'Right. Investigations must be completed within 30 calendar days unless an extension is approved by QA management.',
            feedbackIncorrect: 'Investigations must be completed within 30 calendar days, and only QA management can approve an extension.',
            remediationText: 'Notify without delay \u2192 report in 1 business day \u2192 investigate within 30 calendar days (QA-management extension only) \u2192 retain records 5 years minimum.',
            points: 1,
            required: true,
          },
          {
            id: uuid(),
            type: 'multipleChoice',
            text: 'Under v2.0, which responsibility changed for Quality Assurance?',
            options: [
              { id: uuid(), text: 'QA now writes all Deviation Report Forms', isCorrect: false },
              { id: uuid(), text: 'QA now verifies CAPA effectiveness', isCorrect: true },
              { id: uuid(), text: 'QA no longer logs deviations', isCorrect: false },
              { id: uuid(), text: 'QA approves all raw materials', isCorrect: false },
            ],
            feedbackCorrect: 'Correct. In v2.0, QA now verifies CAPA effectiveness after implementation.',
            feedbackIncorrect: 'In v2.0, QA now verifies CAPA effectiveness. QA still logs deviations and leads investigations \u2014 staff still complete the report forms.',
            points: 1,
            required: true,
          },
          {
            id: uuid(),
            type: 'multipleChoice',
            text: 'How long must deviation and CAPA records be retained?',
            options: [
              { id: uuid(), text: 'A minimum of five (5) years, or longer if required', isCorrect: true },
              { id: uuid(), text: 'One (1) business day', isCorrect: false },
              { id: uuid(), text: '30 calendar days', isCorrect: false },
              { id: uuid(), text: 'Only until the CAPA is closed', isCorrect: false },
            ],
            feedbackCorrect: 'Right. Records must be retained for a minimum of five (5) years \u2014 or longer if regulatory, product-specific, or internal policies require it.',
            feedbackIncorrect: 'Deviation and CAPA records must be retained for a minimum of five (5) years, or longer if required by regulatory, product-specific, or internal policies.',
            points: 1,
            required: true,
          },
          {
            id: uuid(),
            type: 'trueFalse',
            text: 'Electronic deviation records may be stored anywhere and accessed by any employee, as long as a paper backup exists.',
            options: [
              { id: uuid(), text: 'True', isCorrect: false },
              { id: uuid(), text: 'False', isCorrect: true },
            ],
            feedbackCorrect: 'Correct. Records must be stored securely and retrievably, access to electronic records must be limited to authorized personnel, and electronic records must comply with 21 CFR Part 11.',
            feedbackIncorrect: 'False. Access to electronic records must be limited to authorized personnel, storage must be secure and retrievable, and electronic records must comply with 21 CFR Part 11.',
            points: 1,
            required: true,
          },
        ],
      },

      // ============================================================
      // 16. ACKNOWLEDGMENT / COMPLETE
      // ============================================================
      {
        id: uuid(),
        title: 'Course Complete',
        type: 'acknowledgment',
        blocks: [
          {
            id: uuid(),
            type: 'paragraph',
            data: { text: 'You have completed Deviation Management & CAPA (SOP-QA-045 v2.0). Strong deviation management is a team habit \u2014 fast reporting, honest investigation, and verified prevention.' },
          },
          {
            id: uuid(),
            type: 'image',
            data: { url: IMG.certificate, altText: 'Recognition of course completion', width: 'wide', align: 'center' },
          },
          { id: uuid(), type: 'heading', data: { level: 3, text: 'Remember the essentials' } },
          {
            id: uuid(),
            type: 'numberedList',
            data: {
              items: [
                'See something off? Report it immediately and notify your Supervisor/Manager and QA without delay.',
                'Document on the Deviation Report Form within one (1) business day \u2014 with all minimum fields.',
                'Investigations close within 30 calendar days unless QA management approves an extension.',
                'Keep records secure, 21 CFR Part 11 compliant, and retained for at least five (5) years.',
              ],
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'tip',
              title: 'A final thought',
              text: 'Every deviation reported well is a defect prevented downstream. Your diligence protects product quality \u2014 and the patients who depend on it.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },
    ],
    quizSettings: {
      ...DEFAULT_QUIZ_SETTINGS,
      passScore: 80,
      maxAttempts: 3,
      showFeedback: true,
      showResults: true,
    },
    trackingSettings: {
      ...DEFAULT_TRACKING_SETTINGS,
      completionCriteria: 'quizPass',
    },
    sourceMap: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
