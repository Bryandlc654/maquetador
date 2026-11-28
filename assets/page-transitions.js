/* P1-12 Velocita page transitions (vanilla JS). */
(function () {
  "use strict";

  var cfg = window.velocitaPageTransition || {};
  if (!cfg.enabled) return;

  var root = document.documentElement;
  var navigating = false;

  function reducedMotion() {
    try {
      return (
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      );
    } catch (error) {
      return false;
    }
  }

  function clearTransitionClasses() {
    root.classList.remove("vb-transition-enter", "vb-transition-exit");
  }

  window.addEventListener("pageshow", function (event) {
    if (event.persisted) {
      navigating = false;
      clearTransitionClasses();
    }
  });

  if (!cfg.exit) return;

  function isEligibleLink(link, event) {
    if (!link || !link.href) return false;
    if (link.hasAttribute("download")) return false;
    if (link.getAttribute("data-vb-no-transition") !== null) return false;
    if (link.getAttribute("target") && link.getAttribute("target").toLowerCase() === "_blank") return false;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
    if (event.button !== 0) return false;

    var href = link.getAttribute("href") || "";
    if (!href || href.charAt(0) === "#") return false;
    if (/^(mailto:|tel:|javascript:|data:)/i.test(href)) return false;

    var url;
    try {
      url = new URL(link.href, window.location.href);
    } catch (error) {
      return false;
    }
    if (url.origin !== window.location.origin) return false;
    if (/\/wp-admin\//.test(url.pathname) || /\/wp-login\.php$/.test(url.pathname)) return false;

    // Same page with only a hash change: let the browser scroll.
    if (
      url.pathname === window.location.pathname &&
      url.search === window.location.search &&
      url.hash
    ) {
      return false;
    }
    if (url.href === window.location.href) return false;
    return true;
  }

  document.addEventListener(
    "click",
    function (event) {
      if (navigating || event.defaultPrevented) return;
      if (reducedMotion()) return;
      var link = event.target && event.target.closest ? event.target.closest("a[href]") : null;
      if (!isEligibleLink(link, event)) return;

      var destination;
      try {
        destination = new URL(link.href, window.location.href).href;
      } catch (error) {
        return;
      }

      event.preventDefault();
      navigating = true;
      clearTransitionClasses();
      root.classList.add("vb-transition-style-" + (cfg.style || "fade"));
      root.classList.add("vb-transition-exit");
      root.setAttribute("aria-busy", "true");

      var duration = Math.max(100, Math.min(3000, parseInt(cfg.duration, 10) || 500));
      window.setTimeout(function () {
        window.location.assign(destination);
      }, duration + 40);
    },
    false
  );
})();
