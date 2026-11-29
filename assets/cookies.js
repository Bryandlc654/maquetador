/* P2-04 Velocita cookie consent (vanilla JS, sin dependencias). */
(function () {
  "use strict";

  var cfg = window.velocitaConsentConfig || {};
  var COOKIE = cfg.cookieName || "velocita_consent";
  var VERSION = parseInt(cfg.version, 10) || 1;
  var DAYS = Math.max(30, Math.min(365, parseInt(cfg.expiryDays, 10) || 180));
  var offered = {
    analytics: !cfg.categories || cfg.categories.analytics !== false,
    marketing: !cfg.categories || cfg.categories.marketing !== false,
  };

  var banner = document.getElementById("velocita-consent");
  var state = {
    necessary: true,
    analytics: false,
    marketing: false,
    version: VERSION,
  };

  function cookiePattern() {
    return new RegExp("(?:^|; )" + COOKIE.replace(/([.*+?^${}()|[\]\\])/g, "\\$1") + "=([^;]*)");
  }

  function readCookie() {
    var match = document.cookie.match(cookiePattern());
    if (!match) return null;
    try {
      var data = JSON.parse(decodeURIComponent(match[1]));
      if (!data || parseInt(data.version, 10) !== VERSION) return null;
      return {
        analytics: data.analytics === true,
        marketing: data.marketing === true,
      };
    } catch (error) {
      return null;
    }
  }

  function writeCookie() {
    var payload = {
      necessary: true,
      analytics: offered.analytics && state.analytics === true,
      marketing: offered.marketing && state.marketing === true,
      version: VERSION,
    };
    var expires = new Date(Date.now() + DAYS * 86400000).toUTCString();
    document.cookie =
      COOKIE + "=" + encodeURIComponent(JSON.stringify(payload)) +
      "; expires=" + expires + "; path=/; SameSite=Lax";
  }

  function removeCookie() {
    document.cookie = COOKIE + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax";
  }

  function publicState() {
    return {
      necessary: true,
      analytics: offered.analytics && state.analytics === true,
      marketing: offered.marketing && state.marketing === true,
      version: VERSION,
    };
  }

  function dispatchEvent() {
    try {
      document.dispatchEvent(new CustomEvent("velocita:consent", { detail: publicState() }));
    } catch (error) {
      /* navegadores sin CustomEvent: la API sigue disponible */
    }
  }

  /**
   * Convierte una sola vez <script type="text/plain" data-vb-consent="cat">
   * en un script ejecutable. Los scripts no marcados no se tocan.
   */
  function activateCategory(category) {
    var nodes = document.querySelectorAll('script[type="text/plain"][data-vb-consent="' + category + '"]');
    Array.prototype.forEach.call(nodes, function (node) {
      if (node.getAttribute("data-vb-consent-activated") === "1") return;
      var script = document.createElement("script");
      Array.prototype.forEach.call(node.attributes, function (attr) {
        if (attr.name === "type" || attr.name === "data-vb-consent" || attr.name === "data-vb-consent-activated") return;
        script.setAttribute(attr.name, attr.value);
      });
      script.text = node.textContent;
      node.setAttribute("data-vb-consent-activated", "1");
      if (node.parentNode) node.parentNode.insertBefore(script, node.nextSibling);
    });
  }

  function activateAllowed() {
    if (offered.analytics && state.analytics) activateCategory("analytics");
    if (offered.marketing && state.marketing) activateCategory("marketing");
  }

  function prefsPanel() {
    return document.getElementById("velocita-consent-preferences");
  }

  function prefsButton() {
    return banner ? banner.querySelector('[data-vb-consent-action="preferences"]') : null;
  }

  function syncCheckboxes() {
    if (!banner) return;
    Array.prototype.forEach.call(banner.querySelectorAll("[data-vb-consent-category]"), function (input) {
      var category = input.getAttribute("data-vb-consent-category");
      input.checked = state[category] === true;
    });
  }

  function setPreferencesOpen(open) {
    var panel = prefsPanel();
    var button = prefsButton();
    if (!panel) return;
    panel.hidden = !open;
    if (button) button.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) {
      var first = panel.querySelector("input[type=checkbox]");
      if (first) first.focus();
    }
  }

  function hideBanner() {
    if (!banner) return;
    if (banner.contains(document.activeElement) && document.activeElement.blur) {
      document.activeElement.blur();
    }
    banner.hidden = true;
  }

  function showBanner() {
    if (!banner) return;
    banner.hidden = false;
    syncCheckboxes();
  }

  function apply(categories) {
    state.analytics = offered.analytics && !!categories.analytics;
    state.marketing = offered.marketing && !!categories.marketing;
    writeCookie();
    hideBanner();
    setPreferencesOpen(false);
    activateAllowed();
    dispatchEvent();
  }

  function readPreferences() {
    var result = { analytics: false, marketing: false };
    if (!banner) return result;
    Array.prototype.forEach.call(banner.querySelectorAll("[data-vb-consent-category]"), function (input) {
      var category = input.getAttribute("data-vb-consent-category");
      if (category === "analytics" || category === "marketing") result[category] = !!input.checked;
    });
    return result;
  }

  var api = {
    get: function () {
      return publicState();
    },
    has: function (category) {
      if (category === "necessary") return true;
      return (category === "analytics" || category === "marketing") && publicState()[category] === true;
    },
    set: function (categories) {
      if (!categories || typeof categories !== "object") return api.get();
      apply(categories);
      return api.get();
    },
    clear: function () {
      removeCookie();
      state.analytics = false;
      state.marketing = false;
      showBanner();
      dispatchEvent();
      return api.get();
    },
  };

  window.VelocitaConsent = api;

  if (banner) {
    banner.addEventListener("click", function (event) {
      var target = event.target;
      var button = target && target.closest ? target.closest("[data-vb-consent-action]") : null;
      if (!button || !banner.contains(button)) return;
      var action = button.getAttribute("data-vb-consent-action");
      if (action === "accept") {
        apply({ analytics: true, marketing: true });
      } else if (action === "reject") {
        apply({ analytics: false, marketing: false });
      } else if (action === "preferences") {
        setPreferencesOpen(prefsPanel() ? prefsPanel().hidden : false);
      } else if (action === "save") {
        apply(readPreferences());
      }
    });
  }

  var stored = readCookie();
  if (stored) {
    state.analytics = offered.analytics && stored.analytics;
    state.marketing = offered.marketing && stored.marketing;
    hideBanner();
    syncCheckboxes();
    activateAllowed();
  } else {
    state.analytics = false;
    state.marketing = false;
    showBanner();
  }
})();
