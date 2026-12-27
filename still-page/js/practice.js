// The teaching voice of the app: ways of sitting, replies after a sit, and a line for each day.
export const STYLES = [
  { key: 'breath', name: 'Breath', text: 'Feel the breath where it is clearest: nostrils, chest or belly. When you notice you have wandered, that noticing is the practice. Come back without comment.' },
  { key: 'body', name: 'Body scan', text: 'Move your attention slowly from the soles of your feet to the top of your head. You are not trying to relax anything. You are finding out what is there.' },
  { key: 'noting', name: 'Noting', text: 'When something pulls you, give it one soft word: thinking, hearing, itching, planning. Then let it go and wait for the next thing.' },
  { key: 'open', name: 'Open awareness', text: 'Choose nothing. Let sounds, thoughts and sensations come and go like weather. You are the sky they pass through.' },
  { key: 'kindness', name: 'Kindness', text: 'Picture someone easy to love and wish them well: may you be safe, may you be at ease. Then yourself. Then someone you barely know. Then someone difficult.' },
  { key: 'inquiry', name: 'Who is aware?', text: 'Let the mind settle for a few minutes. Then ask, once, "Who is aware of this?" Do not answer in words. Look toward the one who is looking.' },
  { key: 'just', name: 'Just sit', text: 'Sit upright and do nothing at all. No method, no goal. When you find yourself doing something, stop doing that too.' },
];
export const styleName = (key) => STYLES.find((s) => s.key === key)?.name || 'Sitting';

export const FEELINGS = [
  { key: 'settled', name: 'Settled', reply: 'Good. Do not go looking for it tomorrow. It comes when it is not chased.' },
  { key: 'busy', name: 'Busy mind', reply: 'You saw how busy it was. Most people never notice. That is a good sit.' },
  { key: 'restless', name: 'Restless', reply: 'You felt the urge to get up and you stayed. That is where the strength comes from.' },
  { key: 'sleepy', name: 'Sleepy', reply: 'Perhaps you are tired, and the body finally got a word in. Try sitting with your eyes half open.' },
  { key: 'tender', name: 'Tender', reply: 'Something softened. Be gentle with the next hour, and tell someone if it feels heavy.' },
  { key: 'flat', name: 'Nothing special', reply: 'Nothing special is a fine place to arrive.' },
];

const LINES = [
  'You cannot do today badly. You can only do it or not do it.',
  'The page does not need you to be interesting.',
  'You returned. That is the whole practice, on the cushion and off it.',
  'A wandering mind is not an obstacle to meditation. It is the material.',
  'Muddy water clears when you stop stirring it.',
  'You were not trying to stop your thoughts. You were learning not to follow each one home.',
  'What you wrote is already less heavy than what you carried in.',
  'Ten quiet minutes a day will change more than one quiet weekend a year.',
  'The breath you missed does not matter. The next one is free.',
  'You do not have to believe everything you think.',
  'Attention is the plainest form of love. You just practiced it.',
  'Nobody will see this work. That is part of its value.',
  'Feelings are visitors. You do not have to give them the house keys.',
  'There is nothing to finish here. Circles are like that.',
  'If it felt like nothing happened, look at how you speak to the next person.',
  'You made a small clearing in the day. Leave it open for a while.',
  'Patience is not waiting. It is staying.',
  'Even a poor sketch of the truth is worth more than a fine drawing of something else.',
  'You sat with yourself, and you were decent company.',
  'Some days the practice carries you. Some days you carry the practice. Both count.',
  'Between what happens and what you do, there is a gap. You are widening it.',
  'The habit is the teacher. You only have to turn up to class.',
  'Do the next thing slowly. See what is different.',
  'Do not measure today against yesterday. They never met.',
  'You already have what you were looking for in the first minute. The rest is getting used to it.',
  'Begin again is the most useful instruction there is.',
  'A circle painted in one breath is never perfect. That is why we paint another one tomorrow.',
  'Rest is not the opposite of practice. It is one half of it.',
];
export const lineFor = (key) => LINES[Math.abs([...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)) % LINES.length];
