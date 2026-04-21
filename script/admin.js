(function () {
  var state = null;
  var users = [];
  var events = [];
  var tickets = [];

  // --- Utility Functions ---
  function $(id) {
    return document.getElementById(id);
  }

  // ฟังก์ชันป้องกัน XSS และรักษาความสะอาดของ HTML
  function escapeHTML(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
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

  // --- Users Logic ---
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
        "<strong>" + escapeHTML(user.username || user.email || "Unnamed user") + "</strong>" +
        "<span>" + escapeHTML(user.email || "-") + "</span>" +
        "<p>Role: " + escapeHTML(user.role || "user") + "</p>" +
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
      "<div><strong>Username</strong><span>" + escapeHTML(target.username || "-") + "</span></div>" +
      "<div><strong>Email</strong><span>" + escapeHTML(target.email || "-") + "</span></div>" +
      "<div><strong>Role</strong><span>" + escapeHTML(target.role || "user") + "</span></div>" +
      "<div><strong>Created</strong><span>" + (target.created_at ? new Date(target.created_at).toLocaleString() : "-") + "</span></div>" +
      "</div>";
  }

  // --- Events Logic ---
  async function loadEvents() {
    var res = await state.client
      .from("events")
      .select("id, title, category, venue, event_date, price, image_url")
      .order("event_date", { ascending: true });
    events = res.data || [];
    var list = $("adminEventsList");
    if (!events.length) {
      list.innerHTML = "<p class=\"admin-empty\">No events found.</p>";
      return;
    }
    list.innerHTML = events.map(function (event) {
      return "<article class=\"admin-card\" data-event-id=\"" + event.id + "\">" +
        "<strong>" + escapeHTML(event.title || "Untitled event") + "</strong>" +
        "<span>" + escapeHTML(event.venue || "-") + "</span>" +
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

    var dateValue = target.event_date ? target.event_date.split('T')[0] : "";

    // แก้ไข Syntax Error: เพิ่มเครื่องหมาย + และปิด Tag ให้ครบ
    $("adminEventDetail").innerHTML =
      "<h3>Edit event</h3>" +
      "<div class=\"admin-inline-form\">" +
      "<label>Title</label>" +
      "<input id=\"adminEventTitle\" type=\"text\" value=\"" + escapeHTML(target.title) + "\">" +
      "<label>Venue</label>" +
      "<input id=\"adminEventVenue\" type=\"text\" value=\"" + escapeHTML(target.venue) + "\">" +
      "<label>Date</label>" +
      "<input id=\"adminEventDate\" type=\"date\" value=\"" + escapeHTML(dateValue) + "\">" +
      "<button id=\"adminEventSave\" class=\"admin-btn primary\" type=\"button\">Save Event</button>" +
      "</div>";

    // ผูก Event Click ให้กับปุ่มหลังจากที่ Render HTML เสร็จแล้ว
    var saveBtn = $("adminEventSave");
    if (saveBtn) {
      saveBtn.onclick = async function () {
        saveBtn.disabled = true;
        saveBtn.textContent = "Saving...";

        var res = await state.client
          .from("events")
          .update({
            title: $("adminEventTitle").value.trim(),
            venue: $("adminEventVenue").value.trim(),
            event_date: $("adminEventDate").value
            // ลบ description ออกเพราะไม่มี input ใน UI นี้
          })
          .eq("id", target.id);

        if (res.error) {
          alert("Update failed: " + res.error.message);
        } else {
          alert("Event updated successfully!");
          await loadEvents();
          renderEventDetail(target.id);
        }
        
        saveBtn.disabled = false;
        saveBtn.textContent = "Save Event";
      };
    }
  }

  // --- Tickets Logic ---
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
        "<strong>" + escapeHTML(ticket.full_name || ticket.email || "Unknown buyer") + "</strong>" +
        "<span>Status: " + escapeHTML(ticket.status || "Pending") + "</span>" +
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
      "<div><strong>Buyer</strong><span>" + escapeHTML(target.full_name || "-") + "</span></div>" +
      "<div><strong>Email</strong><span>" + escapeHTML(target.email || "-") + "</span></div>" +
      "<div><strong>Quantity</strong><span>" + (target.quantity || 1) + "</span></div>" +
      "<div><strong>Status</strong><span>" + escapeHTML(target.status || "Pending") + "</span></div>" +
      "<div><strong>Rejected reason</strong><span>" + escapeHTML(target.rejection_reason || "-") + "</span></div>" +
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

    var res = await state.client
      .from("ticket_orders")
      .update({
        status: "Rejected",
        rejection_reason: reason,
        rejected_at: new Date().toISOString()
      })
      .eq("id", ticketId);

    if (res.error) {
      alert("Failed to reject ticket: " + res.error.message);
      return;
    }

    await loadTickets();
    renderTicketDetail(ticketId);
  }

  async function boot() {
    try {
      state = await window.AGPApp.requireAdmin();
      if (!state) return;
      
      await window.AGPApp.enhanceShell();
      setMenuBehavior();
      setTabs();
      
      await Promise.all([loadUsers(), loadEvents(), loadTickets()]);
    } catch (err) {
      console.error("Boot error:", err);
    }
  }

  window.addEventListener("load", boot);
})();