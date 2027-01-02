import test from 'node:test';
import { matches } from './matches.js';

test('copies of a match stay the same too, to the end: 1, 2, 3, 4', () => matches(1, 2, 3, 4));
