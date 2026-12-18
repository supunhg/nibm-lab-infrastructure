// NIBM theme helpers for MeshCentral. Cosmetic only: no server calls, no behaviour changes.
(function () {
  function ready(fn) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn); else fn(); }
  ready(function () {
    // Login page: show single sign-on as a labelled button (SEAT outline style) instead of a bare 32px icon.
    function dressSso() {
      var links = document.querySelectorAll("#authStrategies a[id^='auth-']");
      for (var i = 0; i < links.length; i++) {
        var a = links[i];
        if (a.style.display === "none") continue;
        // MeshCentral sets the configured buttonText as the title in startup() (body onload),
        // which runs after this first pass, so refresh the label text on every pass.
        var s = a.querySelector("span.n-sso-label");
        if (!s) { s = document.createElement("span"); s.className = "n-sso-label"; a.appendChild(s); }
        s.textContent = a.getAttribute("title") || "Single sign-on";
        a.classList.add("n-sso");
      }
    }
    if (document.body && document.body.classList.contains("login")) {
      dressSso(); setTimeout(dressSso, 50); setTimeout(dressSso, 400); window.addEventListener("load", dressSso);
    }
  });
})();
