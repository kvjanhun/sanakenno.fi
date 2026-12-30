// Runs while the page loads, before its own manifest link. Safari reads only the first manifest of
// a page, and the service worker serves the same page at every address.
/* global document, location */
if (/^\/pika(kenno)?\/?$/.test(location.pathname)) {
  const link = document.createElement('link');
  link.rel = 'manifest';
  link.href = '/pikakenno.webmanifest';
  document.head.append(link);
}
