// A new fun fact every ten minutes, the same one for everybody. The words live with Hudson's other lines.
import { LINES } from './lines.js';

export const EVERY = 600; // seconds
const ORDER = [0, 17, 8, 24, 13, 22, 16, 3, 20, 14, 25, 4, 18, 10, 1, 23, 15, 7, 26, 19, 2, 11, 21, 5, 12, 6, 9].map(n => 'fact-' + n).filter(k => LINES[k]); // the railroads take turns
const MONORAIL = [0, 1, 2, 3, 4, 5, 6, 7].map(n => 'mfact-' + n).filter(k => LINES[k]);
export const slot = t => Math.floor(t / EVERY);
export const factAt = (n, away) => { const o = away ? MONORAIL : ORDER; return o[(n % o.length + o.length) % o.length]; }; // away: at the monorail
export const textOf = k => LINES[k][0].replace(/^Did you know\? /, '');
