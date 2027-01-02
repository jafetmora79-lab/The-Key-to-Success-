// Every number that decides how a night feels, in one place. Nothing here does anything by itself.
// Times are seconds of simulation, which are seconds of play while the clock is running.

// ---------- the shift ----------
export const OPENS = 22 * 60, HOURS = 8; // ten in the evening to six in the morning
export const NIGHT = 600, FIRST_NIGHT = 720; // an hour on the clock is 75 seconds; the first night leaves room to learn
export const GRACE = 30; // after six, to finish the one thing in your hands. Real seconds, not night
export const LAST_HOUR = 420 / 480, LAST_QUARTER = 465 / 480; // five o'clock, and a quarter to six, as a share of the night
export const WARNINGS = { hour: 'One hour until closing.' };

// ---------- work on offer ----------
export const STORY_EVERY = 110; // seconds between one letter with work in it and the next
export const RUSH_LAST = 240; // no rush jobs with less of the night left than this

// ---------- what the machines may do after you have gone to bed ----------
export const OVERNIGHT = { share: 0.15, most: 90, needs: 'feeder' };
