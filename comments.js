// Likes and comments for one chapter of the reader. No accounts; the name is optional.
// Markup, on a chapter page:
//   <section id="comments" data-chapter="ch00" data-api="https://malfoid-comments.<account>.workers.dev"></section>
//   <script src="../../comments.js" defer></script>
// Everything is written with textContent, so readers cannot inject HTML.
(function () {
  var root = document.getElementById("comments");
  if (!root) return;
  var chapter = root.getAttribute("data-chapter");
  var api = (root.getAttribute("data-api") || "").replace(/\/$/, "");
  if (!chapter || !api) return;

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    if (text != null) node.textContent = text;
    return node;
  }
  function request(method, path, body) {
    var opts = { method: method, headers: {} };
    if (body) {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(body);
    }
    return fetch(api + path, opts).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) throw new Error(data.error || "Something went wrong.");
        return data;
      });
    });
  }
  function when(seconds) {
    var d = new Date(seconds * 1000);
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  }

  // Like button
  var likeBox = el("div", { class: "like-box" });
  var likeBtn = el("button", { type: "button", class: "like", "aria-pressed": "false" }, "♡ Like");
  var likeCount = el("span", { class: "like-count", "aria-live": "polite" }, "");
  likeBox.append(likeBtn, " ", likeCount);

  function renderLikes(data) {
    likeBtn.setAttribute("aria-pressed", data.liked ? "true" : "false");
    likeBtn.textContent = (data.liked ? "♥ Liked" : "♡ Like");
    likeCount.textContent = data.count + (data.count === 1 ? " like" : " likes");
  }
  likeBtn.addEventListener("click", function () {
    var liked = likeBtn.getAttribute("aria-pressed") === "true";
    likeBtn.disabled = true;
    request(liked ? "DELETE" : "POST", "/api/chapters/" + chapter + "/likes")
      .then(renderLikes)
      .catch(function () { likeCount.textContent = "Could not save your like. Try again."; })
      .finally(function () { likeBtn.disabled = false; });
  });

  // Comment list
  var list = el("ol", { class: "comment-list" });
  var empty = el("p", { class: "comment-empty" }, "No comments yet. Be the first.");

  function addComment(c) {
    var item = el("li", { class: "comment" });
    item.append(el("p", { class: "comment-meta" }, c.name + " · " + when(c.created_at)));
    item.append(el("p", { class: "comment-body" }, c.body));
    list.append(item);
    empty.hidden = true;
  }
  function renderComments(items) {
    list.textContent = "";
    items.forEach(addComment);
    empty.hidden = items.length > 0;
  }

  // Form
  var form = el("form", { class: "comment-form" });
  var nameIn = el("input", { type: "text", name: "name", maxlength: "40", placeholder: "Name (optional)", "aria-label": "Name, optional" });
  var bodyIn = el("textarea", { name: "body", maxlength: "1000", rows: "4", required: "required", placeholder: "Your comment", "aria-label": "Comment" });
  var honey = el("input", { type: "text", name: "website", tabindex: "-1", autocomplete: "off", style: "position:absolute;left:-9999px", "aria-hidden": "true" });
  var send = el("button", { type: "submit" }, "Post comment");
  var status = el("p", { class: "comment-status", "aria-live": "polite" }, "");
  form.append(nameIn, bodyIn, honey, send, status);

  // Remember the name used for the last comment, in this browser only.
  var NAME_KEY = "malfoid-comment-name";
  try { nameIn.value = localStorage.getItem(NAME_KEY) || ""; } catch (e) {}
  function rememberName(name) {
    try {
      if (name) localStorage.setItem(NAME_KEY, name);
      else localStorage.removeItem(NAME_KEY);
    } catch (e) {} // storage blocked: the field just starts empty
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    send.disabled = true;
    status.textContent = "Posting…";
    var name = nameIn.value.trim();
    request("POST", "/api/chapters/" + chapter + "/comments", {
      name: name,
      body: bodyIn.value,
      website: honey.value,
    }).then(function (data) {
      rememberName(name);
      bodyIn.value = "";
      status.textContent = "Thanks. Your comment is posted.";
      if (data.comment) addComment(data.comment);
    }).catch(function (err) {
      status.textContent = err.message;
    }).finally(function () { send.disabled = false; });
  });

  // Support CTA between the last panel and the bottom chapter navigation / comments.
  (function () {
    if (!document.getElementById("support-cta-style")) {
      var style = el("style", { id: "support-cta-style" },
        ".support-cta { max-width: 720px; margin: 8px auto 0; padding: 20px 24px; border: 1px solid var(--rule); border-radius: 8px; text-align: center; box-sizing: border-box; }" +
        ".support-cta p { margin: 0 0 14px; color: var(--fg); font-size: .95rem; }" +
        ".support-cta .support-links { display: flex; justify-content: center; flex-wrap: wrap; gap: 10px; }" +
        ".support-cta .support-btn { display: inline-block; padding: 8px 18px; border: 1px solid var(--accent); border-radius: 999px; color: var(--accent); text-decoration: none; font-family: \"Helvetica Neue\", Arial, sans-serif; font-size: 14px; }" +
        ".support-cta .support-btn:hover, .support-cta .support-btn:focus-visible { background: var(--accent); color: var(--bg); outline: none; box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--accent); }" +
        ".support-cta + .chapter-nav { margin-top: 28px; }"
      );
      document.head.appendChild(style);
    }
    var cta = el("aside", { class: "support-cta", "aria-label": "Support the creator" });
    var msg = el("p");
    msg.append(
      "Thank you for reading ",
      el("em", {}, "Malfoid: The Girl who Yearned"),
      ". The webcomic will always stay free for everyone, but if you want to support the creator:"
    );
    var links = el("div", { class: "support-links" });
    links.append(
      el("a", { class: "support-btn", href: "https://ko-fi.com/rhedak", target: "_blank", rel: "noopener noreferrer" }, "Ko-fi ↗"),
      el("a", { class: "support-btn", href: "https://www.patreon.com/c/rhedak", target: "_blank", rel: "noopener noreferrer" }, "Patreon ↗")
    );
    cta.append(msg, links);
    var anchor = document.querySelector(".chapter-nav:not(.nav-top)") || root;
    anchor.parentNode.insertBefore(cta, anchor);
  })();

  root.append(el("h2", {}, "Comments"), likeBox, empty, list, el("h3", {}, "Leave a comment"), form);

  request("GET", "/api/chapters/" + chapter + "/likes").then(renderLikes).catch(function () {});
  request("GET", "/api/chapters/" + chapter + "/comments").then(function (data) {
    renderComments(data.comments || []);
  }).catch(function () {});
})();
