/* Google Tag Manager (container GTM-N3DSVVNR), loaded by every page with <script src="/analytics.js" async>.
   A file of its own rather than Google's inline snippet: the Content-Security-Policy in _headers allows no inline scripts, and one
   file keeps the container id in one place. World history runs in a frame under the home page (world.html), so a framed page does
   not load the tag again: the home page's own tag counts that visit. Google's hosts are allowed in the CSP (script-src, connect-src,
   img-src); a tag added in GTM that injects inline HTML or calls another host stays blocked until the CSP allows it. */
(function () {
  if (window.top !== window) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-N3DSVVNR';
  document.head.appendChild(s);
})();
