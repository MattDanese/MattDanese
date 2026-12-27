// 500 journal prompts: 10 themes of 50. One prompt per line.
// A prompt's id is its theme key plus its position, so add new ones at the END of a theme.
const RAW = {
  arriving: ['Arriving', `
What is here right now, before you try to change any of it?
Describe the room you are in as if you had never seen it before.
What does your body want to tell you this morning?
Name three sounds you can hear. What does each one remind you of?
What were you thinking about just before you opened this page?
If your mind were weather today, what would the forecast say?
Where in your body are you holding on? What would happen if you let go by ten percent?
Write down everything that is asking for your attention. Then circle one.
What is the first feeling underneath the one you would tell people about?
How did you sleep, and what came with you out of the night?
What are you hurrying toward?
Describe your breathing without changing it.
What is one thing you noticed today that nobody else did?
What would make today enough?
Finish this sentence ten times: Right now I am aware of...
What is the temperature of your mood?
What have you been doing on autopilot this week?
Which of your senses have you been ignoring lately?
What is already fine, exactly as it is?
If you had to stay in this exact moment for an hour, what would you find in it?
What did you see on your way here that you would like to keep?
What is the quietest thing in your life at the moment?
Write about your hands. What have they done today?
What are you waiting for?
What is one word for today so far? Why that one?
What did you eat last, and were you there for it?
Describe the light where you are sitting.
What thought keeps coming back, no matter how often you send it away?
What would it feel like to begin this day again from here?
What do you need less of in the next hour?
Which part of today do you wish you could slow down?
Write one page without using the word "should".
What is the mood of your home today?
How do you know when you have truly arrived somewhere?
What are you pretending not to notice?
What is different about today compared with yesterday?
What is your face doing right now? What does it know?
Write about something within arm's reach and how it came to be there.
What part of today have you already judged?
If you had no phone until tonight, what would you do first?
What is moving in your life, and what is still?
Describe the last time you were completely absorbed in something.
What did you overlook this morning?
What is the most honest thing you could write in one sentence?
What pace are you living at? Who set it?
What would you hear if you listened to today instead of talking to it?
Which moment of the past day are you still standing in?
What is asking to be finished before you can be here?
How does your mind behave when nothing is required of it?
Look out of the nearest window for one minute, then write what you saw.`],
  gratitude: ['Gratitude', `
Who made your life easier this week without being asked?
What ordinary object would you miss most if it vanished tonight?
Write a thank-you note to a part of your body.
What did you once long for that you now have?
Name a small kindness from a stranger that you still remember.
What is something difficult that you are now glad happened?
Which meal do you remember with love, and who was there?
What about your home would a visitor envy?
Who taught you something you use every day?
What made you laugh recently? Set the scene.
What is free, and makes your life better?
Which of your problems would a younger you have been thrilled to have?
Write about a place that has always been good to you.
What did your parents or caregivers get right?
Which piece of music has kept you company, and through what?
What is something you can do today that you could not do five years ago?
Who believed in you before you had earned it?
What small comfort did you enjoy today without noticing?
What has nature given you this week?
Thank someone you have never properly thanked. Say it all here.
Which season are you most grateful for, and what does it bring back?
What is a mistake that led somewhere good?
What do you love about the street, town or city where you live?
Which book, film or idea changed your direction?
Write about a teacher who saw you.
What part of your daily work would you miss if it were gone?
What is beautiful about the person you find most difficult?
Who do you feel most like yourself around?
What is one thing that went right today, and why did it?
What have you received that you could never repay?
Describe a perfect ordinary day you have already lived.
What did someone say to you that you still carry?
Which freedom do you use so often that you forget it is one?
What has your body healed from?
What are you glad you did not get?
What tradition, however small, do you want to keep?
Write about an animal who has made your life better.
What do you have enough of?
Whose work, invisible to you, made your morning possible?
What was the best part of the last seven days?
What is something you own that holds a story?
Which friendship has surprised you by lasting?
What did you learn from someone who has died?
What smell brings back something good?
What would you put in a box labelled "proof that life is good"?
Which part of getting older do you like?
What luck have you had that you rarely admit was luck?
Who forgave you, and what did that make possible?
What is something you enjoy that asks nothing of you?
List twenty things you are thankful for. The last five are the interesting ones.`],
  self: ['Knowing yourself', `
When do you feel most like yourself?
What do people often misunderstand about you?
What are you good at that you rarely mention?
Which compliment do you find hard to accept, and why?
What would your closest friend say you need to hear?
What did you love doing at ten years old? Where did it go?
Which of your opinions has changed most in your life?
What do you do when nobody is watching?
What role do you always end up playing in groups?
Which emotion are you least comfortable showing?
What do you envy in others, and what does it say about what you want?
Describe yourself without mentioning your job or your relationships.
What rule do you live by that you never chose?
What does success look like when nobody else can see it?
When did you last surprise yourself?
What do you apologize for that needs no apology?
Which part of your personality used to protect you and no longer needs to?
What are you like when you are tired? What does that side of you need?
What do you keep explaining to people?
If someone followed you for a week, what would they say you value?
And what would you say you value? Where is the gap?
What have you outgrown?
What is a boundary you are proud of?
What is a boundary you keep almost setting?
Write about a time you did not recognize yourself.
Which story about yourself are you tired of telling?
What do you need in order to feel safe?
What do you do to avoid being alone with your thoughts?
What is the kindest true thing you can say about yourself?
What does your inner critic sound like? Whose voice is it?
What does rest look like for you, and how is it different from distraction?
Which decision best shows who you are?
What are you stubborn about?
What gives you energy that drains other people?
When do you say yes and mean no?
What do you want to be asked about?
Which of your habits would you defend to anyone?
What do you believe that you cannot prove?
What does being strong mean to you now, compared with ten years ago?
What are you curious about for no practical reason?
How do you behave when you feel unloved?
How do you know that you are happy?
What have you been told you are "too much" of? What if it is a gift?
What do you hide behind?
When have you been brave in a way nobody noticed?
What do you want to be remembered for by just one person?
What would you do with a year that nobody would ever ask you about?
Which of your qualities do you hope to pass on?
Who are you when you have nothing to prove?
Write the first page of your autobiography.`],
  release: ['Letting go', `
What are you carrying that is not yours?
Write down the worry. Then write what you would tell a friend who had it.
What would you like to put down before you sit today?
Which argument are you still having in your head? Let both sides speak.
What can you not control about this week? Name it and leave it here.
What are you ready to forgive yourself for?
Write the letter you will never send.
What expectation is making you unhappy?
Which grudge costs you more than it costs them?
What do you miss? Let yourself miss it for a whole page.
What ended that you never said goodbye to?
What would be possible if you stopped needing to be right about it?
Which version of the future do you need to stop rehearsing?
What are you clinging to because letting go would mean it is really over?
Describe a loss, and what grew in the space it left.
What have you been trying to fix that may not be broken?
What do you need to stop apologizing to yourself for?
List every unfinished thing on your mind. Which ones can stay unfinished?
What is the worst that could happen? And then? And then?
What did anger protect you from feeling?
Which possession is really a memory? Could you keep one and not the other?
What would you do today if you had already been forgiven?
What are you still trying to prove, and to whom?
Write about something you quit, and whether you are glad.
Whose approval are you waiting for?
What does your sadness want you to know?
What is no longer true about you?
Which "what if" have you given the most hours to?
What would it mean to lose gracefully here?
What have you been bracing for?
Write down a regret. Then write what you knew at the time.
Which plan needs to be allowed to change?
What are you tired of being strong about?
What would you say if you were not afraid of hurting anyone?
What do you keep checking? What are you hoping to find?
If you let this be easy, what would you do differently?
What have you turned into a problem by thinking about it?
Whose life are you comparing yours with? What can you not see of it?
What is the smallest thing you could let go of today?
What did you learn too early?
What part of the past do you keep editing?
What would you do with the energy you spend on resentment?
Name a fear that never came true.
What would it feel like to not know, and be all right?
What do you need to grieve that others might call small?
Which door has closed? Turn around. What is behind you?
What are you holding together that could be allowed to fall apart?
Who do you need to stop trying to change?
What would tomorrow look like if you carried nothing over from today?
Write it all down as untidily as you like. Nobody is marking this.`],
  relationships: ['People', `
Who have you been thinking about? What would you like them to know?
When did you last feel truly listened to?
Who do you miss who is still in your life?
What do you find hard to ask for from the people who love you?
Describe someone you love by the small things they do.
What conversation are you avoiding?
How were disagreements handled in the home you grew up in? What did you keep?
Who brings out your best? What do they do?
What do you wish your parents had known about you?
How do you show love when you do not say it?
How do you like to be cared for when you are ill or sad?
Which friendship needs some attention?
What did your first heartbreak teach you?
When did you last change your mind because of someone?
Who do you owe an honest answer?
Write about a goodbye you remember clearly.
What do you admire in someone you disagree with?
When have you been the difficult one?
What would you like to be better at as a friend?
Which person's voice would you give anything to hear today?
What makes you trust somebody?
What do you do when you feel left out?
Describe a time somebody showed up for you.
Who could you make feel less alone this week?
What family story is told again and again? What does it leave out?
What do you give that you secretly hope to receive?
Who are you jealous of, and what do you actually want?
How has your idea of love changed?
Which of your relationships feels like rest?
Which of your relationships feels like work? Is it work worth doing?
What would you say to your younger self about friendship?
What have you never told the person you are closest to?
What did a grandparent, or someone like one, give you?
Imagine today from the point of view of someone you live or work with.
Whose company makes time disappear?
When do you withdraw from people? What would help you return?
What is the most generous reading of what they did?
Who in your life is changing? Are you letting them?
What kind of ancestor would you like to be?
What apology would you like to receive? What apology could you offer?
Write about a chance meeting that mattered.
What do you hope people feel after spending time with you?
Which difference between you and someone you love do you treasure?
What can you learn from the person who irritates you most?
Who would you call at three in the morning? Do they know that?
What was the last thing that made you proud of somebody else?
Who have you lost touch with, and what would the first line of a message be?
What do you wish someone would notice about you?
How do you behave when somebody is kind to you?
Describe the table you would most like to be sitting at, and everyone around it.`],
  purpose: ['Work and purpose', `
What would you work on if nobody ever praised you for it?
What did you do today that mattered?
What problem do you keep noticing that others walk past?
When did you last lose track of time while making something?
What does a good day of work feel like in your body?
What are you building, in the largest sense?
Which task are you avoiding, and what is the feeling behind it?
What would you attempt if it were certain to go badly at first?
Whose work do you admire, and what exactly do you admire in it?
What does enough money mean to you? Put a number and a feeling to it.
What do people come to you for?
What are you saying yes to that costs you what you care about?
What would you do with one completely free day a week?
Which skill do you want to still be improving at eighty?
What is the smallest next step on the thing you care about most?
Where are you busy, and where are you effective?
What did you want to be when you grew up? What was the wish underneath?
Which failure taught you the most about how you work?
What would you stop doing if you trusted yourself?
What do you want your work to make easier for other people?
How do you want to feel at the end of this year?
What have you started that deserves to be finished?
What have you started that deserves to be dropped?
What would your ideal ordinary Tuesday look like?
What are you afraid would happen if you slowed down?
Who benefits when you do your best work?
Which piece of advice about work do you no longer believe?
What would you teach if someone gave you a classroom for an hour?
What does ambition feel like when it is healthy?
What does it feel like when it is not?
What are you proud of that will never appear on a résumé?
When has discipline felt like freedom?
What is the difference between your job and your work?
If you could solve one thing for one person this week, what would it be?
What do you know how to do that took you years?
What would you do differently if this year were a practice round?
Which commitment gives your week its shape?
Where in your work do you feel like an impostor? What would the evidence say?
What does your calendar say you care about?
What do you want to make before you die?
Which part of your work could be done with more love?
What would you attempt with twice the courage?
And what would you attempt with half the time?
What do you want to be known for being reliable at?
Describe a time you felt useful.
What are you measuring that does not matter?
What matters that you cannot measure?
What would you like to be a beginner at?
Which dream still has a pulse?
Write a letter to your work as though it were a person.`],
  philosophy: ['Big questions', `
Who is the one who is aware of your thoughts?
If you lost all your memories, what of you would remain?
What does it mean to live a good life? Answer for a Tuesday.
What do you know for certain?
Do you find meaning, or make it?
What would you do differently if you knew you would live this exact life again, forever?
You will die one day. What does that make urgent? What does it make unimportant?
Is there a difference between being alone and being lonely?
Where does a thought go when you stop thinking it?
What is the difference between pain and suffering in your own life?
Which of your troubles are up to you, and which are not?
How much of your personality is habit?
What do you own that you would be freer without?
Can you want something without being unhappy that you lack it?
What do you owe to strangers?
When have you mistaken pleasure for happiness?
What is time like when you are not measuring it?
If everything changes, what can you rely on?
What would change if you believed people were doing their best?
What is a question you have carried for years?
Are you the same person who began this year? How would you know?
What is worth suffering for?
What does freedom mean to you today?
Is it better to be right or to be at peace? When?
What makes something sacred to you?
What do you think happens in the space between two thoughts?
What would you do if you knew nobody would ever find out?
When has not knowing been a gift?
What is the most important thing you cannot explain?
How do you decide what is true?
If the world is a mirror, what has it been showing you?
What is beauty for?
What part of you has never changed?
What do you believe about luck?
Is there anything you would refuse to trade for happiness?
What does it mean to forgive someone who is not sorry?
Which ending gave something its meaning?
What would a wise person do in your place this week?
What are you when you are not doing anything?
What do you think you deserve? Where did that idea come from?
How would you live if there were no "later"?
Which virtue do you find hardest: courage, patience, honesty or restraint?
What can silence say that words cannot?
If your life were a question, what question would it be?
What is the opposite of fear?
How small are you, and is that frightening or comforting?
Where do you end, and where does everything else begin?
What does it mean to pay attention to someone?
What would be left of today if you removed the story about it?
What do you hope is true?`],
  memory: ['Looking back', `
Describe a kitchen from your childhood.
What is your earliest memory? How much of it do you trust?
Write about a summer that changed you.
What did you believe as a child that you wish were true?
Describe the bedroom you had when you were twelve.
What was a turning point you did not notice at the time?
Which smell takes you straight back somewhere? Go there.
What is the best advice you ignored?
Write about a time you were lost.
Which day would you live again, exactly as it was?
What did your family do on Sundays?
Write about something you broke.
Who was your first real friend?
Describe a journey you still think about.
What were you doing a year ago today, or near enough?
What did you worry about five years ago? What became of it?
Which song belongs to a particular year of your life?
Write about a secret you once kept.
What is the hardest thing you have ever done?
What was your favorite hiding place?
Describe a photograph you remember but no longer have.
When did you first feel like an adult?
What did a former version of you need to hear?
Write about a night when you did not sleep.
Which teacher, coach or boss got you wrong?
What is something you made as a child?
What did you use to pray, wish or hope for?
Write about a time you told the truth and it cost you.
Which house, flat or room do you still walk through in your mind?
What is a promise you kept?
What is a promise you broke?
Describe the best meal of your childhood.
What have you forgiven that you thought you never could?
When did somebody's small remark change your course?
Write about a time you were wrong and glad of it.
Which old photograph of you would you like to talk to?
What did you learn from your first job?
What was the last thing you did for the last time without knowing it?
Write about weather you will never forget.
What did your childhood teach you about money?
What toy, book or game was a whole world to you?
When did you feel proud before anyone told you to be?
Describe somebody from your past who would be surprised by you now.
What chapter of your life has just closed? Give it a title.
What did you nearly do?
Write about a stranger you have never forgotten.
What did home sound like?
Which decade of your life has been the kindest?
What memory have you never written down?
If you could send one line back to yourself at eighteen, what would it be?`],
  forward: ['Looking ahead', `
What would you like to be true a year from now?
Write a letter from yourself at eighty to yourself today.
What is one thing you can do today that tomorrow will thank you for?
What are you looking forward to? If nothing comes, what could you plan?
Describe a day in the life you are moving toward.
What would you begin if you did not need to be good at it?
What habit would change everything else?
Which decision are you close to making? Write as though you had already made it.
What do you want more of this month?
What do you want to be brave about next?
What would you like to learn before the year is out?
If the next three months had a theme, what would it be?
Where do you want to go, and who do you want to be when you get there?
What could go right?
What are the first three steps? Which can you take today?
What do you want your mornings to be like?
What do you want your home to feel like?
What would you like to stop postponing?
What would make this week a good one, even if nothing went to plan?
Which fear would you most like to meet?
What do you want to have said, before it is too late to say it?
Imagine the obstacle. Now imagine how you will meet it.
What will you still care about in ten years?
What will you no longer care about in ten years?
What seeds are you planting?
What support will you need, and who could you ask?
Write tomorrow's diary entry tonight.
What is your next adventure, however small?
What would "slowly but surely" look like here?
What are you becoming?
What would you do this week if you were already the person you hope to be?
Which part of the future are you trying to control?
What tradition would you like to start?
What will you celebrate next, and how?
How would you like to grow old?
What is one promise you can keep to yourself this week?
What would you like to say no to in advance?
What is the kindest thing you could do for your future self this month?
Describe the version of you who has made peace with this.
What door would you like to knock on?
What needs to be true for you to feel ready? Does it really?
What would you attempt if you had five years and no hurry?
Which relationship would you like to look different by next year?
What would you put on a list called "before next summer"?
If today were the first page of a new chapter, how would it begin?
What do you hope never changes?
What do you want to be doing when you lose track of time next?
Which small risk is worth taking?
What does the life you want ask you to give up?
Write down a wish. Then write down the part of it that is yours to do.`],
  play: ['Play and imagination', `
Write a conversation between your heart and your head.
If your current mood were an animal, what would it be doing?
You find a door in your home that was not there yesterday. Open it.
Describe today as if it were a scene in a film. What music is playing?
Invent a holiday. How do people celebrate it?
What would your pet, plant or favorite chair say about you?
Write a recipe for a good day.
You can have dinner with anyone, living or dead. What is your first question?
Describe a color to someone who has never seen it.
Write a review of your week, with stars.
If you were a house, what would each room hold?
What superpower would be just slightly useful to you?
Tell the story of a scar.
Write a postcard from the place you would rather be.
Make a list of things that are better slightly broken.
You are a tree. Describe your last hundred years.
What would you put in a time capsule today?
Write six words that sum up your life. Then try six different ones.
Give your anxiety a name, a hat and a job.
Describe your perfect hideaway in detail.
If you could ask the sea one question, what would it answer?
Write the horoscope you would like to read this morning.
What would you name a boat? Where would it take you?
Interview yourself for a magazine about ordinary lives.
Write about the moon without using the word "moon".
Design a museum of your life. What is in the first room?
What would a child find strange about your day?
Swap lives with somebody you passed today. What is for dinner?
Write instructions for being you.
If your life had chapters, what would they be called?
Invent a word for a feeling that has no name.
What would you do with an extra hour that only you had?
Write a letter to the rain.
Describe your morning in the style of a nature documentary.
You are given a stage and five minutes. What do you do?
Make a map of your mind. What are the cities? What is unexplored?
What would the soundtrack of this year be?
Write a small prayer, whether or not you believe in anything.
If kindness had a smell, what would it be?
Tell a true story with one lie in it.
What did the clouds look like today? What else could they have been?
Write a toast to somebody who will never hear it.
What would your ten-year-old self think of your life? What would impress them most?
Begin with "Once, when nobody was looking..." and keep going.
Write the rules of a secret club for one.
Pick an object near you and write its complaint.
What would you do on a day with no gravity?
Write an advertisement for your best quality.
Describe the taste of your favorite season.
Fill the page with a list called "Small things I love".`],
};

export const THEMES = Object.entries(RAW).map(([key, [name]]) => ({ key, name }));

export const PROMPTS = Object.entries(RAW).flatMap(([key, [, text]]) =>
  text.trim().split('\n').map((line, i) => ({ id: `${key}-${i}`, theme: key, text: line.trim() }))
);

// Random prompt that avoids anything already seen until the whole pool has been used.
// Returns the prompt and the updated list of seen ids.
export function drawPrompt(seen = [], theme = null, rand = Math.random) {
  const pool = theme ? PROMPTS.filter((p) => p.theme === theme) : PROMPTS;
  let fresh = pool.filter((p) => !seen.includes(p.id));
  if (!fresh.length) {
    const ids = new Set(pool.map((p) => p.id));
    const last = seen[seen.length - 1];
    seen = seen.filter((id) => !ids.has(id));
    fresh = pool.filter((p) => p.id !== last);
  }
  const prompt = fresh[Math.floor(rand() * fresh.length)];
  return { prompt, seen: [...seen, prompt.id] };
}
