'use strict';
// Die Systemeinstellung gilt beim Start und kann mit der Taste geändert werden.
(() => {
  const button = document.getElementById('motion');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  function setMotion(paused) {
    document.body.classList.toggle('still', paused);
    button.title = paused ? 'Animation abspielen' : 'Animation anhalten';
    button.setAttribute('aria-label', button.title);
    button
      .querySelector('path')
      .setAttribute('d', paused ? 'M6 3l14 9-14 9Z' : 'M6 4h4v16H6zm8 0h4v16h-4z');
  }
  setMotion(media.matches);
  button.hidden = false;
  button.onclick = () => setMotion(!document.body.classList.contains('still'));
  media.addEventListener('change', (e) => setMotion(e.matches));
})();
