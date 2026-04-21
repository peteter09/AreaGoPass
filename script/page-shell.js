(function () {
  function setMenuBehavior() {
    var menuToggle = document.getElementById("menuToggle");
    var navMenu = document.getElementById("navMenu");
    if (!menuToggle || !navMenu) return;
    menuToggle.onclick = function () {
      navMenu.classList.toggle("active");
      menuToggle.classList.toggle("open");
    };
  }

  async function boot() {
    setMenuBehavior();
    if (window.AGPApp) {
      await window.AGPApp.enhanceShell();
    }
  }

  window.addEventListener("load", boot);
})();
