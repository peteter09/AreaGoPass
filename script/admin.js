(function () {
  var state = null;
  var users = [];
  var events = [];
  var tickets = [];

  function $(id) {
    return document.getElementById(id);
  }

  function setMenuBehavior() {
    var menuToggle = $("menuToggle");
    var navMenu = $("navMenu");
    if (!menuToggle || !navMenu) return;
    menuToggle.onclick = function () {
      navMenu.classList.toggle("active");
      menuToggle.classList.toggle("open");
    };
  }

  function setTabs() {
    var tabs = Array.from(document.querySelectorAll(".admin-tab"));
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        tabs.forEach(function (item) { item.classList.remove("active"); });
        Array.from(document.querySelectorAll(".admin-tab-panel")).forEach(function (panel) {
          panel.classList.remove("active");
        });
        tab.classList.add("active");
        $("adminTab" + tab.dataset.tab.charAt(0).toUpperCase() + tab.dataset.tab.slice(1)).classList.add("active");
      });
    });
  }

  async function loadUsers() {
    var res = await state.client
      .from("profiles")
      .select("id, username, email, role, created_at")
      .order("created_at", { ascending: false });
    users = res.data || [];
    var list = $("adminUsersList");
    if (!users.length) {
      list.innerHTML = "<p class=\"admin-empty\">No users found.</p>";
      return;
    }
    list.innerHTML = users.map(function (user) {
      return "<article class=\"admin-card\" data-user-id=\"" + user.id + "\">" +
        "<strong>" + (user.username || user.email || "Unnamed user") + "</strong>" +
        "<span>" + (user.email || "-") + "</span>" +
        "<p>Role: " + (user.role || "user") + "</p>" +
        "</article>";
    }).join("");

    Array.from(list.querySelectorAll("[data-user-id]")).forEach(function (el) {
      el.addEventListener("click", function () {
        Array.from(list.querySelectorAll(".admin-card")).forEach(function (item) { item.classList.remove("active"); });
        el.classList.add("active");
        renderUserDetail(el.dataset.userId);
      });
    });
  }

  function renderUserDetail(userId) {
    var target = users.find(function (item) { return item.id === userId; });
    if (!target) return;
    $("adminUserDetail").innerHTML =
      "<h3>User detail</h3>" +
      "<div class=\"admin-kv\">" +
      "<div><strong>Username</strong><span>" + (target.username || "-") + "</span></div>" +
      "<div><strong>Email</strong><span>" + (target.email || "-") + "</span></div>" +
      "<div><strong>Role</strong><span>" + (target.role || "user") + "</span></div>" +
      "<div><strong>Created</strong><span>" + (target.created_at ? new Date(target.created_at).toLocaleString() : "-") + "</span></div>" +
      "</div>";
  }

  async function loadEvents() {
    var res = await state.client
      .from("events")
      .select("id, title, category, venue, event_date, price, description")
      .order("event_date", { ascending: true });
    events = res.data || [];
    var list = $("adminEventsList");
    if (!events.length) {
      list.innerHTML = "<p class=\"admin-empty\">No events found.</p>";
      return;
    }
    list.innerHTML = events.map(function (event) {
      return "<article class=\"admin-card\" data-event-id=\"" + event.id + "\">" +
        "<strong>" + (event.title || "Untitled event") + "</strong>" +
        "<span>" + (event.venue || "-") + "</span>" +
        "<p>" + new Date(event.event_date).toLocaleString() + "</p>" +
        "</article>";
    }).join("");

    Array.from(list.querySelectorAll("[data-event-id]")).forEach(function (el) {
      el.addEventListener("click", function () {
        Array.from(list.querySelectorAll(".admin-card")).forEach(function (item) { item.classList.remove("active"); });
        el.classList.add("active");
        renderEventDetail(el.dataset.eventId);
      });
    });
  }

  function renderEventDetail(eventId) {
    var target = events.find(function (item) { return String(item.id) === String(eventId); });
    if (!target) return;
    $("adminEventDetail").innerHTML =
      "<h3>Edit event</h3>" +
      "<div class=\"admin-inline-form\">" +
      "<input id=\"adminEventTitle\" type=\"text\" value=\"" + (target.title || "").replace(/"/g, "&quot;") + "\">" +
      "<input id=\"adminEventVenue\" type=\"text\" value=\"" + (target.venue || "").replace(/"/g, "&quot;") + "\">" +
      "<textarea id=\"adminEventDescription\">" + (target.description || "") + "</textarea>" +
      "<button id=\"adminEventSave\" class=\"admin-btn primary\" type=\"button\">Save Event</button>" +
      "</div>";

    $("adminEventSave").onclick = async function () {
      await state.client
        .from("events")
        .update({
          title: $("adminEventTitle").value.trim(),
          venue: $("adminEventVenue").value.trim(),
          description: $("adminEventDescription").value.trim()
        })
        .eq("id", target.id);
      await loadEvents();
      renderEventDetail(target.id);
    };
  }

  async function loadTickets() {
    var res = await state.client
      .from("ticket_orders")
      .select("id, event_id, user_id, full_name, email, quantity, status, rejection_reason, created_at")
      .order("created_at", { ascending: false });
    tickets = res.data || [];
    var list = $("adminTicketsList");
    if (!tickets.length) {
      list.innerHTML = "<p class=\"admin-empty\">No ticket requests found.</p>";
      return;
    }
    list.innerHTML = tickets.map(function (ticket) {
      return "<article class=\"admin-card\" data-ticket-id=\"" + ticket.id + "\">" +
        "<strong>" + (ticket.full_name || ticket.email || "Unknown buyer") + "</strong>" +
        "<span>Status: " + (ticket.status || "Pending") + "</span>" +
        "<p>Qty: " + (ticket.quantity || 1) + " • " + new Date(ticket.created_at).toLocaleString() + "</p>" +
        "</article>";
    }).join("");

    Array.from(list.querySelectorAll("[data-ticket-id]")).forEach(function (el) {
      el.addEventListener("click", function () {
        Array.from(list.querySelectorAll(".admin-card")).forEach(function (item) { item.classList.remove("active"); });
        el.classList.add("active");
        renderTicketDetail(el.dataset.ticketId);
      });
    });
  }

  function renderTicketDetail(ticketId) {
    var target = tickets.find(function (item) { return String(item.id) === String(ticketId); });
    if (!target) return;
    var canReject = (target.status || "Pending").toLowerCase() !== "rejected";
    $("adminTicketDetail").innerHTML =
      "<h3>Ticket detail</h3>" +
      "<div class=\"admin-kv\">" +
      "<div><strong>Buyer</strong><span>" + (target.full_name || "-") + "</span></div>" +
      "<div><strong>Email</strong><span>" + (target.email || "-") + "</span></div>" +
      "<div><strong>Quantity</strong><span>" + (target.quantity || 1) + "</span></div>" +
      "<div><strong>Status</strong><span>" + (target.status || "Pending") + "</span></div>" +
      "<div><strong>Rejected reason</strong><span>" + (target.rejection_reason || "-") + "</span></div>" +
      "</div>" +
      (canReject ? (
        "<div class=\"admin-reason-box\">" +
        "<textarea id=\"ticketRejectReason\" placeholder=\"Reason for rejection\"></textarea>" +
        "<div class=\"admin-actions-row\">" +
        "<button id=\"ticketRejectBtn\" class=\"admin-btn danger\" type=\"button\">Reject Ticket</button>" +
        "</div>" +
        "</div>"
      ) : "");

    if (canReject) {
      $("ticketRejectBtn").onclick = function () {
        rejectTicket(target.id);
      };
    }
  }

  async function rejectTicket(ticketId) {
    var reasonEl = $("ticketRejectReason");
    var reason = reasonEl ? reasonEl.value.trim() : "";
    if (!reason) {
      reason = window.prompt("Reason for rejection", "");
      reason = reason ? reason.trim() : "";
    }
    if (!reason) {
      alert("Reason for rejection is required.");
      return;
    }

    var target = tickets.find(function (item) { return String(item.id) === String(ticketId); });
    if (!target) return;

    var res = await state.client
      .from("ticket_orders")
      .update({
        status: "Rejected",
        rejection_reason: reason,
        rejected_at: new Date().toISOString(),
        rejected_by: state.user.id
      })
      .eq("id", ticketId);

    if (res.error) {
      alert("Failed to reject ticket: " + res.error.message);
      return;
    }

    if (target.user_id) {
      await state.client
        .from("notifications")
        .insert([{
          user_id: target.user_id,
          title: "Ticket request rejected",
          message: "Your ticket request was rejected. Reason: " + reason,
          type: "ticket_rejected",
          is_read: false
        }]);
    }

    await loadTickets();
    renderTicketDetail(ticketId);
  }

  async function boot() {
    state = await window.AGPApp.requireAdmin();
    if (!state) return;
    await window.AGPApp.enhanceShell();
    setMenuBehavior();
    setTabs();
    await Promise.all([loadUsers(), loadEvents(), loadTickets()]);
  }

  window.addEventListener("load", boot);
})();
