import { v4 as uuid } from 'uuid';
import type { CourseProject } from '@/models/types';
import { DEFAULT_THEME, DEFAULT_QUIZ_SETTINGS, DEFAULT_TRACKING_SETTINGS } from '@/models/types';

export function createDemoCourse(): CourseProject {
  return {
    id: uuid(),
    title: 'Workplace Safety Fundamentals',
    description: 'An introductory course covering essential workplace safety practices including hazard identification, PPE usage, and emergency procedures.',
    version: '1.0',
    theme: {
      ...DEFAULT_THEME,
      id: uuid(),
      primaryColor: '#1e40af',
      secondaryColor: '#059669',
      fontFamily: 'Inter, system-ui, sans-serif',
    },
    assets: [],
    screens: [
      // --- Screen 1: Title ---
      {
        id: uuid(),
        title: 'Welcome to Workplace Safety',
        type: 'title',
        blocks: [
          {
            id: uuid(),
            type: 'paragraph',
            data: { text: 'This course will provide you with the foundational knowledge needed to maintain a safe working environment. By the end, you will be able to identify common hazards, select appropriate PPE, and respond effectively to emergencies.' },
          },
          {
            id: uuid(),
            type: 'image',
            data: {
              url: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=800&h=400&fit=crop',
              altText: 'Construction workers wearing safety gear on a worksite',
              position: 'center',
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'info',
              title: 'Estimated Duration',
              text: 'This course takes approximately 20 minutes to complete. A score of 80% or higher is required on the final assessment.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // --- Screen 2: Content - Hazard Identification ---
      {
        id: uuid(),
        title: 'Identifying Workplace Hazards',
        type: 'content',
        blocks: [
          {
            id: uuid(),
            type: 'heading',
            data: { level: 2, text: 'The 5 Categories of Workplace Hazards' },
          },
          {
            id: uuid(),
            type: 'paragraph',
            data: { text: 'Understanding the types of hazards present in your work environment is the first step toward prevention. Hazards can be classified into five primary categories:' },
          },
          {
            id: uuid(),
            type: 'cards',
            data: {
              items: [
                { front: 'Physical Hazards', back: 'Noise, radiation, extreme temperatures, and ergonomic strain. These affect the body directly through environmental exposure.' },
                { front: 'Chemical Hazards', back: 'Solvents, cleaning agents, fumes, and dust. Exposure can occur through inhalation, skin contact, or ingestion.' },
                { front: 'Biological Hazards', back: 'Bacteria, viruses, mold, and animal waste. Common in healthcare, agriculture, and laboratory settings.' },
                { front: 'Ergonomic Hazards', back: 'Repetitive motion, poor posture, heavy lifting. These lead to musculoskeletal disorders over time.' },
                { front: 'Psychological Hazards', back: 'Workplace stress, bullying, excessive workload. These impact mental health and can contribute to physical illness.' },
              ],
            },
          },
          {
            id: uuid(),
            type: 'image',
            data: {
              url: 'https://images.unsplash.com/photo-1581092160562-40aa08e78837?w=800&h=400&fit=crop',
              altText: 'Hazard warning signs in an industrial facility',
              position: 'center',
            },
          },
          {
            id: uuid(),
            type: 'warning',
            data: {
              variant: 'important',
              title: 'Remember',
              text: 'If you identify a hazard that poses immediate danger, stop work immediately and report it to your supervisor. Never attempt to fix structural or electrical hazards on your own.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // --- Screen 3: Content - PPE ---
      {
        id: uuid(),
        title: 'Personal Protective Equipment (PPE)',
        type: 'content',
        blocks: [
          {
            id: uuid(),
            type: 'heading',
            data: { level: 2, text: 'Selecting the Right PPE' },
          },
          {
            id: uuid(),
            type: 'paragraph',
            data: { text: 'Personal Protective Equipment (PPE) is your last line of defense against workplace hazards. Selecting the right equipment depends on the specific risks in your work area.' },
          },
          {
            id: uuid(),
            type: 'image',
            data: {
              url: 'https://images.unsplash.com/photo-1590479773265-7464e5d48118?w=800&h=400&fit=crop',
              altText: 'Safety equipment including hard hat, goggles, gloves, and ear protection',
              position: 'center',
            },
          },
          {
            id: uuid(),
            type: 'accordion',
            data: {
              items: [
                { title: 'Head Protection', content: 'Hard hats protect against falling objects and electrical hazards. Class E (electrical) helmets provide protection up to 20,000 volts. Always inspect for cracks before use and replace after any significant impact.' },
                { title: 'Eye & Face Protection', content: 'Safety glasses, goggles, and face shields. Choose based on hazard type: impact-rated for flying debris, chemical splash goggles for liquids, welding helmets for arc flash. Must meet ANSI Z87.1 standards.' },
                { title: 'Hearing Protection', content: 'Required when noise levels exceed 85 dB over an 8-hour period. Options include disposable foam plugs (NRR 29-33), reusable plugs, and over-ear muffs. Consider communication needs when selecting.' },
                { title: 'Hand Protection', content: 'Glove selection depends on hazard: cut-resistant for sharp materials, chemical-resistant (nitrile, neoprene) for substances, insulated for electrical work. Check glove ratings and replace when damaged.' },
                { title: 'Respiratory Protection', content: 'N95 masks for particulates, half-face respirators for vapors, full-face for combined hazards. Requires medical clearance and fit testing. Always check seal before entering hazardous areas.' },
              ],
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'tip',
              title: 'Pro Tip',
              text: 'Create a PPE matrix for your work area that maps each task to required equipment. Post it visibly near the entrance. This helps new team members quickly identify what they need.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // --- Screen 4: Process Steps ---
      {
        id: uuid(),
        title: 'Emergency Response Procedure',
        type: 'content',
        blocks: [
          {
            id: uuid(),
            type: 'heading',
            data: { level: 2, text: 'What To Do In An Emergency' },
          },
          {
            id: uuid(),
            type: 'paragraph',
            data: { text: 'When an emergency occurs, following the correct procedure can save lives. Memorize these steps and practice them regularly during drills.' },
          },
          {
            id: uuid(),
            type: 'steps',
            data: {
              items: [
                { title: 'Assess the Situation', description: 'Quickly evaluate the danger. Is it safe for you to act? Identify the type of emergency (fire, chemical spill, injury, structural) before proceeding.' },
                { title: 'Alert Others', description: 'Activate the nearest alarm, call emergency services (911), and notify your supervisor. Provide your location, the nature of the emergency, and number of people affected.' },
                { title: 'Evacuate if Necessary', description: 'Follow your designated evacuation route. Do not use elevators. Assist colleagues with mobility challenges. Move to the assembly point.' },
                { title: 'Administer First Aid', description: 'If trained and safe to do so, provide basic first aid. Control bleeding with direct pressure, begin CPR if needed, use AED if available.' },
                { title: 'Account for Personnel', description: 'Report to your assembly point leader. Confirm all team members are present. Report any missing persons to emergency responders immediately.' },
              ],
            },
          },
          {
            id: uuid(),
            type: 'image',
            data: {
              url: 'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=800&h=350&fit=crop',
              altText: 'Emergency evacuation route sign in a hallway',
              position: 'center',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // --- Screen 5: Interactive Tabs ---
      {
        id: uuid(),
        title: 'Know Your Safety Signs',
        type: 'content',
        blocks: [
          {
            id: uuid(),
            type: 'heading',
            data: { level: 2, text: 'Safety Sign Categories' },
          },
          {
            id: uuid(),
            type: 'paragraph',
            data: { text: 'Safety signs communicate hazards, mandatory actions, and safe conditions through standardized colors and shapes. You must recognize all four categories.' },
          },
          {
            id: uuid(),
            type: 'tabs',
            data: {
              items: [
                { label: 'Prohibition (Red)', content: 'Red circle with diagonal line. These signs tell you what NOT to do — no smoking, no entry, no open flames. Ignoring prohibition signs can result in immediate disciplinary action.' },
                { label: 'Warning (Yellow)', content: 'Yellow triangle with black symbol. These alert you to potential hazards — chemical storage, electrical danger, slippery surface. Proceed with caution and apply appropriate controls.' },
                { label: 'Mandatory (Blue)', content: 'Blue circle with white symbol. These tell you what you MUST do — wear hard hat, use eye protection, wash hands. Compliance is required before entering the area.' },
                { label: 'Safe Condition (Green)', content: 'Green rectangle with white symbol. These indicate safety equipment and exits — first aid station, emergency exit, assembly point. Know the locations of all green signs in your area.' },
              ],
            },
          },
          {
            id: uuid(),
            type: 'note',
            data: {
              variant: 'note',
              title: 'International Standards',
              text: 'Safety sign colors and shapes follow ISO 7010 standards used across most countries. If you travel between sites internationally, these signs will remain consistent.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // --- Screen 6: Summary with table ---
      {
        id: uuid(),
        title: 'Summary & Key Takeaways',
        type: 'summary',
        blocks: [
          {
            id: uuid(),
            type: 'heading',
            data: { level: 2, text: 'What You Have Learned' },
          },
          {
            id: uuid(),
            type: 'bulletList',
            data: {
              items: [
                'How to identify the 5 categories of workplace hazards',
                'How to select appropriate PPE for different risk types',
                'The 5-step emergency response procedure',
                'How to read and respond to safety signage',
                'Your responsibility to report hazards immediately',
              ],
            },
          },
          {
            id: uuid(),
            type: 'table',
            data: {
              headers: ['Hazard Type', 'Example', 'Primary PPE'],
              rows: [
                ['Physical', 'Loud machinery (>85 dB)', 'Ear muffs / plugs'],
                ['Chemical', 'Solvent vapors', 'Respirator + gloves'],
                ['Biological', 'Blood-borne pathogens', 'Gloves + face shield'],
                ['Ergonomic', 'Repetitive lifting', 'Back brace + training'],
                ['Psychological', 'Excessive workload', 'Reporting + EAP'],
              ],
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'info',
              title: 'Next Steps',
              text: 'Complete the assessment on the next screen to earn your certificate. You need 80% to pass. You may retake the assessment up to 3 times.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // --- Screen 7: Quiz ---
      {
        id: uuid(),
        title: 'Final Assessment',
        type: 'finalQuiz',
        blocks: [
          {
            id: uuid(),
            type: 'heading',
            data: { level: 2, text: 'Test Your Knowledge' },
          },
          {
            id: uuid(),
            type: 'paragraph',
            data: { text: 'Answer the following questions to demonstrate your understanding of workplace safety fundamentals. You need 80% (4/5) to pass.' },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [
          {
            id: uuid(),
            type: 'multipleChoice',
            text: 'Which color indicates a MANDATORY action on safety signage?',
            options: [
              { id: uuid(), text: 'Red', isCorrect: false },
              { id: uuid(), text: 'Yellow', isCorrect: false },
              { id: uuid(), text: 'Blue', isCorrect: true },
              { id: uuid(), text: 'Green', isCorrect: false },
            ],
            feedbackCorrect: 'Correct! Blue circles indicate mandatory actions like wearing PPE.',
            feedbackIncorrect: 'Blue circles indicate mandatory actions. Red = prohibition, Yellow = warning, Green = safe condition.',
            points: 1,
            required: true,
          },
          {
            id: uuid(),
            type: 'multipleChoice',
            text: 'What is the FIRST step in the emergency response procedure?',
            options: [
              { id: uuid(), text: 'Call 911', isCorrect: false },
              { id: uuid(), text: 'Evacuate the building', isCorrect: false },
              { id: uuid(), text: 'Assess the situation', isCorrect: true },
              { id: uuid(), text: 'Administer first aid', isCorrect: false },
            ],
            feedbackCorrect: 'Correct! Always assess the situation first to determine if it is safe to act.',
            feedbackIncorrect: 'The first step is always to assess the situation before taking action.',
            points: 1,
            required: true,
          },
          {
            id: uuid(),
            type: 'multipleChoice',
            text: 'At what noise level is hearing protection required over an 8-hour shift?',
            options: [
              { id: uuid(), text: '65 dB', isCorrect: false },
              { id: uuid(), text: '75 dB', isCorrect: false },
              { id: uuid(), text: '85 dB', isCorrect: true },
              { id: uuid(), text: '95 dB', isCorrect: false },
            ],
            feedbackCorrect: 'Correct! 85 dB over 8 hours is the threshold for mandatory hearing protection.',
            feedbackIncorrect: 'Hearing protection is required when noise exceeds 85 dB over an 8-hour period.',
            points: 1,
            required: true,
          },
          {
            id: uuid(),
            type: 'multipleChoice',
            text: 'Which of these is classified as a BIOLOGICAL hazard?',
            options: [
              { id: uuid(), text: 'Loud machinery', isCorrect: false },
              { id: uuid(), text: 'Cleaning solvents', isCorrect: false },
              { id: uuid(), text: 'Mold spores', isCorrect: true },
              { id: uuid(), text: 'Poor lighting', isCorrect: false },
            ],
            feedbackCorrect: 'Correct! Mold is a biological hazard alongside bacteria, viruses, and other living organisms.',
            feedbackIncorrect: 'Mold spores are biological hazards. Machinery = physical, solvents = chemical, lighting = physical.',
            points: 1,
            required: true,
          },
          {
            id: uuid(),
            type: 'trueFalse',
            text: 'You should always attempt to fix electrical hazards yourself before reporting them.',
            options: [
              { id: uuid(), text: 'True', isCorrect: false },
              { id: uuid(), text: 'False', isCorrect: true },
            ],
            feedbackCorrect: 'Correct! Never attempt to fix electrical or structural hazards yourself — report immediately.',
            feedbackIncorrect: 'False. Never attempt to fix electrical or structural hazards yourself.',
            points: 1,
            required: true,
          },
        ],
      },
    ],
    quizSettings: {
      ...DEFAULT_QUIZ_SETTINGS,
      passScore: 80,
      maxAttempts: 3,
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
