import { v4 as uuid } from 'uuid';
import type { Block, ScreenType, QuizQuestion } from '@/models/types';

/**
 * Returns the default starter blocks for a given screen type.
 * This is what makes each screen layout actually feel different —
 * when the author picks "Accordion", they get an accordion block ready to fill in.
 */
export function getDefaultBlocksForScreenType(type: ScreenType): Block[] {
  switch (type) {
    case 'title':
      return [
        { id: uuid(), type: 'heading', data: { level: 1, text: 'Course Title' } },
        { id: uuid(), type: 'paragraph', data: { text: 'Add a short course description or learning objective here.' } },
        { id: uuid(), type: 'image', data: { url: '', altText: 'Cover image', position: 'center' } },
      ];

    case 'content':
      return [
        { id: uuid(), type: 'heading', data: { level: 2, text: 'Section Heading' } },
        { id: uuid(), type: 'paragraph', data: { text: 'Write your content here. Add additional blocks below.' } },
      ];

    case 'slide':
      return [
        { id: uuid(), type: 'slideCanvas', data: {
          aspectRatio: '16:9',
          backgroundColor: '#ffffff',
          elements: [
            { id: uuid(), kind: 'text', x: 8, y: 10, width: 84, height: 15, text: 'Slide Title', paragraphs: [{ text: 'Slide Title', bold: true, fontSize: 36 }], zIndex: 1 },
            { id: uuid(), kind: 'text', x: 8, y: 32, width: 84, height: 30, text: 'Add content here', paragraphs: [{ text: 'Add content here', fontSize: 18 }], zIndex: 2 },
          ],
        }},
      ];

    case 'imageText':
      return [
        { id: uuid(), type: 'heading', data: { level: 2, text: 'Lesson Topic' } },
        { id: uuid(), type: 'image', data: { url: '', altText: '', position: 'left' } },
        { id: uuid(), type: 'paragraph', data: { text: 'Paired text explanation that appears alongside the image.' } },
      ];

    case 'video':
      return [
        { id: uuid(), type: 'heading', data: { level: 2, text: 'Watch the Video' } },
        { id: uuid(), type: 'video', data: { url: '', altText: '', transcript: '' } },
        { id: uuid(), type: 'paragraph', data: { text: 'Brief context or summary below the video.' } },
      ];

    case 'accordion':
      return [
        { id: uuid(), type: 'heading', data: { level: 2, text: 'Expand to Learn More' } },
        { id: uuid(), type: 'paragraph', data: { text: 'Click each section to reveal details.' } },
        { id: uuid(), type: 'accordion', data: {
          items: [
            { title: 'Section 1', content: 'Content for the first expandable section.' },
            { title: 'Section 2', content: 'Content for the second expandable section.' },
            { title: 'Section 3', content: 'Content for the third expandable section.' },
          ],
        }},
      ];

    case 'tabs':
      return [
        { id: uuid(), type: 'heading', data: { level: 2, text: 'Explore Each Topic' } },
        { id: uuid(), type: 'tabs', data: {
          items: [
            { label: 'Tab 1', content: 'Content for the first tab.' },
            { label: 'Tab 2', content: 'Content for the second tab.' },
            { label: 'Tab 3', content: 'Content for the third tab.' },
          ],
        }},
      ];

    case 'flipCards':
      return [
        { id: uuid(), type: 'heading', data: { level: 2, text: 'Flip Each Card' } },
        { id: uuid(), type: 'paragraph', data: { text: 'Click a card to reveal more information.' } },
        { id: uuid(), type: 'cards', data: {
          items: [
            { front: 'Term 1', back: 'Definition or explanation of term 1.' },
            { front: 'Term 2', back: 'Definition or explanation of term 2.' },
            { front: 'Term 3', back: 'Definition or explanation of term 3.' },
            { front: 'Term 4', back: 'Definition or explanation of term 4.' },
          ],
        }},
      ];

    case 'processSteps':
      return [
        { id: uuid(), type: 'heading', data: { level: 2, text: 'Follow These Steps' } },
        { id: uuid(), type: 'steps', data: {
          items: [
            { title: 'Step 1', description: 'Describe the first step.' },
            { title: 'Step 2', description: 'Describe the second step.' },
            { title: 'Step 3', description: 'Describe the third step.' },
          ],
        }},
      ];

    case 'timeline':
      return [
        { id: uuid(), type: 'heading', data: { level: 2, text: 'Timeline of Events' } },
        { id: uuid(), type: 'steps', data: {
          items: [
            { title: '1995', description: 'Describe what happened.' },
            { title: '2005', description: 'Describe what happened.' },
            { title: '2020', description: 'Describe what happened.' },
          ],
        }},
      ];

    case 'clickReveal':
      return [
        { id: uuid(), type: 'heading', data: { level: 2, text: 'Click to Reveal' } },
        { id: uuid(), type: 'accordion', data: {
          items: [
            { title: 'Click here', content: 'Hidden content revealed on click.' },
            { title: 'Click here', content: 'Hidden content revealed on click.' },
          ],
        }},
      ];

    case 'hotspot':
      return [
        { id: uuid(), type: 'heading', data: { level: 2, text: 'Explore the Image' } },
        { id: uuid(), type: 'image', data: { url: '', altText: 'Diagram with hotspots', position: 'center' } },
        { id: uuid(), type: 'paragraph', data: { text: 'Hotspot interactions can be configured per region. (Coming soon — for now, use this as a labeled image.)' } },
      ];

    case 'checklist':
      return [
        { id: uuid(), type: 'heading', data: { level: 2, text: 'Checklist' } },
        { id: uuid(), type: 'bulletList', data: {
          items: ['First item to check off', 'Second item to check off', 'Third item to check off'],
        }},
      ];

    case 'scenario':
      return [
        { id: uuid(), type: 'heading', data: { level: 2, text: 'Scenario' } },
        { id: uuid(), type: 'callout', data: {
          variant: 'info',
          title: 'Situation',
          text: 'Describe the workplace situation the learner is facing.',
        }},
        { id: uuid(), type: 'paragraph', data: { text: 'What would you do?' } },
        { id: uuid(), type: 'cards', data: {
          items: [
            { front: 'Option A', back: 'Outcome and feedback if learner picks A.' },
            { front: 'Option B', back: 'Outcome and feedback if learner picks B.' },
            { front: 'Option C', back: 'Outcome and feedback if learner picks C.' },
          ],
        }},
      ];

    case 'branchingChoice':
      return [
        { id: uuid(), type: 'heading', data: { level: 2, text: 'Choose Your Path' } },
        { id: uuid(), type: 'paragraph', data: { text: 'Your choice determines what comes next.' } },
        { id: uuid(), type: 'cards', data: {
          items: [
            { front: 'Path A', back: 'Description of where this path leads.' },
            { front: 'Path B', back: 'Description of where this path leads.' },
          ],
        }},
      ];

    case 'summary':
      return [
        { id: uuid(), type: 'heading', data: { level: 2, text: 'Key Takeaways' } },
        { id: uuid(), type: 'bulletList', data: {
          items: ['First key point learners should remember', 'Second key point', 'Third key point'],
        }},
        { id: uuid(), type: 'callout', data: {
          variant: 'tip',
          title: 'What\'s Next',
          text: 'Continue to the assessment to test your understanding.',
        }},
      ];

    case 'acknowledgment':
      return [
        { id: uuid(), type: 'heading', data: { level: 2, text: 'Congratulations!' } },
        { id: uuid(), type: 'paragraph', data: { text: 'You have successfully completed this course.' } },
        { id: uuid(), type: 'callout', data: {
          variant: 'tip',
          title: 'Certificate',
          text: 'Your completion has been recorded in your learning record.',
        }},
      ];

    case 'knowledgeCheck':
    case 'finalQuiz':
      return [
        { id: uuid(), type: 'heading', data: { level: 2, text: 'Test Your Knowledge' } },
        { id: uuid(), type: 'paragraph', data: { text: 'Answer the questions below to continue.' } },
      ];

    default:
      return [];
  }
}

