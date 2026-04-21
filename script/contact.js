(function () {
  var form = document.getElementById("contactForm");
  var message = document.getElementById("contactMessage");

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
    var state = await window.AGPApp.enhanceShell();
    if (!form) return;

    form.addEventListener("submit", async function (e) {
      e.preventDefault();

      if (!state.user) {
        message.textContent = "Please sign in before sending a message.";
        window.AGPApp.goToAuth();
        return;
      }

      var submitBtn = form.querySelector("button[type='submit']");
      submitBtn.disabled = true;
      message.textContent = "Sending...";

      var data = new FormData(form);
      var payload = {
        user_id: state.user.id,
        name: data.get("name"),
        email: data.get("email"),
        company: data.get("company"),
        message: data.get("message"),
        created_at: new Date().toISOString()
      };

      var res = await state.client.from("contact_messages").insert([payload]);

      if (res.error) {
        message.textContent = "Could not send message: " + res.error.message;
        submitBtn.disabled = false;
        return;
      }

      form.reset();
      message.textContent = "Message sent. Our team will contact you soon.";
      submitBtn.disabled = false;
    });
  }

  window.addEventListener("load", boot);
})();
