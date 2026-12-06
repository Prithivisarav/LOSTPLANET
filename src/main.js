// Entry point.
window.addEventListener('load', () => {
  const game = new LP.Game(document.getElementById('game'));
  window.__game = game; // handy for poking at things in the browser console
  game.start();
});
