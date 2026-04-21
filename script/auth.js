(function () {
  if (window.authInitialized) return;
  window.authInitialized = true;

  var client = (window.supabase && window.AGP_SUPABASE)
    ? window.supabase.createClient(window.AGP_SUPABASE.url, window.AGP_SUPABASE.anonKey)
    : null;

  if (!client) {
    console.error("Supabase not configured");
    return;
  }

  function $(id) {
    return document.getElementById(id);
  }

  function getNextUrl() {
    var params = new URLSearchParams(window.location.search);
    var next = params.get("next") || "/pages/home.html";
    if (next.indexOf("http://") === 0 || next.indexOf("https://") === 0) {
      try {
        var parsed = new URL(next);
        return parsed.pathname + parsed.search + parsed.hash;
      } catch (err) {
        return "/pages/home.html";
      }
    }
    if (next.charAt(0) !== "/") {
      if (next.indexOf("pages/") === 0) return "/" + next;
      return "/pages/" + next.replace(/^\.?\//, "");
    }
    return next;
  }

  function showMsg(id, text, type) {
    var el = $(id);
    if (!el) return;
    el.textContent = text || "";
    el.className = "auth-msg " + (type || "");
  }

  function setLoading(form, state) {
    var btn = form ? form.querySelector(".btn-submit") : null;
    if (!btn) return;
    btn.disabled = !!state;
    btn.style.opacity = state ? "0.7" : "1";
  }

  async function resolveEmail(identifier) {
    if (identifier.indexOf("@") === -1) {
      throw new Error("กรุณาเข้าสู่ระบบด้วยอีเมล");
    }
    return identifier.toLowerCase();
  }

  async function ensureProfile(user, email, username) {
    if (!user) return;

    try {
      await client.from("profiles").upsert([{
        id: user.id,
        email: email || user.email || null,
        username: username || (user.user_metadata && user.user_metadata.username) || null,
      }], { onConflict: "id" });
    } catch (err) {
      console.warn("Profile upsert skipped:", err);
    }
  }

  async function redirectIfSignedIn() {
    try {
      var sessionRes = await client.auth.getSession();
      var session = sessionRes.data && sessionRes.data.session ? sessionRes.data.session : null;
      if (session && session.user) {
        window.location.href = getNextUrl();
      }
    } catch (err) {
      console.warn("Session check failed:", err);
    }
  }

  function setupTabs() {
    var tabSignIn = $("tabSignIn");
    var tabSignUp = $("tabSignUp");
    var signInForm = $("signInForm");
    var signUpForm = $("signUpForm");
    if (!tabSignIn || !tabSignUp || !signInForm || !signUpForm) return;

    tabSignIn.onclick = function () {
      tabSignIn.classList.add("active");
      tabSignUp.classList.remove("active");
      signInForm.classList.add("visible");
      signUpForm.classList.remove("visible");
    };

    tabSignUp.onclick = function () {
      tabSignUp.classList.add("active");
      tabSignIn.classList.remove("active");
      signUpForm.classList.add("visible");
      signInForm.classList.remove("visible");
    };
  }

  function setupPasswordToggles() {
    document.querySelectorAll(".toggle-pw").forEach(function (btn) {
      btn.onclick = function () {
        var input = document.getElementById(btn.dataset.target);
        if (!input) return;
        input.type = input.type === "password" ? "text" : "password";
      };
    });
  }

  function setupSignIn() {
    var signInForm = $("signInForm");
    if (!signInForm) return;

    signInForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      showMsg("signInMessage", "", "");

      var formData = new FormData(signInForm);
      var identifier = String(formData.get("identifier") || "").trim();
      var password = String(formData.get("password") || "");

      if (!identifier || !password) {
        showMsg("signInMessage", "กรอกข้อมูลให้ครบ", "error");
        return;
      }

      setLoading(signInForm, true);
      showMsg("signInMessage", "กำลังเข้าสู่ระบบ...", "");

      try {
        var email = await resolveEmail(identifier);
        var signInRes = await client.auth.signInWithPassword({
          email: email,
          password: password
        });

        if (signInRes.error) {
          throw signInRes.error;
        }

        await ensureProfile(signInRes.data && signInRes.data.user, email, "");
        showMsg("signInMessage", "เข้าสู่ระบบสำเร็จ", "success");

        window.setTimeout(function () {
          window.location.href = getNextUrl();
        }, 400);
      } catch (err) {
        showMsg("signInMessage", err.message || "เข้าสู่ระบบไม่สำเร็จ", "error");
        setLoading(signInForm, false);
      }
    });
  }

  function setupSignUp() {
    var signUpForm = $("signUpForm");
    if (!signUpForm) return;

    signUpForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      showMsg("signUpMessage", "", "");

      var formData = new FormData(signUpForm);
      var email = String(formData.get("email") || "").trim().toLowerCase();
      var username = String(formData.get("username") || "").trim().toLowerCase();
      var password = String(formData.get("password") || "");
      var confirm = String(formData.get("password_confirm") || "");

      if (!email || !username || !password || !confirm) {
        showMsg("signUpMessage", "กรอกข้อมูลให้ครบ", "error");
        return;
      }

      if (username.length < 3) {
        showMsg("signUpMessage", "username ต้องมีอย่างน้อย 3 ตัวอักษร", "error");
        return;
      }

      if (!/^[a-z0-9_]+$/.test(username)) {
        showMsg("signUpMessage", "username ใช้ได้แค่ a-z 0-9 _", "error");
        return;
      }

      if (password.length < 6) {
        showMsg("signUpMessage", "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร", "error");
        return;
      }

      if (password !== confirm) {
        showMsg("signUpMessage", "รหัสผ่านไม่ตรงกัน", "error");
        return;
      }

      setLoading(signUpForm, true);
      showMsg("signUpMessage", "กำลังสร้างบัญชี...", "");

      try {
        var signUpRes = await client.auth.signUp({
          email: email,
          password: password,
          options: {
            data: {
              username: username
            }
          }
        });

        if (signUpRes.error) {
          throw signUpRes.error;
        }

        var user = signUpRes.data ? signUpRes.data.user : null;
        var session = signUpRes.data ? signUpRes.data.session : null;

        await ensureProfile(user, email, username);

        if (session) {
          showMsg("signUpMessage", "สมัครสมาชิกสำเร็จ กำลังพาเข้าสู่ระบบ...", "success");
          window.setTimeout(function () {
            window.location.href = getNextUrl();
          }, 500);
          return;
        }

        showMsg("signUpMessage", "สมัครสมาชิกสำเร็จ กรุณาตรวจอีเมลเพื่อยืนยันบัญชี แล้วค่อยเข้าสู่ระบบ", "success");
        signUpForm.reset();
        setLoading(signUpForm, false);
      } catch (err) {
        showMsg("signUpMessage", err.message || "สมัครสมาชิกไม่สำเร็จ", "error");
        setLoading(signUpForm, false);
      }
    });
  }

  async function boot() {
    await redirectIfSignedIn();
    setupTabs();
    setupPasswordToggles();
    setupSignIn();
    setupSignUp();
  }

  boot();
})();
