(function () {
  var state = null;
  var supabaseClient = null;
  var currentUser = null;
  var currentProfile = null;

  function escapeHTML(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function timeAgo(dateStr) {
    var diff = (Date.now() - new Date(dateStr).getTime()) / 1000;
    if (diff < 60) return "just now";
    if (diff < 3600) return Math.floor(diff / 60) + " min ago";
    if (diff < 86400) return Math.floor(diff / 3600) + " hr ago";
    if (diff < 604800) return Math.floor(diff / 86400) + " day ago";
    return new Date(dateStr).toLocaleDateString();
  }

  function isAdmin() {
    return !!(currentProfile && currentProfile.role === "admin");
  }

  function canManageComment(comment) {
    if (!currentUser) return false;
    return isAdmin() || currentUser.id === comment.author_id;
  }

  function canEditPost(post) {
    return isAdmin();
  }

  function renderMedia(mediaList) {
    if (!mediaList || mediaList.length === 0) return "";
    var count = mediaList.length;
    var gridClass = count === 1 ? "media-single" : count === 2 ? "media-two" : "media-grid";
    return "<div class=\"post-media " + gridClass + "\">" +
      mediaList.map(function (item) {
        if (item.type === "video") {
          return "<video src=\"" + escapeHTML(item.url) + "\" controls playsinline class=\"media-item\"></video>";
        }
        return "<img src=\"" + escapeHTML(item.url) + "\" class=\"media-item\" loading=\"lazy\" alt=\"\">";
      }).join("") +
      "</div>";
  }

  function renderCommentActions(comment) {
    if (!canManageComment(comment)) return "";
    return "<div class=\"comment-actions\">" +
      (currentUser && currentUser.id === comment.author_id
        ? "<button class=\"comment-action-btn\" data-comment-edit=\"" + comment.id + "\">Edit</button>"
        : "") +
      "<button class=\"comment-action-btn danger\" data-comment-delete=\"" + comment.id + "\">Delete</button>" +
      "</div>";
  }

  function renderComments(postId, comments) {
    var html = "<div class=\"comments-section\">";
    if (comments && comments.length) {
      html += "<div class=\"comments-list\">" + comments.map(function (comment) {
        return "<div class=\"comment-item\">" +
          "<div class=\"comment-avatar\">" + escapeHTML((comment.author_name || "?").charAt(0).toUpperCase()) + "</div>" +
          "<div class=\"comment-body\">" +
          "<span class=\"comment-author\">" + escapeHTML(comment.author_name || "User") + "</span>" +
          "<p class=\"comment-text\">" + escapeHTML(comment.content) + "</p>" +
          "<span class=\"comment-time\">" + timeAgo(comment.created_at) + "</span>" +
          renderCommentActions(comment) +
          "</div></div>";
      }).join("") + "</div>";
    }

    if (currentUser) {
      html += "<div class=\"comment-input-row\">" +
        "<div class=\"comment-avatar\">" + escapeHTML((currentProfile && currentProfile.username ? currentProfile.username : currentUser.email || "?").charAt(0).toUpperCase()) + "</div>" +
        "<div class=\"comment-input-wrap\">" +
        "<input class=\"comment-input\" type=\"text\" data-post=\"" + postId + "\" placeholder=\"Write a comment...\">" +
        "<button class=\"comment-send\" data-post=\"" + postId + "\">Send</button>" +
        "</div></div>";
    } else {
      html += "<p class=\"login-hint\"><a href=\"/pages/auth.html?next=/pages/home.html\">Sign in</a> to comment.</p>";
    }
    html += "</div>";
    return html;
  }

  function renderPost(post, mediaMap, commentMap) {
    return "<article class=\"blog-post\" id=\"post-" + post.id + "\">" +
      "<div class=\"post-header\">" +
      "<div class=\"post-avatar\">A</div>" +
      "<div>" +
      "<strong class=\"post-author\">AreaGoPass</strong>" +
      "<span class=\"post-time\">" + timeAgo(post.created_at) + "</span>" +
      "</div>" +
      (canEditPost(post) ? "<button class=\"post-delete\" data-post-edit=\"" + post.id + "\">Edit</button>" : "") +
      "</div>" +
      "<p class=\"post-content\">" + escapeHTML(post.content).replace(/\n/g, "<br>") + "</p>" +
      renderMedia(mediaMap[post.id] || []) +
      "<div class=\"post-divider\"></div>" +
      renderComments(post.id, commentMap[post.id] || []) +
      "</article>";
  }

  async function loadBlog() {
    var grid = document.getElementById("blogGrid");
    if (!grid || !supabaseClient) return;
    grid.innerHTML = "<p class=\"blog-loading\">Loading posts...</p>";

    var postsRes = await supabaseClient
      .from("posts")
      .select("id, content, author_id, created_at")
      .order("created_at", { ascending: false })
      .limit(10);

    if (postsRes.error || !postsRes.data || !postsRes.data.length) {
      grid.innerHTML = "<p class=\"blog-empty\">No posts yet.</p>";
      return;
    }

    var postIds = postsRes.data.map(function (item) { return item.id; });
    var mediaRes = await supabaseClient.from("post_media").select("post_id, url, type").in("post_id", postIds);
    var commentsRes = await supabaseClient
      .from("comments")
      .select("id, post_id, author_id, author_name, content, created_at")
      .in("post_id", postIds)
      .order("created_at", { ascending: true });

    var mediaMap = {};
    var commentMap = {};

    (mediaRes.data || []).forEach(function (item) {
      if (!mediaMap[item.post_id]) mediaMap[item.post_id] = [];
      mediaMap[item.post_id].push(item);
    });

    (commentsRes.data || []).forEach(function (item) {
      if (!commentMap[item.post_id]) commentMap[item.post_id] = [];
      commentMap[item.post_id].push(item);
    });

    grid.innerHTML = postsRes.data.map(function (post) {
      return renderPost(post, mediaMap, commentMap);
    }).join("");

    bindPostEvents(grid, commentMap);
  }

  async function editComment(commentId, commentMap) {
    var comment = null;
    Object.keys(commentMap).some(function (key) {
      var found = commentMap[key].find(function (item) { return String(item.id) === String(commentId); });
      if (found) {
        comment = found;
        return true;
      }
      return false;
    });
    if (!comment) return;

    var nextValue = window.prompt("Edit your comment", comment.content || "");
    if (nextValue === null) return;
    nextValue = nextValue.trim();
    if (!nextValue) return;

    await supabaseClient
      .from("comments")
      .update({ content: nextValue })
      .eq("id", comment.id);

    await loadBlog();
  }

  async function deleteComment(commentId) {
    if (!window.confirm("Delete this comment?")) return;
    await supabaseClient.from("comments").delete().eq("id", commentId);
    await loadBlog();
  }

  async function editPost(postId) {
    var postRes = await supabaseClient.from("posts").select("id, content").eq("id", postId).maybeSingle();
    if (postRes.error || !postRes.data) return;
    var nextValue = window.prompt("Edit post", postRes.data.content || "");
    if (nextValue === null) return;
    nextValue = nextValue.trim();
    if (!nextValue) return;

    await supabaseClient
      .from("posts")
      .update({ content: nextValue })
      .eq("id", postId);

    await loadBlog();
  }

  function bindPostEvents(grid, commentMap) {
    Array.from(grid.querySelectorAll("[data-comment-edit]")).forEach(function (btn) {
      btn.addEventListener("click", function () {
        editComment(btn.dataset.commentEdit, commentMap);
      });
    });

    Array.from(grid.querySelectorAll("[data-comment-delete]")).forEach(function (btn) {
      btn.addEventListener("click", function () {
        deleteComment(btn.dataset.commentDelete);
      });
    });

    Array.from(grid.querySelectorAll("[data-post-edit]")).forEach(function (btn) {
      btn.addEventListener("click", function () {
        editPost(btn.dataset.postEdit);
      });
    });

    Array.from(grid.querySelectorAll(".comment-send")).forEach(function (btn) {
      btn.addEventListener("click", async function () {
        if (!currentUser) {
          window.AGPApp.goToAuth();
          return;
        }

        var input = grid.querySelector(".comment-input[data-post=\"" + btn.dataset.post + "\"]");
        var content = input ? input.value.trim() : "";
        if (!content) return;

        btn.disabled = true;
        await supabaseClient.from("comments").insert([{
          post_id: btn.dataset.post,
          author_id: currentUser.id,
          author_name: (currentProfile && currentProfile.username) || currentUser.email.split("@")[0],
          content: content
        }]);
        btn.disabled = false;
        await loadBlog();
      });
    });
  }

  async function bootBlog() {
    var blogGrid = document.getElementById("blogGrid");
    if (!blogGrid || !window.AGPApp) return;

    state = await window.AGPApp.getAuthState();
    supabaseClient = state.client;
    currentUser = state.user;
    currentProfile = state.profile;

    if (!supabaseClient) {
      blogGrid.innerHTML = "<p class=\"blog-empty\">Supabase is not configured.</p>";
      return;
    }

    await loadBlog();
  }

  window.addEventListener("load", bootBlog);
})();
