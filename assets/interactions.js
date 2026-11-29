/* P0-09 Velocita widget interactions (vanilla JS). */
(function () {
  "use strict";

  function all(root, selector) {
    return Array.prototype.slice.call(root.querySelectorAll(selector));
  }

  function setActiveDot(dots, index) {
    dots.forEach(function (dot, i) {
      dot.classList.toggle("is-active", i === index);
      dot.style.background = i === index ? "#fff" : "rgba(255,255,255,.45)";
    });
  }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function createSlider(root, config) {
    if (!root || root.dataset.vbReady === "1") return;
    var track = root.querySelector(config.track);
    var slides = track ? Array.prototype.slice.call(track.children) : [];
    if (!track || slides.length === 0) return;
    root.dataset.vbReady = "1";
    var index = 0;
    var prev = root.querySelector(config.prev);
    var next = root.querySelector(config.next);
    var dots = all(root, config.dot);
    var timer = null;
    var rtl = false;
    try {
      rtl = window.getComputedStyle(root).direction === "rtl";
    } catch (e) {
      rtl = false;
    }

    function render() {
      // En RTL el primer slide queda a la derecha: avanzar mueve el track
      // hacia el lado positivo.
      track.style.transform = "translateX(" + (rtl ? index * 100 : -index * 100) + "%)";
      slides.forEach(function (slide, i) {
        slide.setAttribute("aria-hidden", i === index ? "false" : "true");
      });
      setActiveDot(dots, index);
    }

    function go(step) {
      index = (index + step + slides.length) % slides.length;
      render();
    }

    function stop() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }

    function autoplay() {
      if (root.getAttribute("data-autoplay") !== "1" || prefersReducedMotion()) return;
      stop();
      timer = window.setInterval(function () { go(1); }, 5000);
    }

    if (prev) prev.addEventListener("click", function (event) { event.preventDefault(); go(-1); });
    if (next) next.addEventListener("click", function (event) { event.preventDefault(); go(1); });
    dots.forEach(function (dot, i) {
      dot.addEventListener("click", function (event) { event.preventDefault(); index = i; render(); });
    });
    root.addEventListener("mouseenter", stop);
    root.addEventListener("mouseleave", autoplay);
    root.addEventListener("focusin", stop);
    root.addEventListener("focusout", function (event) {
      if (!root.contains(event.relatedTarget)) autoplay();
    });
    render();
    autoplay();
  }

  function initCountdown(root) {
    if (!root || root.dataset.vbReady === "1") return;
    var target = parseInt(root.getAttribute("data-target") || "0", 10);
    if (!target) return;
    root.dataset.vbReady = "1";
    var values = {
      days: root.querySelector('[data-vb-unit="days"]'),
      hours: root.querySelector('[data-vb-unit="hours"]'),
      minutes: root.querySelector('[data-vb-unit="minutes"]'),
      seconds: root.querySelector('[data-vb-unit="seconds"]')
    };
    function pad(value) { return String(Math.max(0, value)).padStart(2, "0"); }
    function tick() {
      var remaining = Math.max(0, target - Date.now());
      var days = Math.floor(remaining / 86400000);
      var hours = Math.floor((remaining % 86400000) / 3600000);
      var minutes = Math.floor((remaining % 3600000) / 60000);
      var seconds = Math.floor((remaining % 60000) / 1000);
      if (values.days) values.days.textContent = pad(days);
      if (values.hours) values.hours.textContent = pad(hours);
      if (values.minutes) values.minutes.textContent = pad(minutes);
      if (values.seconds) values.seconds.textContent = pad(seconds);
      if (remaining <= 0) clearInterval(timer);
    }
    var timer = window.setInterval(tick, 1000);
    tick();
  }

  function animateCounter(root) {
    if (!root || root.dataset.vbReady === "1") return;
    root.dataset.vbReady = "1";
    var targetRaw = root.getAttribute("data-target") || "0";
    var target = parseFloat(String(targetRaw).replace(/[^0-9.-]/g, "")) || 0;
    var duration = parseInt(root.getAttribute("data-duration") || "1400", 10);
    var valueNode = root.querySelector(".vb-counter-value");
    if (!valueNode) return;
    var start = null;
    var started = false;
    function frame(time) {
      if (!start) start = time;
      var progress = Math.min(1, (time - start) / duration);
      var eased = 1 - Math.pow(1 - progress, 3);
      var current = Math.round(target * eased);
      valueNode.textContent = current.toLocaleString();
      if (progress < 1) requestAnimationFrame(frame);
      else valueNode.textContent = target.toLocaleString();
    }
    function startAnimation() {
      if (started) return;
      started = true;
      requestAnimationFrame(frame);
    }
    function inViewport() {
      var rect = root.getBoundingClientRect();
      return rect.top < window.innerHeight && rect.bottom > 0;
    }
    if ("IntersectionObserver" in window) {
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            observer.unobserve(root);
            startAnimation();
          }
        });
      }, { threshold: 0.25 });
      observer.observe(root);
    }
    // Fallback: algunos navegadores/iframes no disparan el observer; si el
    // contador esta visible se anima igualmente.
    window.setTimeout(function () {
      if (!started && inViewport()) startAnimation();
    }, 500);
    window.addEventListener("scroll", function () {
      if (!started && inViewport()) startAnimation();
    }, { passive: true });
  }

  /* ---------------------------------------------------------------------
     P1-10: motor de interacciones (click / hover / scroll).
     --------------------------------------------------------------------- */

  function cssEscape(value) {
    if (window.CSS && typeof window.CSS.escape === "function") {
      return window.CSS.escape(String(value));
    }
    return String(value).replace(/[^a-zA-Z0-9_-]/g, "\\$&");
  }

  function resolveInteractionTarget(target, self) {
    var raw = String(target || "").trim();
    if (!raw || raw === "self") return self;
    try {
      if (/^[#.\[]/.test(raw)) return document.querySelector(raw);
      return (
        document.querySelector(".vb-el-" + cssEscape(raw)) ||
        document.getElementById(raw) ||
        document.querySelector(raw)
      );
    } catch (error) {
      return null;
    }
  }

  function showInteractionTarget(target) {
    if (!target) return;
    var original = target.getAttribute("data-vb-original-display");
    target.style.display = original === null ? "" : original;
    try {
      if (window.getComputedStyle(target).display === "none") {
        target.style.display = "block";
      }
    } catch (error) {
      /* ignore */
    }
    target.removeAttribute("aria-hidden");
  }

  function hideInteractionTarget(target) {
    if (!target) return;
    if (!target.hasAttribute("data-vb-original-display")) {
      target.setAttribute("data-vb-original-display", target.style.display || "");
    }
    target.style.display = "none";
    target.setAttribute("aria-hidden", "true");
  }

  function isInteractionHidden(target) {
    if (!target) return false;
    if (target.style.display === "none") return true;
    try {
      return window.getComputedStyle(target).display === "none";
    } catch (error) {
      return false;
    }
  }

  function playInteractionAnimation(target, item) {
    if (!target) return;
    var name = item.animation || "fadeIn";
    var duration = item.duration || "0.6s";
    var delay = item.delay || "0s";
    target.style.animation = "none";
    void target.offsetWidth;
    target.style.animation = name + " " + duration + " " + delay + " both";
    var clear = function (event) {
      if (event.target !== target) return;
      target.style.animation = "";
      target.removeEventListener("animationend", clear);
    };
    target.addEventListener("animationend", clear);
  }

  function openInteractionPopup(popupId) {
    if (!popupId) return;
    if (typeof window.velocitaOpenPopup === "function") {
      window.velocitaOpenPopup(popupId);
      return;
    }
    var popup = document.getElementById("velocita-popup-" + popupId);
    if (!popup) return;
    var position = popup.getAttribute("data-position") || "center";
    popup.style.display = position === "center" || position === "fullscreen" ? "flex" : "block";
    popup.setAttribute("aria-hidden", "false");
    popup.dataset.open = "1";
    window.requestAnimationFrame(function () {
      popup.classList.add("is-open");
    });
    if (position === "center" || position === "fullscreen") {
      document.documentElement.classList.add("velocita-popup-open");
    }
  }

  function runInteraction(item, self) {
    var target = resolveInteractionTarget(item.target, self);
    var classes = String(item.className || "")
      .split(/\s+/)
      .filter(Boolean);

    switch (item.action) {
      case "open_popup":
        openInteractionPopup(item.popupId);
        break;
      case "scroll_to":
        if (target) {
          try {
            target.scrollIntoView({ behavior: "smooth", block: "start" });
          } catch (error) {
            target.scrollIntoView();
          }
        }
        break;
      case "show":
        showInteractionTarget(target);
        break;
      case "hide":
        hideInteractionTarget(target);
        break;
      case "toggle_visibility":
        if (isInteractionHidden(target)) showInteractionTarget(target);
        else hideInteractionTarget(target);
        break;
      case "add_class":
        if (target) classes.forEach(function (name) { target.classList.add(name); });
        break;
      case "remove_class":
        if (target) classes.forEach(function (name) { target.classList.remove(name); });
        break;
      case "toggle_class":
        if (target) classes.forEach(function (name) { target.classList.toggle(name); });
        break;
      case "play_animation":
        playInteractionAnimation(target, item);
        break;
      default:
        break;
    }
  }

  function bindElementInteractions(node) {
    if (!node || node.nodeType !== 1 || node.dataset.vbInteractionsReady === "1") return;
    var raw = node.getAttribute("data-vb-interactions");
    if (!raw) return;
    var list;
    try {
      list = JSON.parse(raw);
    } catch (error) {
      return;
    }
    if (!Array.isArray(list) || list.length === 0) return;
    node.dataset.vbInteractionsReady = "1";

    list.forEach(function (item) {
      if (!item || !item.trigger || !item.action) return;

      if (item.trigger === "click") {
        var onClick = function (event) {
          event.preventDefault();
          runInteraction(item, node);
          if (item.once) node.removeEventListener("click", onClick);
        };
        node.addEventListener("click", onClick);
        return;
      }

      if (item.trigger === "hover") {
        var onEnter = function () {
          runInteraction(item, node);
          if (item.once) node.removeEventListener("mouseenter", onEnter);
        };
        node.addEventListener("mouseenter", onEnter);
        return;
      }

      if (item.trigger === "scroll") {
        if (!("IntersectionObserver" in window)) {
          runInteraction(item, node);
          return;
        }
        var observer = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            runInteraction(item, node);
            if (item.once) observer.disconnect();
          });
        }, { threshold: 0.2 });
        observer.observe(node);
      }
    });
  }

  function initElementInteractions(root) {
    root = root || document;
    if (root.nodeType === 1 && root.matches && root.matches("[data-vb-interactions]")) {
      bindElementInteractions(root);
    }
    all(root, "[data-vb-interactions]").forEach(bindElementInteractions);
  }

  function init(root) {
    root = root || document;
    all(root, ".vb-carousel").forEach(function (node) {
      createSlider(node, {
        track: ".vb-carousel-track",
        prev: "[data-carousel-prev]",
        next: "[data-carousel-next]",
        dot: "[data-carousel-dot]"
      });
    });
    all(root, ".vb-image-slider").forEach(function (node) {
      createSlider(node, {
        track: ".vb-slider-track",
        prev: "[data-slider-prev]",
        next: "[data-slider-next]",
        dot: "[data-slider-dot]"
      });
    });
    all(root, "[data-vb-countdown]").forEach(initCountdown);
    all(root, "[data-vb-counter]").forEach(animateCounter);
    initElementInteractions(root);
  }

  // Delegated interactions: funcionan tambien con contenido inyectado (popups).
  document.addEventListener("click", function (event) {
    var header = event.target.closest(".vb-accordion-header");
    if (header) {
      event.preventDefault();
      var accordion = header.closest("[data-vb-accordion]");
      var panel = accordion ? accordion.querySelector(".vb-accordion-panel") : null;
      var icon = header.querySelector(".vb-accordion-icon");
      var open = header.getAttribute("aria-expanded") !== "true";
      header.setAttribute("aria-expanded", open ? "true" : "false");
      if (panel) panel.hidden = !open;
      if (accordion) accordion.classList.toggle("is-open", open);
      if (icon) icon.style.transform = open ? "rotate(180deg)" : "none";
      return;
    }

    var tab = event.target.closest("[data-vb-tab]");
    if (tab) {
      event.preventDefault();
      var tabs = tab.closest("[data-vb-tabs]");
      if (!tabs) return;
      var index = tab.getAttribute("data-vb-tab");
      all(tabs, "[data-vb-tab]").forEach(function (button) {
        var active = button === tab;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-selected", active ? "true" : "false");
        button.style.fontWeight = active ? "600" : "400";
        button.style.color = active ? "#6366f1" : "#64748b";
        button.style.borderBottom = active ? "2px solid #6366f1" : "2px solid transparent";
      });
      all(tabs, "[data-vb-tab-panel]").forEach(function (panelNode) {
        var active = panelNode.getAttribute("data-vb-tab-panel") === index;
        panelNode.hidden = !active;
        panelNode.classList.toggle("is-active", active);
      });
      return;
    }

    var dot = event.target.closest(".vb-hotspot__dot");
    if (dot) {
      event.preventDefault();
      var figure = dot.closest(".vb-hotspot");
      if (!figure) return;
      var expanded = dot.getAttribute("aria-expanded") === "true";
      all(figure, ".vb-hotspot__dot").forEach(function (other) {
        other.setAttribute("aria-expanded", "false");
        var otherPanel = document.getElementById(other.getAttribute("aria-controls"));
        if (otherPanel) otherPanel.hidden = true;
      });
      if (!expanded) {
        dot.setAttribute("aria-expanded", "true");
        var panel = document.getElementById(dot.getAttribute("aria-controls"));
        if (panel) {
          panel.hidden = false;
          try {
            panel.focus({ preventScroll: true });
          } catch (e) {
            panel.focus();
          }
        }
      }
    }
  }, false);

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    var openDot = document.querySelector('.vb-hotspot__dot[aria-expanded="true"]');
    if (!openDot) return;
    var panel = document.getElementById(openDot.getAttribute("aria-controls"));
    openDot.setAttribute("aria-expanded", "false");
    if (panel) panel.hidden = true;
    openDot.focus();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { init(document); });
  } else {
    init(document);
  }

  // Popups y contenido AJAX se insertan despues del primer init.
  if ("MutationObserver" in window) {
    var observeNewContent = function () {
      if (!document.body) return;
      var observer = new MutationObserver(function (mutations) {
        mutations.forEach(function (mutation) {
          Array.prototype.forEach.call(mutation.addedNodes, function (node) {
            if (node.nodeType === 1) initElementInteractions(node);
          });
        });
      });
      observer.observe(document.body, { childList: true, subtree: true });
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", observeNewContent);
    } else {
      observeNewContent();
    }
  }

  window.velocitaInitInteractions = init;
})();
