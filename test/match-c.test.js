import test from 'node:test';
import { matches } from './matches.js';

test('copies of a match stay the same too, to the end: 9, 10, 11, 12', () => matches(9, 10, 11, 12));
