// Full screen for phones and tablets. iPhones don't let web pages do it, so
// there the buttons explain how to get the same from the Home Screen.
const root = document.documentElement;
const enter = root.requestFullscreen || root.webkitRequestFullscreen;
const leave = document.exitFullscreen || document.webkitExitFullscreen;
const now = () => document.fullscreenElement || document.webkitFullscreenElement;
const installed = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches;

export function setUpFullscreen() {
  const buttons = [...document.querySelectorAll('.full')];
  const tip = document.querySelector('#tip');
  let timer = 0;
  const explain = (words) => {
    tip.textContent = words;
    tip.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { tip.hidden = true; }, 7000);
  };
  const show = () => {
    const on = !!now();
    document.body.classList.toggle('isfull', on);
    for (const b of buttons) {
      b.hidden = installed() && !on;               // already filling the screen
      b.setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen');
      const words = b.querySelector('span');
      if (words) words.textContent = on ? 'Leave full screen' : 'Full screen';
    }
  };
  const toggle = async () => {
    if (!enter) { explain('For full screen on iPhone, tap Share, then Add to Home Screen, and play from there.'); return; }
    try { await (now() ? leave.call(document) : enter.call(root, { navigationUI: 'hide' })); } catch { explain('This browser wouldn’t go full screen.'); }
  };
  for (const b of buttons) b.addEventListener('click', () => { b.blur(); toggle(); });
  tip.addEventListener('click', () => { tip.hidden = true; });
  for (const type of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(type, show);
  show();
}
