const portfolioLink = document.querySelector('#loading-portfolio');
portfolioLink.href = import.meta.env.VITE_IFRAME_URL || '/portfolio/';
document.querySelector('#direct-portfolio').href = portfolioLink.href;

// WebKit can offset transformed Html at odd or fractional canvas sizes (drei#720).
const root = document.querySelector('#root');
const viewportObserver = new ResizeObserver(([entry]) => {
  root.style.width = `${Math.ceil(entry.contentRect.width / 2) * 2}px`;
  root.style.height = `${Math.ceil(entry.contentRect.height / 2) * 2}px`;
});
viewportObserver.observe(document.documentElement);

function showFallback(error) {
  console.error(error);
  const status = document.querySelector('#arcade-loading [role="status"]');
  if (status) {
    status.textContent = '3D arcade unavailable';
    portfolioLink.textContent = 'Open portfolio';
  }
}

import('./scene.jsx').then(scene => scene.mount(root, showFallback)).catch(showFallback);
