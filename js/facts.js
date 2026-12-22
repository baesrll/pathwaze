// A new fun fact every ten minutes, the same one for everybody. The words live with Hudson's other lines.
import { LINES } from './lines.js';

export const EVERY = 600; // seconds
const ORDER = [0, 17, 8, 24, 13, 22, 16, 3, 20, 14, 25, 4, 18, 10, 1, 23, 15, 7, 26, 19, 2, 11, 21, 5, 12, 6, 9].map(n => 'fact-' + n).filter(k => LINES[k]); // the railroads take turns
export const slot = t => Math.floor(t / EVERY);
export const factAt = n => ORDER[(n % ORDER.length + ORDER.length) % ORDER.length];
export const textOf = k => LINES[k][0].replace(/^Did you know\? /, '');
