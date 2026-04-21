(function () {
  function createClient() {
    if (!window.supabase || !window.AGP_SUPABASE) return null;
    var cfg = window.AGP_SUPABASE;
    if (!cfg.url || !cfg.anonKey || cfg.url.indexOf("YOUR_SUPABASE") === 0) return null;
    return window.supabase.createClient(cfg.url, cfg.anonKey);
  }

  var client = createClient();

  function pagePath(name) {
    return "/pages/" + name + ".html";
  }

  function currentRelativePath() {
    var path = window.location.pathname.split("\\").join("/");
    if (!path || path === "/") return "/";
    return path;
  }

  function buildNextPath() {
    return currentRelativePath() + window.location.search + window.location.hash;
  }

  function authPathWithNext() {
    return pagePath("auth") + "?next=" + encodeURIComponent(buildNextPath());
  }

  async function getAuthState() {
    if (!client) return { client: null, user: null, profile: null };

    var authRes = await client.auth.getUser();
    var user = authRes.data && authRes.data.user ? authRes.data.user : null;
    if (!user) return { client: client, user: null, profile: null };

    var profileRes = await client
      .from("profiles")
      .select("id, username, email, role")
      .eq("id", user.id)
      .maybeSingle();

    return {
      client: client,
      user: user,
      profile: profileRes.data || null
    };
  }

  function goToAuth() {
    window.location.href = authPathWithNext();
  }

  function createNotificationShell() {
    var navActions = document.querySelector(".nav-actions");
    if (!navActions || document.getElementById("notificationBell")) return;

    var wrap = document.createElement("div");
    wrap.className = "notification-wrap";
    wrap.innerHTML =
      "<button id=\"notificationBell\" class=\"notify-bell-btn\" type=\"button\" aria-label=\"Notifications\">" +
      "<span class=\"notify-bell-icon\">&#128276;</span>" +
      "<span id=\"notificationCount\" class=\"notify-bell-count\" hidden>0</span>" +
      "</button>" +
      "<div id=\"notificationPanel\" class=\"notification-panel hidden\">" +
      "<div class=\"notification-panel-head\">" +
      "<strong>Notifications</strong>" +
      "<button id=\"markNotificationsRead\" type=\"button\">Mark all read</button>" +
      "</div>" +
      "<div id=\"notificationList\" class=\"notification-list\"><p class=\"notification-empty\">No notifications yet.</p></div>" +
      "</div>";

    navActions.insertBefore(wrap, navActions.firstChild);
  }

  function createAdminLink() {
    var navMenu = document.getElementById("navMenu") || document.querySelector("nav");
    if (!navMenu || document.getElementById("adminNavLink")) return;
    var link = document.createElement("a");
    link.id = "adminNavLink";
    link.href = "/admin/";
    link.textContent = "Admin";
    navMenu.appendChild(link);
  }

  async function loadNotifications(state) {
    var listEl = document.getElementById("notificationList");
    var countEl = document.getElementById("notificationCount");
    if (!listEl || !countEl) return;

    if (!state.user || !state.client) {
      listEl.innerHTML = "<p class=\"notification-empty\">Sign in to see notifications.</p>";
      countEl.hidden = true;
      return;
    }

    var res = await state.client
      .from("notifications")
      .select("id, title, message, is_read, created_at")
      .eq("user_id", state.user.id)
      .order("created_at", { ascending: false })
      .limit(8);

    if (res.error || !res.data || res.data.length === 0) {
      listEl.innerHTML = "<p class=\"notification-empty\">No notifications yet.</p>";
      countEl.hidden = true;
      return;
    }

    var unread = res.data.filter(function (item) { return !item.is_read; }).length;
    countEl.hidden = unread === 0;
    countEl.textContent = unread;

    listEl.innerHTML = res.data.map(function (item) {
      return "<article class=\"notification-item" + (item.is_read ? "" : " unread") + "\" data-id=\"" + item.id + "\">" +
        "<strong>" + item.title + "</strong>" +
        "<p>" + item.message + "</p>" +
        "<span>" + new Date(item.created_at).toLocaleString() + "</span>" +
        "</article>";
    }).join("");
  }

  async function markAllNotificationsRead(state) {
    if (!state.user || !state.client) return;
    await state.client
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", state.user.id)
      .eq("is_read", false);
    await loadNotifications(state);
  }

  function bindNotificationPanel(state) {
    var bell = document.getElementById("notificationBell");
    var panel = document.getElementById("notificationPanel");
    var markRead = document.getElementById("markNotificationsRead");
    if (!bell || !panel || !markRead) return;
    if (bell.dataset.bound === "true") return;
    bell.dataset.bound = "true";

    bell.addEventListener("click", function () {
      panel.classList.toggle("hidden");
    });

    markRead.addEventListener("click", function () {
      markAllNotificationsRead(state);
    });

    document.addEventListener("click", function (event) {
      if (!panel.contains(event.target) && !bell.contains(event.target)) {
        panel.classList.add("hidden");
      }
    });
  }

  function syncAuthButton(state) {
    var authBtn = document.getElementById("authBtn");
    if (!authBtn) return;

    var authPageLink = authPathWithNext();
    var isThai = currentRelativePath() !== pagePath("admin");
    var signInLabel = isThai ? "เข้าสู่ระบบ" : "Sign in";
    var signOutLabel = isThai ? "ออกจากระบบ" : "Sign out";

    if (state.user && state.client) {
      authBtn.textContent = signOutLabel;
      authBtn.href = "#";
      authBtn.onclick = async function (e) {
        e.preventDefault();
        await state.client.auth.signOut();
        window.location.href = pagePath("auth");
      };
      return;
    }

    authBtn.textContent = signInLabel;
    authBtn.href = authPageLink;
    authBtn.onclick = null;
  }

  async function enhanceShell() {
    var state = await getAuthState();
    createNotificationShell();
    syncAuthButton(state);
    if (state.profile && state.profile.role === "admin") {
      createAdminLink();
    }
    await loadNotifications(state);
    bindNotificationPanel(state);
    return state;
  }

  async function requireAuth() {
    var state = await getAuthState();
    if (!state.user) {
      goToAuth();
      return null;
    }
    return state;
  }

  async function requireAdmin() {
    var state = await requireAuth();
    if (!state) return null;
    if (!state.profile || state.profile.role !== "admin") {
      window.location.href = pagePath("home");
      return null;
    }
    return state;
  }

  window.AGPApp = {
    createClient: createClient,
    getAuthState: getAuthState,
    enhanceShell: enhanceShell,
    requireAuth: requireAuth,
    requireAdmin: requireAdmin,
    goToAuth: goToAuth,
    pagePath: pagePath,
    buildNextPath: buildNextPath
  };
})();
