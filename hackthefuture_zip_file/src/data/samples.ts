import type { SampleMessage } from '../shared/types.ts';

export const SAMPLE_MESSAGES: SampleMessage[] = [
  {
    id: 'vague-website',
    label: 'Vague website request',
    text: 'Need a modern website with a contact form, ASAP. Mail me: priya@example.com',
  },
  {
    id: 'conflicting-scope',
    label: 'Conflicting pages and dates',
    text: 'Hi team, we want a clean portfolio site with 5 pages and a blog section. Launch target is 15 January. Actually after talking to our founder, make it 8 pages and we need it live by 5 January. Call +91 98765 43210 if unclear.',
  },
  {
    id: 'budget-and-contact',
    label: 'Budget and phone masking',
    text: 'Looking for a simple landing page with a booking calendar for our clinic. Budget is around ₹50,000 and we already have logo files ready. Text me at 9876543210 or check https://example.com/old-site for reference.',
  },
];
