(function () {
  var state = null;
  var loader = document.getElementById("pageLoader");
  var appRoot = document.getElementById("appRoot");
  var eventGrid = document.getElementById("eventGrid");
  var eventError = document.getElementById("eventError");
  var bookingModal = document.getElementById("bookingModal");
  var bookingForm = document.getElementById("bookingForm");
  var bookingEventName = document.getElementById("bookingEventName");
  var bookingEventId = document.getElementById("bookingEventId");
  var closeBooking = document.getElementById("closeBooking");
  var bookingMessage = document.getElementById("bookingMessage");
  var submitBooking = document.getElementById("submitBooking");

  function setMenuBehavior() {
    var menuToggle = document.getElementById("menuToggle");
    var navMenu = document.getElementById("navMenu");
    if (!menuToggle || !navMenu) return;
    menuToggle.onclick = function () {
      navMenu.classList.toggle("active");
      menuToggle.classList.toggle("open");
    };
  }

  function escapeHTML(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDate(value) {
    var d = new Date(value);
    if (Number.isNaN(d.getTime())) return "Date TBA";
    return d.toLocaleString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function fireConfetti() {
    if (typeof window.confetti === "function") {
      window.confetti({
        particleCount: 180,
        spread: 85,
        startVelocity: 45,
        origin: { y: 0.65 }
      });
    }
  }

  function mockEvents() {
    return [
      {
        id: "m1",
        title: "Future Frequency 2026",
        category: "Concert",
        venue: "Union Hall",
        event_date: new Date(Date.now() + 86400000 * 3).toISOString(),
        price: 59,
        image_url: "https://images.unsplash.com/photo-1571266028243-d220c9f42f47?auto=format&fit=crop&w=900&q=80"
      },
      {
        id: "m2",
        title: "Bangkok Indie Summit",
        category: "Conference",
        venue: "Pulse Center",
        event_date: new Date(Date.now() + 86400000 * 8).toISOString(),
        price: 39,
        image_url: "https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=900&q=80"
      }
    ];
  }

  function renderEvents(list) {
    if (!eventGrid) return;
    if (!Array.isArray(list) || list.length === 0) {
      eventGrid.innerHTML = "<p>No upcoming events yet.</p>";
      return;
    }

    eventGrid.innerHTML = list.map(function (evt, idx) {
      var title = escapeHTML(evt.title || "Untitled Event");
      var venue = escapeHTML(evt.venue || "Venue TBA");
      var category = escapeHTML(evt.category || "Event");
      var date = formatDate(evt.event_date);
      var price = evt.price != null ? evt.price + " THB" : "TBA";
      var img = evt.image_url || "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=900&q=80";

      return "<article class=\"event-card\" style=\"animation-delay:" + (idx * 80) + "ms\">" +
        "<img src=\"" + escapeHTML(img) + "\" alt=\"" + title + "\">" +
        "<div class=\"body\">" +
        "<h3>" + title + "</h3>" +
        "<p class=\"event-meta\">" + category + " - " + venue + "</p>" +
        "<p class=\"event-meta\">" + date + "</p>" +
        "<div class=\"event-footer\">" +
        "<span class=\"price\">" + price + "</span>" +
        "<button class=\"btn btn-outline book-btn\" data-id=\"" + escapeHTML(evt.id) + "\" data-name=\"" + title + "\">Reserve</button>" +
        "</div></div></article>";
    }).join("");
  }

  async function loadEvents() {
    if (!state.client) {
      renderEvents(mockEvents());
      if (eventError) {
        eventError.hidden = false;
        eventError.textContent = "Supabase is not configured yet. Showing sample events.";
      }
      return;
    }

    var res = await state.client
      .from("events")
      .select("id,title,category,venue,event_date,price,image_url")
      .gte("event_date", new Date().toISOString())
      .order("event_date", { ascending: true })
      .limit(12);

    if (res.error) {
      renderEvents(mockEvents());
      if (eventError) {
        eventError.hidden = false;
        eventError.textContent = "Could not load events: " + res.error.message;
      }
      return;
    }

    if (eventError) eventError.hidden = true;
    renderEvents(res.data || []);
  }

  function openBooking(eventId, eventName) {
    if (!state.user) {
      window.AGPApp.goToAuth();
      return;
    }
    bookingForm.reset();
    bookingEventId.value = eventId;
    bookingEventName.textContent = eventName;
    bookingMessage.textContent = "";
    bookingForm.elements.quantity.value = 1;
    if (typeof bookingModal.showModal === "function") {
      bookingModal.showModal();
    }
  }

  function setupBookingEvents() {
    if (!eventGrid || !bookingModal || !bookingForm) return;

    eventGrid.addEventListener("click", function (e) {
      var btn = e.target.closest(".book-btn");
      if (!btn) return;
      openBooking(btn.dataset.id, btn.dataset.name);
    });

    if (closeBooking) {
      closeBooking.addEventListener("click", function () {
        bookingModal.close();
      });
    }

    bookingForm.addEventListener("submit", async function (e) {
      e.preventDefault();

      if (!state.user) {
        bookingModal.close();
        window.AGPApp.goToAuth();
        return;
      }

      submitBooking.disabled = true;
      bookingMessage.textContent = "Submitting...";

      var formData = new FormData(bookingForm);
      var payload = {
        event_id: bookingEventId.value,
        user_id: state.user.id,
        full_name: formData.get("full_name"),
        email: formData.get("email"),
        quantity: Number(formData.get("quantity")),
        status: "Pending",
        created_at: new Date().toISOString()
      };

      var res = await state.client.from("ticket_orders").insert([payload]);
      if (res.error) {
        bookingMessage.textContent = "Booking failed: " + res.error.message;
        submitBooking.disabled = false;
        return;
      }

      bookingMessage.textContent = "Booking submitted successfully.";
      fireConfetti();
      setTimeout(function () {
        submitBooking.disabled = false;
        bookingModal.close();
      }, 700);
    });
  }

  function reveal() {
    if (loader) loader.classList.add("hidden");
    if (appRoot) appRoot.classList.add("ready");
  }

  async function boot() {
    setMenuBehavior();
    state = await window.AGPApp.enhanceShell();
    setupBookingEvents();

    try {
      await loadEvents();
    } finally {
      reveal();
    }
  }

  window.addEventListener("load", boot);
})();
