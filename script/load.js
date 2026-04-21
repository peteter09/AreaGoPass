(function () {
  var root = document.documentElement;
  var loader = document.getElementById("pageLoader");

  function escapeHTML(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function waitForAssets() {
    var fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
    return Promise.all([fontsReady]);
  }

  function revealApp() {
    loader.classList.add("hidden");
  }

  async function boot() {
    try {
      await waitForAssets();
    } catch (err) { }
    finally {
      revealApp();
    }
  }

  window.addEventListener("load", boot);
})();
