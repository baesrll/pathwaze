// A new fun fact every ten minutes, the same one for everybody. The words live with Hudson's other lines.
import { LINES } from './lines.js';

export const EVERY = 600; // seconds
const ORDER = [0, 17, 8, 24, 13, 22, 16, 3, 20, 14, 25, 4, 18, 10, 1, 23, 15, 7, 26, 19, 2, 11, 21, 5, 12, 6, 9].map(n => 'fact-' + n).filter(k => LINES[k]); // the railroads take turns
const MONORAIL = ['m0', 'd0', 's0', 'm1', 'd3', 's1', 'm2', 'd1', 's2', 'm3', 'm4', 's3', 'd4', 'm5', 's4', 'd2', 'm6', 's5', 'd5', 'm7'].map(n => n[0] + 'fact-' + n[1]).filter(k => LINES[k]);
export const slot = t => Math.floor(t / EVERY);
export const factAt = (n, away) => { const o = away ? MONORAIL : ORDER; return o[(n % o.length + o.length) % o.length]; }; // away: in Florida
export const textOf = k => LINES[k][0].replace(/^Did you know\? /, '');
