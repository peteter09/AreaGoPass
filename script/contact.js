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

      var templateParams = {
        username: data.get("name"),
        email: data.get("email"),
        company: data.get("company"),
        message: data.get("message"),
        user_id: state.user.id
      };

      try {
        const response = await emailjs.send(
          'service_tvxr0kd',
          'template_ne60ce4',
          templateParams
        );

        if (response.status === 200) {
          form.reset();
          message.textContent = "Message sent successfully!";
        }
      } catch (error) {
        console.error("EmailJS Error:", error);
        message.textContent = "Failed to send message. Please try again.";
      } finally {
        submitBtn.disabled = false;
      }
    });
  }

  window.addEventListener("load", boot);
})();
