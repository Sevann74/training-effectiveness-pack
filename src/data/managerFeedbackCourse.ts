import { v4 as uuid } from 'uuid';
import type { CourseProject } from '@/models/types';
import { DEFAULT_THEME, DEFAULT_QUIZ_SETTINGS, DEFAULT_TRACKING_SETTINGS } from '@/models/types';

// Northbeam — fictional leadership development brand
// Logo: SVG mark + wordmark, embedded as data URL so the course is self-contained.
const NORTHBEAM_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 56">
  <g>
    <rect x="2" y="8" width="40" height="40" rx="10" fill="#0e7490"/>
    <path d="M13 39 L13 17 L31 39 L31 17" stroke="white" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="35" cy="14" r="4" fill="#f59e0b"/>
  </g>
  <text x="52" y="36" font-family="Inter, system-ui, sans-serif" font-size="22" font-weight="800" fill="#0f172a" letter-spacing="-0.5">Northbeam</text>
</svg>`;

const LOGO_DATA_URL = `data:image/svg+xml;utf8,${encodeURIComponent(NORTHBEAM_LOGO_SVG)}`;

// High-resolution professional Unsplash photos (CDN, free to use)
const IMG = {
  hero: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=1920&h=1080&fit=crop&q=80',
  meeting: 'https://images.unsplash.com/photo-1552664730-d307ca884978?w=1600&h=900&fit=crop&q=80',
  oneOnOne: 'https://images.unsplash.com/photo-1600880292203-757bb62b4baf?w=1600&h=900&fit=crop&q=80',
  listening: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=1600&h=900&fit=crop&q=80',
  coaching: 'https://images.unsplash.com/photo-1556761175-b413da4baf72?w=1600&h=900&fit=crop&q=80',
  notebook: 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=1600&h=900&fit=crop&q=80',
  collaboration: 'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?w=1600&h=900&fit=crop&q=80',
  difficult: 'https://images.unsplash.com/photo-1521737852567-6949f3f9f2b5?w=1600&h=900&fit=crop&q=80',
  success: 'https://images.unsplash.com/photo-1521791136064-7986c2920216?w=1600&h=900&fit=crop&q=80',
  certificate: 'https://images.unsplash.com/photo-1531545514256-b1400bc00f31?w=1600&h=900&fit=crop&q=80',
  signs: 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=1600&h=900&fit=crop&q=80',
};

export function createManagerFeedbackCourse(): CourseProject {
  return {
    id: uuid(),
    title: 'Manager Feedback & Coaching',
    description: 'Build the skills to deliver clear, fair, and growth-focused feedback. Learn the SBI and GROW models, navigate difficult conversations, and create a culture where coaching becomes a daily habit.',
    version: '1.0',
    theme: {
      ...DEFAULT_THEME,
      id: uuid(),
      name: 'Northbeam',
      logoUrl: LOGO_DATA_URL,
      primaryColor: '#0e7490', // Teal — growth, calm, professional
      secondaryColor: '#1e293b', // Slate — corporate trust
      accentColor: '#f59e0b', // Amber — energy, action
      fontFamily: 'Inter, system-ui, sans-serif',
      buttonStyle: 'rounded',
      coverStyle: 'image',
    },
    assets: [],
    screens: [
      // ============================================================
      // 1. TITLE SCREEN — Magazine-style split hero
      // ============================================================
      {
        id: uuid(),
        title: 'Giving Feedback That Drives Growth',
        type: 'title',
        background: {
          type: 'image',
          imageUrl: IMG.hero,
        },
        cover: {
          variant: 'split-hero',
          eyebrow: 'NEW MANAGER ESSENTIALS',
          metaChips: ['20–30 minutes', 'Interactive Course'],
          objectivesTitle: "In This Course, You'll Learn:",
          objectives: [
            'When and how to give feedback',
            'Using proven feedback frameworks',
            'Handling tough conversations',
            'Encouraging growth and action',
          ],
          ctaLabel: 'Start Course',
          quote: "Great feedback isn't about pointing out mistakes.",
          quoteHighlight: "It's about unlocking potential.",
          accentColor: '#d4a14a',
        },
        blocks: [
          {
            id: uuid(),
            type: 'paragraph',
            data: {
              text: "Effective feedback helps your team grow, builds trust, and drives results. In this course, you'll learn how to give feedback that inspires improvement and strengthens relationships.",
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 2. COURSE OVERVIEW
      // ============================================================
      {
        id: uuid(),
        title: 'What You Will Learn',
        type: 'content',
        background: {
          type: 'gradient',
          gradientFrom: '#0e7490',
          gradientTo: '#0f766e',
          textColor: 'light',
          layout: 'banner',
        },
        blocks: [
          {
            id: uuid(),
            type: 'heading',
            data: { level: 2, text: 'Your Learning Journey' },
          },
          {
            id: uuid(),
            type: 'paragraph',
            data: {
              text: 'Feedback is the single most powerful lever a manager has — yet most leaders rate it as their least confident skill. This course gives you the frameworks, language, and mindset to turn feedback into a strength.',
            },
          },
          {
            id: uuid(),
            type: 'image',
            data: {
              url: IMG.meeting,
              altText: 'Diverse team collaborating in a modern office',
              width: 'wide',
              align: 'center',
              caption: 'Great managers create teams where honest conversations are the norm — not the exception.',
            },
          },
          {
            id: uuid(),
            type: 'heading',
            data: { level: 3, text: 'By the end of this course you will:' },
          },
          {
            id: uuid(),
            type: 'bulletList',
            data: {
              items: [
                'Deliver feedback that is specific, timely, and actionable — using the SBI model',
                'Run coaching conversations that unlock ownership using the GROW framework',
                'Recognize and avoid the four most common feedback mistakes',
                'Practice active listening techniques that build trust',
                'Build a team culture where feedback flows in every direction',
              ],
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'info',
              title: 'How to use this course',
              text: 'Estimated time: 30 minutes. You can pause and return anytime — your progress is automatically saved. A score of 80% on the final assessment is required for completion.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 3. WHY FEEDBACK MATTERS
      // ============================================================
      {
        id: uuid(),
        title: 'Why Feedback Matters',
        type: 'content',
        blocks: [
          {
            id: uuid(),
            type: 'heading',
            data: { level: 2, text: 'The Business Case for Feedback' },
          },
          {
            id: uuid(),
            type: 'paragraph',
            data: {
              text: 'Feedback is not a "soft skill" — it is a performance multiplier. Teams led by managers who give regular, high-quality feedback consistently outperform their peers on every measure that matters: productivity, retention, engagement, and innovation.',
            },
          },
          {
            id: uuid(),
            type: 'image',
            data: {
              url: IMG.oneOnOne,
              altText: 'Manager and employee in a one-on-one conversation',
              width: 'wide',
              align: 'center',
            },
          },
          {
            id: uuid(),
            type: 'heading',
            data: { level: 3, text: 'What the research tells us' },
          },
          {
            id: uuid(),
            type: 'bulletList',
            data: {
              items: [
                'Employees who receive weekly feedback are 3.6× more engaged than those who do not (Gallup).',
                '69% of employees say they would work harder if they felt their efforts were better recognized.',
                'Teams with high-quality feedback culture have 14.9% lower turnover (Officevibe).',
                'Only 26% of employees strongly agree that the feedback they receive helps them do better work — a massive opportunity for leaders.',
              ],
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'tip',
              title: 'The 4-to-1 ratio',
              text: 'High-performing teams average four pieces of positive, reinforcing feedback for every piece of redirecting feedback. This is not about being soft — it is about earning the trust required for hard conversations to land.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 4. THE FEEDBACK MINDSET — Flip Cards
      // ============================================================
      {
        id: uuid(),
        title: 'The Feedback Mindset',
        type: 'content',
        blocks: [
          {
            id: uuid(),
            type: 'heading',
            data: { level: 2, text: 'Four Shifts That Change Everything' },
          },
          {
            id: uuid(),
            type: 'paragraph',
            data: {
              text: 'Before we cover any model or technique, you need to start from the right mindset. These four shifts separate managers who avoid feedback from those who give it well. Click each card to reveal the principle.',
            },
          },
          {
            id: uuid(),
            type: 'cards',
            data: {
              items: [
                {
                  front: 'Growth, not judgment',
                  back: 'Feedback is information about behavior, not a verdict on identity. Frame it as: "Here is what I noticed — what do you make of it?" rather than "You are too aggressive."',
                },
                {
                  front: 'Specific, not vague',
                  back: 'Replace "Great job" with what made it great. Replace "Be more strategic" with the exact moment you wanted them to step back. Specificity is respect.',
                },
                {
                  front: 'Timely, not delayed',
                  back: 'Feedback delivered within 24-48 hours has the highest impact. Saving it for the annual review is the #1 reason feedback feels unfair when it finally lands.',
                },
                {
                  front: 'Two-way, not one-way',
                  back: 'You may be missing context. Always invite the other side: "What is your read on this?" The best feedback conversations leave both people with new information.',
                },
              ],
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 5. TYPES OF FEEDBACK — Tabs (gated: all-revealed)
      // ============================================================
      {
        id: uuid(),
        title: 'Four Types of Feedback',
        type: 'content',
        gating: {
          enabled: true,
          type: 'all-revealed',
          message: 'Explore all four feedback types to continue',
        },
        blocks: [
          {
            id: uuid(),
            type: 'heading',
            data: { level: 2, text: 'Know Which Feedback to Give' },
          },
          {
            id: uuid(),
            type: 'paragraph',
            data: {
              text: 'Not all feedback is the same. Each type has a different purpose, tone, and timing. Click each tab to see when to use it.',
            },
          },
          {
            id: uuid(),
            type: 'tabs',
            data: {
              items: [
                {
                  label: 'Reinforcing',
                  content: 'Reinforcing feedback recognizes behavior you want to see continue. It is specific and connects the behavior to its impact. Example: "When you summarized the client\'s objections back to them in that meeting, it shifted the whole tone — they felt heard and we landed the deal. Keep doing that."',
                },
                {
                  label: 'Redirecting',
                  content: 'Redirecting feedback corrects behavior that is creating a problem. It is direct, fact-based, and forward-looking. Example: "In the standup yesterday, the team was waiting on your status for 6 minutes. Going forward I need you to come prepared or send updates async by 9am."',
                },
                {
                  label: 'Coaching',
                  content: 'Coaching feedback helps someone solve their own problem. You ask more than you tell. Example: "You said the deadline felt impossible. What would you do differently if you had to start that project over today?" Coaching builds skill and ownership.',
                },
                {
                  label: 'Developmental',
                  content: 'Developmental feedback connects today\'s work to long-term career growth. Example: "If you want to lead your own team in 18 months, the next skill you need to build is influencing without authority. Here is a project where you could practice that."',
                },
              ],
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'note',
              title: 'A common mistake',
              text: 'Many managers default to redirecting feedback when reinforcing or coaching would be more effective. Ask yourself: "What does this person need from me right now — correction, recognition, a thinking partner, or career direction?"',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 6. THE SBI MODEL — Process Steps
      // ============================================================
      {
        id: uuid(),
        title: 'The SBI Model',
        type: 'content',
        blocks: [
          {
            id: uuid(),
            type: 'heading',
            data: { level: 2, text: 'A Simple Framework: Situation → Behavior → Impact' },
          },
          {
            id: uuid(),
            type: 'paragraph',
            data: {
              text: 'Developed by the Center for Creative Leadership, SBI is the most widely-used feedback model in modern organizations because it is simple, fact-based, and removes interpretation. Follow these four steps every time.',
            },
          },
          {
            id: uuid(),
            type: 'image',
            data: {
              url: IMG.notebook,
              altText: 'Notebook and pen on a desk during a planning session',
              width: 'wide',
              align: 'center',
            },
          },
          {
            id: uuid(),
            type: 'steps',
            data: {
              items: [
                {
                  title: 'Situation',
                  description: 'Pinpoint the specific moment. "In yesterday\'s 2pm product review..." not "Sometimes in meetings...". Vague time = vague feedback.',
                },
                {
                  title: 'Behavior',
                  description: 'Describe only what was observable. "You interrupted Maya twice and finished her sentence once." Stay away from intent, character, or interpretation.',
                },
                {
                  title: 'Impact',
                  description: 'Share the consequence — on you, the team, the work, or the customer. "The result was that Maya stopped contributing for the rest of the meeting and we lost her input on the timeline."',
                },
                {
                  title: 'Inquiry',
                  description: 'Invite their perspective. "What is your view of what happened?" or "What were you thinking in that moment?" This is the step most managers skip — and the one that builds trust.',
                },
              ],
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'tip',
              title: 'Pro tip: stay in the facts',
              text: 'If you find yourself saying "you always" or "you never" — stop. Those words signal you have left observation and entered judgment. Go back to a single, specific situation.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 7. SBI IN ACTION — Example dialogue
      // ============================================================
      {
        id: uuid(),
        title: 'SBI in Action',
        type: 'content',
        blocks: [
          {
            id: uuid(),
            type: 'heading',
            data: { level: 2, text: 'Hearing the Difference' },
          },
          {
            id: uuid(),
            type: 'paragraph',
            data: {
              text: 'Same situation, two different managers. Notice how the SBI version stays factual and invites a real conversation, while the vague version puts the other person on the defensive.',
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'important',
              title: '✗ Vague & character-based',
              text: '"Hey, I have been meaning to talk to you. You are coming across as kind of negative in meetings lately. People are noticing. You really need to work on your attitude."',
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'tip',
              title: '✓ Specific & SBI-based',
              text: '"In yesterday\'s roadmap meeting (Situation), when Priya proposed the Q3 plan you said \'that will never work\' three times before she finished (Behavior). The conversation stalled and we did not get to a decision (Impact). What was going on for you in that meeting? (Inquiry)"',
            },
          },
          {
            id: uuid(),
            type: 'heading',
            data: { level: 3, text: 'Why this works' },
          },
          {
            id: uuid(),
            type: 'bulletList',
            data: {
              items: [
                'No labels (negative, attitude) — only observable behavior',
                'A single specific moment — not a pattern that cannot be discussed',
                'Real impact — the actual cost is named',
                'A genuine question at the end — not a rhetorical one',
              ],
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 8. KNOWLEDGE CHECK #1 — Quiz (gated)
      // ============================================================
      {
        id: uuid(),
        title: 'Knowledge Check: Feedback Foundations',
        type: 'knowledgeCheck',
        gating: {
          enabled: true,
          type: 'quiz-passed',
          minScore: 67,
          message: 'Pass this knowledge check to continue',
        },
        blocks: [
          {
            id: uuid(),
            type: 'paragraph',
            data: {
              text: 'A quick check before we move on. You need 2 out of 3 correct to continue.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [
          {
            id: uuid(),
            type: 'multipleChoice',
            text: 'Which of the following is the BEST example of specific, SBI-style feedback?',
            options: [
              { id: uuid(), text: 'You always seem disengaged in our team meetings.', isCorrect: false },
              { id: uuid(), text: 'In Tuesday\'s strategy review, you checked your laptop during three of the four presentations, and presenters told me afterwards they felt unheard.', isCorrect: true },
              { id: uuid(), text: 'I think you need to work on your engagement and presence with the team.', isCorrect: false },
              { id: uuid(), text: 'People are saying you are not really paying attention lately.', isCorrect: false },
            ],
            feedbackCorrect: 'Exactly. It anchors to a specific situation, describes observable behavior, names the impact, and avoids labels like "always" or "disengaged".',
            feedbackIncorrect: 'Look for the option that names a specific situation, describes only observable behavior (not labels like "disengaged"), and states a real impact.',
            remediationText: 'Strong SBI feedback names a single moment, describes what you actually saw or heard, and shares the consequence — without character labels.',
            points: 1,
            required: true,
          },
          {
            id: uuid(),
            type: 'trueFalse',
            text: 'Effective feedback should focus on the person and their character, so they understand who they need to become.',
            options: [
              { id: uuid(), text: 'True', isCorrect: false },
              { id: uuid(), text: 'False', isCorrect: true },
            ],
            feedbackCorrect: 'Correct. Feedback should focus on observable behavior and its impact — not on identity, character, or personality. Character-based feedback triggers defensiveness and rarely changes behavior.',
            feedbackIncorrect: 'Feedback should focus on behavior, not the person. Character-based feedback ("you are too aggressive", "you are not strategic enough") triggers defensiveness and is one of the most common feedback mistakes.',
            points: 1,
            required: true,
          },
          {
            id: uuid(),
            type: 'multipleChoice',
            text: 'Your team member just landed a difficult client. You want them to keep doing what worked. What type of feedback should you give?',
            options: [
              { id: uuid(), text: 'Redirecting feedback', isCorrect: false },
              { id: uuid(), text: 'Reinforcing feedback', isCorrect: true },
              { id: uuid(), text: 'Developmental feedback', isCorrect: false },
              { id: uuid(), text: 'No feedback is needed — success speaks for itself', isCorrect: false },
            ],
            feedbackCorrect: 'Right. Reinforcing feedback recognizes specifically what they did well so they can repeat it. Without it, people often do not know which actions actually worked.',
            feedbackIncorrect: 'When you want behavior to continue, the right tool is reinforcing feedback — and it must be specific. "Great job" without detail does not help anyone repeat the success.',
            points: 1,
            required: true,
          },
        ],
      },

      // ============================================================
      // 9. COACHING: THE GROW MODEL — Accordion (gated all-revealed)
      // ============================================================
      {
        id: uuid(),
        title: 'Coaching Conversations: The GROW Model',
        type: 'content',
        gating: {
          enabled: true,
          type: 'all-revealed',
          message: 'Explore all four GROW stages to continue',
        },
        blocks: [
          {
            id: uuid(),
            type: 'heading',
            data: { level: 2, text: 'From Telling to Asking' },
          },
          {
            id: uuid(),
            type: 'paragraph',
            data: {
              text: 'Feedback gives information. Coaching builds capability. The GROW model — developed by Sir John Whitmore — is a simple structure for any coaching conversation. Use it whenever someone brings you a problem that they could (and should) solve themselves.',
            },
          },
          {
            id: uuid(),
            type: 'image',
            data: {
              url: IMG.coaching,
              altText: 'Two professionals in a coaching conversation',
              width: 'wide',
              align: 'center',
            },
          },
          {
            id: uuid(),
            type: 'accordion',
            data: {
              items: [
                {
                  title: 'G — Goal',
                  content: 'What does success look like? Get crisp on the outcome they actually want — not just the immediate problem. Useful questions: "If we solved this perfectly, what would be different?" • "What does \'better\' look like in three months?" • "Whose buy-in do you need for this to count as a win?"',
                },
                {
                  title: 'R — Reality',
                  content: 'What is happening right now? Help them see the situation clearly without rushing to solutions. Useful questions: "What have you tried so far?" • "What is the data telling you?" • "Who else is affected, and what is their view?" • "What part of this is in your control?"',
                },
                {
                  title: 'O — Options',
                  content: 'What could you try? Generate possibilities before evaluating them. Useful questions: "What are three different approaches you could take?" • "What would you do if there were no constraints?" • "Who has solved something like this before?" • "What is the smallest experiment you could run this week?"',
                },
                {
                  title: 'W — Will',
                  content: 'What will you actually commit to? Move from possibility to action with clear ownership. Useful questions: "Which option are you going to try?" • "What is the first step, and when will you take it?" • "What support do you need from me?" • "How will we know it worked?"',
                },
              ],
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'tip',
              title: 'The discipline of asking',
              text: 'In a true coaching conversation, you should be talking less than 30% of the time. If you find yourself giving advice — pause and ask one more question instead.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 10. ACTIVE LISTENING
      // ============================================================
      {
        id: uuid(),
        title: 'Active Listening',
        type: 'content',
        blocks: [
          {
            id: uuid(),
            type: 'heading',
            data: { level: 2, text: 'The Most Underrated Manager Skill' },
          },
          {
            id: uuid(),
            type: 'image',
            data: {
              url: IMG.listening,
              altText: 'Person listening attentively in conversation',
              width: 'wide',
              align: 'center',
            },
          },
          {
            id: uuid(),
            type: 'paragraph',
            data: {
              text: 'You cannot give good feedback or coaching without first listening well. Most managers think they are good listeners. Most are not. The five mistakes below are the most common — and the easiest to fix once you notice them.',
            },
          },
          {
            id: uuid(),
            type: 'heading',
            data: { level: 3, text: 'Five listening mistakes managers make' },
          },
          {
            id: uuid(),
            type: 'numberedList',
            data: {
              items: [
                'Listening to respond, not to understand. You are mentally drafting your reply while they are still talking. Fix: write down their key word before answering.',
                'Filling silence too quickly. Silence feels uncomfortable but is where the real thinking happens. Fix: count to three before responding.',
                'Solving instead of exploring. They mention a problem and you jump to advice. Fix: ask "tell me more" before offering anything.',
                'Hijacking with your own story. "Oh that reminds me of when I…" — and now the conversation is about you. Fix: stay in their experience until they signal they are done.',
                'Multitasking — even visually. Glancing at your screen, your phone, the window. Fix: close the laptop, put the phone face down, look at them.',
              ],
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'note',
              title: 'A simple test',
              text: 'After your next 1:1, ask yourself: "Could I summarize three things they said in their own words?" If not, you were not really listening.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 11. COMMON MISTAKES — Tabs
      // ============================================================
      {
        id: uuid(),
        title: 'Common Feedback Mistakes',
        type: 'content',
        gating: {
          enabled: true,
          type: 'all-revealed',
          message: 'Review all four mistakes to continue',
        },
        blocks: [
          {
            id: uuid(),
            type: 'heading',
            data: { level: 2, text: 'The Four Traps to Avoid' },
          },
          {
            id: uuid(),
            type: 'paragraph',
            data: {
              text: 'Even well-intentioned managers fall into these traps. Click each tab — chances are you will recognize at least one as a habit you can break.',
            },
          },
          {
            id: uuid(),
            type: 'tabs',
            data: {
              items: [
                {
                  label: 'The feedback sandwich',
                  content: 'Bury redirecting feedback between two pieces of praise. Why it fails: people stop trusting the praise (it is just the bread) and miss the real message in the middle. Better approach: deliver praise and redirection separately, with full attention each.',
                },
                {
                  label: 'Avoiding the hard talk',
                  content: 'You delay difficult feedback hoping the issue resolves itself. It rarely does — and by the time you raise it, the person feels blindsided that you have been thinking this for months. Better approach: name issues within 48 hours, even imperfectly.',
                },
                {
                  label: 'Annual-review-only',
                  content: 'Saving all feedback for formal reviews. By the time it arrives it is stale, surprising, and feels like a verdict. Better approach: weekly micro-feedback in your 1:1s. The annual review should contain zero surprises.',
                },
                {
                  label: 'Generic praise',
                  content: '"Great job" • "Nice work" • "Awesome." These feel good for a moment but teach nothing. The receiver does not know what to repeat. Better approach: name the specific behavior and its impact, every time.',
                },
              ],
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'warning',
              title: 'Self-check',
              text: 'Which of these four mistakes do you fall into most often? That is the single highest-leverage thing you can change this month.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 12. SCENARIO PRACTICE
      // ============================================================
      {
        id: uuid(),
        title: 'Scenario: Your Turn',
        type: 'content',
        blocks: [
          {
            id: uuid(),
            type: 'heading',
            data: { level: 2, text: 'Putting It Together' },
          },
          {
            id: uuid(),
            type: 'image',
            data: {
              url: IMG.difficult,
              altText: 'Two colleagues having a serious conversation',
              width: 'wide',
              align: 'center',
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'note',
              title: 'The situation',
              text: 'Sam, a senior engineer on your team, has been missing his weekly status updates for the last three weeks. The rest of the team has had to chase him for information twice. In yesterday\'s sprint review, when asked about a delay, he said "well, no one told me it was a priority." You need to address this.',
            },
          },
          {
            id: uuid(),
            type: 'heading',
            data: { level: 3, text: 'A weak approach (avoid)' },
          },
          {
            id: uuid(),
            type: 'paragraph',
            data: {
              text: '"Sam, you really need to step up. The team is losing patience and frankly, so am I. I need you to be more accountable."',
            },
          },
          {
            id: uuid(),
            type: 'heading',
            data: { level: 3, text: 'A strong approach (try this)' },
          },
          {
            id: uuid(),
            type: 'paragraph',
            data: {
              text: '"Sam — I want to talk about the status updates. For the last three Mondays, your update has been late by Tuesday afternoon (Situation/Behavior). The team has been chasing you for the data, and yesterday in sprint review the delay reading came across as a surprise to leadership (Impact). Help me understand what is going on (Inquiry)."',
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'tip',
              title: 'Then move to coaching',
              text: 'Once Sam shares his side, switch to GROW: "What does a sustainable update rhythm look like for you? (Goal) What is getting in the way right now? (Reality) What could we change about the process? (Options) What will you commit to before next Monday? (Will)"',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 13. SUMMARY
      // ============================================================
      {
        id: uuid(),
        title: 'Summary & Quick Reference',
        type: 'summary',
        blocks: [
          {
            id: uuid(),
            type: 'heading',
            data: { level: 2, text: 'You Now Have the Tools to:' },
          },
          {
            id: uuid(),
            type: 'bulletList',
            data: {
              items: [
                'Choose the right type of feedback for the moment — reinforcing, redirecting, coaching, or developmental',
                'Deliver feedback that is specific and observable using the SBI model',
                'Run coaching conversations using GROW that build ownership instead of dependency',
                'Listen actively without rushing to solutions or hijacking the conversation',
                'Recognize and break the four most common feedback habits that erode trust',
              ],
            },
          },
          {
            id: uuid(),
            type: 'heading',
            data: { level: 3, text: 'Your two-model cheat sheet' },
          },
          {
            id: uuid(),
            type: 'table',
            data: {
              headers: ['Use', 'Model', 'Best for'],
              rows: [
                ['Giving feedback', 'SBI — Situation, Behavior, Impact, Inquiry', 'Recognizing or correcting a specific behavior'],
                ['Coaching someone', 'GROW — Goal, Reality, Options, Will', 'Helping them solve their own problem'],
                ['Daily 1:1', 'Both — feedback first, then coaching', 'Weekly rhythm of continuous development'],
                ['Difficult conversation', 'SBI then GROW', 'Address the issue, then partner on the path forward'],
              ],
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'tip',
              title: 'One thing to do this week',
              text: 'Pick ONE person on your team. Give them one piece of specific reinforcing feedback using SBI in your next 1:1. That single conversation will teach you more than the entire course.',
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'info',
              title: 'Ready for the assessment?',
              text: 'The final assessment has 5 questions. You need 80% to earn your completion certificate. You have up to 3 attempts.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [],
      },

      // ============================================================
      // 14. FINAL ASSESSMENT
      // ============================================================
      {
        id: uuid(),
        title: 'Final Assessment',
        type: 'finalQuiz',
        gating: {
          enabled: true,
          type: 'quiz-passed',
          minScore: 80,
          message: 'Pass the final assessment to complete the course',
        },
        blocks: [
          {
            id: uuid(),
            type: 'paragraph',
            data: {
              text: 'Five questions. You need 4 out of 5 (80%) to pass. Take your time — you have up to 3 attempts.',
            },
          },
        ],
        branchingRules: [],
        completionRequired: true,
        quizQuestions: [
          {
            id: uuid(),
            type: 'multipleChoice',
            text: 'Which step of the SBI model do most managers skip — and which builds the most trust?',
            options: [
              { id: uuid(), text: 'Situation', isCorrect: false },
              { id: uuid(), text: 'Behavior', isCorrect: false },
              { id: uuid(), text: 'Impact', isCorrect: false },
              { id: uuid(), text: 'Inquiry', isCorrect: true },
            ],
            feedbackCorrect: 'Exactly. Inquiry — genuinely asking for the other person\'s perspective — is the step most managers skip. Without it, SBI becomes a one-way verdict instead of a real conversation.',
            feedbackIncorrect: 'The step most often skipped is the one that turns feedback into a conversation. Think about which step invites the other person to speak.',
            remediationText: 'After Situation, Behavior, and Impact, the fourth step asks for the other person\'s view. That is what builds trust.',
            points: 1,
            required: true,
          },
          {
            id: uuid(),
            type: 'multipleChoice',
            text: 'A team member brings you a problem they have already thought about. You have ten minutes. What is your best move?',
            options: [
              { id: uuid(), text: 'Quickly tell them what you would do — it saves everyone time', isCorrect: false },
              { id: uuid(), text: 'Run a short GROW conversation — focus on Reality and Options', isCorrect: true },
              { id: uuid(), text: 'Schedule a longer meeting next week to discuss properly', isCorrect: false },
              { id: uuid(), text: 'Send them links to relevant articles and ask them to come back with a plan', isCorrect: false },
            ],
            feedbackCorrect: 'Right. Even a short GROW conversation builds their capability and ownership. Asking "What have you tried? What else could you try? What will you commit to?" takes minutes and is far more developmental than telling them the answer.',
            feedbackIncorrect: 'The most developmental move is to coach — not to give the answer or defer the conversation. Even a brief GROW dialogue ("What have you tried? What else could you try?") is more powerful than advice.',
            remediationText: 'Coaching uses questions, not answers. The GROW model works even in a 10-minute conversation.',
            points: 1,
            required: true,
          },
          {
            id: uuid(),
            type: 'trueFalse',
            text: 'In a true coaching conversation, the manager should be doing most of the talking — that is how learning is transferred.',
            options: [
              { id: uuid(), text: 'True', isCorrect: false },
              { id: uuid(), text: 'False', isCorrect: true },
            ],
            feedbackCorrect: 'Correct. In a real coaching conversation, the manager talks less than 30% of the time. Coaching builds capability through the other person\'s thinking — not yours.',
            feedbackIncorrect: 'In a coaching conversation the manager should talk less than 30% of the time. Coaching builds capability through the other person\'s thinking, not yours. If you are doing most of the talking, you are advising — not coaching.',
            points: 1,
            required: true,
          },
          {
            id: uuid(),
            type: 'multipleChoice',
            text: 'Which of these is the LEAST effective form of feedback?',
            options: [
              { id: uuid(), text: 'Specific reinforcing feedback delivered the same day', isCorrect: false },
              { id: uuid(), text: 'A redirecting conversation using SBI within 48 hours', isCorrect: false },
              { id: uuid(), text: 'A "feedback sandwich" wrapping criticism in two pieces of praise', isCorrect: true },
              { id: uuid(), text: 'A coaching question that invites them to find their own solution', isCorrect: false },
            ],
            feedbackCorrect: 'Right. The feedback sandwich erodes trust over time — people learn to brace for the criticism in the middle and stop trusting the praise on the outside. Deliver each type of feedback separately and clearly.',
            feedbackIncorrect: 'Look for the option that hides redirecting feedback inside two pieces of praise. While well-intentioned, it teaches people to distrust praise and miss the real message.',
            points: 1,
            required: true,
          },
          {
            id: uuid(),
            type: 'multipleChoice',
            text: 'Your direct report says: "I do not think I will hit the deadline." What is the most coaching-aligned response?',
            options: [
              { id: uuid(), text: '"Do not worry — we will figure it out together. I will help you push through."', isCorrect: false },
              { id: uuid(), text: '"What part of this is in your control right now, and what is the smallest next step you could take this week?"', isCorrect: true },
              { id: uuid(), text: '"That is not great — what happened? You had plenty of time."', isCorrect: false },
              { id: uuid(), text: '"OK, I will move the deadline. Just let me know what you need."', isCorrect: false },
            ],
            feedbackCorrect: 'Excellent. This response uses GROW (Reality + Options + Will) and keeps ownership with the team member. It builds capability and surfaces a concrete action — without rescuing or blaming.',
            feedbackIncorrect: 'A coaching response uses questions, keeps ownership with the team member, and surfaces a concrete next step — without rescuing them or assigning blame. Look for the option that does that.',
            remediationText: 'The strongest coaching responses ask about reality and options, then move to a small commitment.',
            points: 1,
            required: true,
          },
        ],
      },

      // ============================================================
      // 15. CERTIFICATE / ACKNOWLEDGMENT
      // ============================================================
      {
        id: uuid(),
        title: 'Course Complete',
        type: 'acknowledgment',
        blocks: [
          {
            id: uuid(),
            type: 'paragraph',
            data: {
              text: 'You have completed Manager Feedback & Coaching. The frameworks are simple — the practice is what makes them powerful.',
            },
          },
          {
            id: uuid(),
            type: 'image',
            data: {
              url: IMG.certificate,
              altText: 'Hands raised in celebration',
              width: 'wide',
              align: 'center',
            },
          },
          {
            id: uuid(),
            type: 'heading',
            data: { level: 3, text: 'Your next 30 days' },
          },
          {
            id: uuid(),
            type: 'numberedList',
            data: {
              items: [
                'This week — give one piece of specific reinforcing feedback using SBI',
                'Next 1:1 — replace one piece of advice with a GROW question',
                'Within 30 days — address one piece of redirecting feedback you have been delaying',
                'Quarterly — ask your team: "What feedback should I be giving more of?"',
              ],
            },
          },
          {
            id: uuid(),
            type: 'callout',
            data: {
              variant: 'tip',
              title: 'A final thought',
              text: 'The managers your team will remember twenty years from now are not the ones who avoided difficult conversations. They are the ones who told them the truth, with care, when it mattered.',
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
