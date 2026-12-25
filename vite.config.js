import { execSync } from 'node:child_process';

// The build shown on the title and menu: how many commits there are, and the date of the
// latest. Publishing needs the whole history for this (fetch-depth: 0 in publish.yml).
const git = (what) => {
  try { return execSync(`git ${what}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; }
};
const build = { n: +git('rev-list --count HEAD'), when: git('log -1 --format=%cs') };

// Relative paths, so the build works at any address, including
// https://mortedamos.github.io/GobBoom/.
export default { base: './', define: { __BUILD__: JSON.stringify(build) } };
