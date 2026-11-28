/* P1-11 Velocita motion engine (vanilla JS). */
(function () {
  "use strict";

  var reduceMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer =
    window.matchMedia && window.matchMedia("(pointer: fine)").matches;
  var tabletQuery =
    window.matchMedia && window.matchMedia("(max-width: 768px)");
  var items = [];
  var ticking = false;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function num(value, fallback) {
    var parsed = parseFloat(value);
    return isNaN(parsed) ? fallback : parsed;
  }

  function allowsMotion(el) {
    if (reduceMotion) return false;
    var mobileAllowed = el.getAttribute("data-vb-motion-mobile") === "1";
    if (tabletQuery && tabletQuery.matches && !mobileAllowed) return false;
    return true;
  }

  function readScrollMotion(el) {
    var raw = el.getAttribute("data-vb-scroll-motion");
    if (!raw) return {};
    try {
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (error) {
      return {};
    }
  }

  function resetItem(item) {
    var el = item.el;
    el.style.transform = "";
    el.style.filter = item.baseFilter || "";
    el.style.opacity = item.baseOpacity !== 1 ? String(item.baseOpacity) : "";
    el.style.willChange = "";
  }

  function applyItem(item) {
    var el = item.el;
    if (!allowsMotion(el)) {
      resetItem(item);
      return;
    }

    var rect = el.getBoundingClientRect();
    var vh = window.innerHeight || document.documentElement.clientHeight || 1;
    var progress = clamp((vh - rect.top) / Math.max(1, vh + rect.height), 0, 1);
    var signed = (progress - 0.5) * 2;

    var x = num(item.scroll.x, 0) * signed;
    var y = num(item.scroll.y, 0) * signed;
    var rotate = num(item.scroll.rotate, 0) * signed;
    var scale = item.scroll.scale ? 1 + (num(item.scroll.scale, 1) - 1) * progress : 1;
    var blur = item.scroll.blur ? Math.max(0, num(item.scroll.blur, 0)) * progress : 0;
    var opacityFactor = item.scroll.opacity
      ? 1 - (1 - clamp(num(item.scroll.opacity, 1), 0, 1)) * progress
      : 1;

    if (item.parallax !== 0) {
      var center = (rect.top + rect.height / 2 - vh / 2) / Math.max(1, vh);
      var parallax = center * item.parallax * 100;
      if (item.parallaxAxis === "x") x += parallax;
      else y += parallax;
    }

    x += item.state.mouseX;
    y += item.state.mouseY;

    var transform = "";
    if (item.tilt > 0) transform += "perspective(900px) ";
    if (item.baseTransform) transform += item.baseTransform + " ";
    transform += "translate3d(" + x.toFixed(2) + "px," + y.toFixed(2) + "px,0)";
    if (item.tilt > 0) {
      transform +=
        " rotateX(" +
        item.state.rotateX.toFixed(2) +
        "deg) rotateY(" +
        item.state.rotateY.toFixed(2) +
        "deg)";
    }
    if (Math.abs(rotate) > 0.01) {
      transform += " rotate(" + rotate.toFixed(2) + "deg)";
    }
    if (Math.abs(scale - 1) > 0.001) {
      transform += " scale(" + scale.toFixed(4) + ")";
    }
    el.style.transform = transform;

    if (blur > 0.01) {
      el.style.filter = (item.baseFilter ? item.baseFilter + " " : "") + "blur(" + blur.toFixed(2) + "px)";
    } else {
      el.style.filter = item.baseFilter || "";
    }

    if (opacityFactor < 0.999) {
      el.style.opacity = String(clamp(item.baseOpacity * opacityFactor, 0, 1));
    } else {
      el.style.opacity = item.baseOpacity !== 1 ? String(item.baseOpacity) : "";
    }

    el.style.willChange = "transform";
    if (blur > 0.01) el.style.willChange += ", filter";
    if (opacityFactor < 0.999) el.style.willChange += ", opacity";
  }

  function requestUpdate() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      ticking = false;
      items.forEach(applyItem);
    });
  }

  function bindMouse(item) {
    if (item.tilt <= 0 && item.track <= 0) return;
    var el = item.el;

    el.addEventListener(
      "pointermove",
      function (event) {
        if (!finePointer || !allowsMotion(el)) return;
        if (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "pen") return;
        var rect = el.getBoundingClientRect();
        var nx = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        var ny = ((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
        nx = clamp(nx, -1, 1);
        ny = clamp(ny, -1, 1);
        item.state.rotateX = -ny * item.tilt;
        item.state.rotateY = nx * item.tilt;
        item.state.mouseX = nx * item.track;
        item.state.mouseY = ny * item.track;
        applyItem(item);
      },
      { passive: true }
    );

    el.addEventListener(
      "pointerleave",
      function () {
        item.state.rotateX = 0;
        item.state.rotateY = 0;
        item.state.mouseX = 0;
        item.state.mouseY = 0;
        applyItem(item);
      },
      { passive: true }
    );
  }

  function initMotion(el) {
    if (!el || el.nodeType !== 1 || el.dataset.vbMotionReady === "1") return;
    var scroll = readScrollMotion(el);
    var parallax = num(el.getAttribute("data-vb-parallax"), 0);
    var tilt = Math.max(0, num(el.getAttribute("data-vb-mouse-tilt"), 0));
    var track = Math.max(0, num(el.getAttribute("data-vb-mouse-track"), 0));
    var hasScroll = Object.keys(scroll).length > 0;
    if (!hasScroll && parallax === 0 && tilt <= 0 && track <= 0) return;

    var computed = window.getComputedStyle(el);
    var hasEntrance =
      el.getAttribute("data-vb-entrance") || el.getAttribute("data-vb-animate-viewport") === "1";
    var baseTransform =
      !hasEntrance && computed.transform && computed.transform !== "none"
        ? computed.transform
        : "";

    el.dataset.vbMotionReady = "1";
    var item = {
      el: el,
      scroll: scroll,
      parallax: parallax,
      parallaxAxis: el.getAttribute("data-vb-parallax-axis") === "x" ? "x" : "y",
      tilt: tilt,
      track: track,
      baseTransform: baseTransform,
      baseFilter: computed.filter && computed.filter !== "none" ? computed.filter : "",
      baseOpacity: el.style.opacity ? clamp(num(el.style.opacity, 1), 0, 1) : 1,
      state: { mouseX: 0, mouseY: 0, rotateX: 0, rotateY: 0 },
    };
    items.push(item);
    bindMouse(item);
    applyItem(item);
  }

  function initMotionTree(root) {
    root = root || document;
    if (root.nodeType === 1 && root.matches) {
      initMotion(root);
    }
    Array.prototype.forEach.call(
      (root.querySelectorAll
        ? root.querySelectorAll(
            "[data-vb-scroll-motion],[data-vb-parallax],[data-vb-mouse-tilt],[data-vb-mouse-track]"
          )
        : []),
      initMotion
    );
  }

  function initEntrance() {
    var nodes = document.querySelectorAll(
      "[data-vb-entrance],[data-vb-animate-viewport]"
    );
    if (!nodes.length) return;

    if (reduceMotion || !("IntersectionObserver" in window)) {
      Array.prototype.forEach.call(nodes, function (node) {
        if (node.dataset.vbEntranceReady === "1") return;
        node.dataset.vbEntranceReady = "1";
        node.classList.add("vb-animated");
      });
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var node = entry.target;
          node.classList.add("vb-animated");
          if (node.getAttribute("data-vb-entrance")) {
            var name = node.getAttribute("data-vb-entrance") || "fadeIn";
            var duration = node.getAttribute("data-vb-duration") || "0.6s";
            var delay = node.getAttribute("data-vb-delay") || "0s";
            node.style.animation = name + " " + duration + " " + delay + " both";
          }
          observer.unobserve(node);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );

    Array.prototype.forEach.call(nodes, function (node) {
      if (node.dataset.vbEntranceReady === "1") return;
      node.dataset.vbEntranceReady = "1";
      observer.observe(node);
    });
  }

  function init(root) {
    initMotionTree(root);
    initEntrance();
    requestUpdate();
  }

  function initAll() {
    init(document);
    window.addEventListener("scroll", requestUpdate, { passive: true, capture: true });
    window.addEventListener("resize", requestUpdate, { passive: true });
    if (tabletQuery && tabletQuery.addEventListener) {
      tabletQuery.addEventListener("change", requestUpdate);
    }
    if ("MutationObserver" in window) {
      var observer = new MutationObserver(function (mutations) {
        mutations.forEach(function (mutation) {
          Array.prototype.forEach.call(mutation.addedNodes, function (node) {
            if (node.nodeType === 1) initMotionTree(node);
          });
        });
        initEntrance();
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
  } else {
    initAll();
  }

  window.velocitaInitMotion = init;
})();