/**
 * Default quiz questions for quiz-type screens.
 */
export function getDefaultQuizQuestions(type: ScreenType): QuizQuestion[] {
  if (type !== 'knowledgeCheck' && type !== 'finalQuiz') return [];
  return [
    {
      id: uuid(),
      type: 'multipleChoice',
      text: 'Sample question — replace with your own.',
      options: [
        { id: uuid(), text: 'Option A', isCorrect: false },
        { id: uuid(), text: 'Option B', isCorrect: true },
        { id: uuid(), text: 'Option C', isCorrect: false },
        { id: uuid(), text: 'Option D', isCorrect: false },
      ],
      feedbackCorrect: 'Correct! Add reinforcement feedback here.',
      feedbackIncorrect: 'Not quite. Add a hint or remediation here.',
      points: 1,
      required: true,
    },
  ];
}

/**
 * Friendly default title per screen type.
 */
export function getDefaultTitle(type: ScreenType): string {
  const titles: Record<ScreenType, string> = {
    title: 'Welcome',
    content: 'New Content Screen',
    slide: 'New Slide',
    imageText: 'Image & Text Lesson',
    video: 'Video Lesson',
    accordion: 'Expandable Sections',
    tabs: 'Tabbed Content',
    flipCards: 'Flip Cards',
    processSteps: 'Process Steps',
    timeline: 'Timeline',
    clickReveal: 'Click & Reveal',
    hotspot: 'Interactive Diagram',
    checklist: 'Checklist',
    scenario: 'Scenario',
    branchingChoice: 'Choose Your Path',
    knowledgeCheck: 'Knowledge Check',
    finalQuiz: 'Final Assessment',
    summary: 'Summary',
    acknowledgment: 'Course Complete',
  };
  return titles[type] || 'New Screen';
}
