import test from 'node:test';
import { matches } from './matches.js';

test('copies of a match stay the same too, to the end: 5, 6, 7, 8', () => matches(5, 6, 7, 8));
