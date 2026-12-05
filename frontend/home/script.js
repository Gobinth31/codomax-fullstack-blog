document.addEventListener("DOMContentLoaded", () => {
  initActiveNav();
  initMobileNav();
  initSmoothScroll();
  loadStoredBlogs();
  initReadMoreModal();
});

function initActiveNav() {
  const navLinks = document.querySelectorAll("header nav ul a");
  if (!navLinks.length) return;

  const currentPath = window.location.pathname.replace(/\/+$/, "");

  navLinks.forEach((link) => {
    try {
      const linkPath = new URL(link.href, window.location.origin).pathname.replace(/\/+$/, "");
      if (currentPath && linkPath === currentPath) {
        link.setAttribute("aria-current", "page");
      } else if (currentPath.endsWith("/home") || currentPath.endsWith("/home/index.html")) {
        if (link.getAttribute("href")?.includes("../home/index.html")) {
          link.setAttribute("aria-current", "page");
        } else {
          link.removeAttribute("aria-current");
        }
      }
    } catch {
      // Ignore malformed href values
    }
  });
}

function initMobileNav() {
  const toggleBtn = document.querySelector("[data-menu-toggle], #menu-toggle, .menu-toggle");
  const navList = document.querySelector("header nav ul");
  if (!toggleBtn || !navList) return;

  toggleBtn.addEventListener("click", () => {
    const isExpanded = toggleBtn.getAttribute("aria-expanded") === "true";
    toggleBtn.setAttribute("aria-expanded", String(!isExpanded));
    navList.hidden = isExpanded;
  });
}

function initSmoothScroll() {
  const anchorLinks = document.querySelectorAll('a[href^="#"]');
  if (!anchorLinks.length) return;

  anchorLinks.forEach((anchor) => {
    anchor.addEventListener("click", (event) => {
      const targetId = anchor.getAttribute("href");
      if (!targetId || targetId === "#") return;

      const targetEl = document.querySelector(targetId);
      if (!targetEl) return;

      event.preventDefault();
      targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
}

function loadStoredBlogs() {
  const postsSection = document.querySelector('section[aria-labelledby="latest-posts-title"]');
  if (!postsSection) return;

  let storedBlogs = [];
  try {
    const raw = localStorage.getItem("codomax_blogs");
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      storedBlogs = parsed;
    }
  } catch {
    return;
  }

  const starterArticles = new Map(
    [...postsSection.querySelectorAll("article[data-post-id]")].map((article) => [
      article.dataset.postId,
      article,
    ])
  );

  storedBlogs.forEach((post) => {
    if (!post || typeof post !== "object") return;
    const starterArticle = starterArticles.get(post.id);
    if (starterArticle) {
      if (post.content) starterArticle.dataset.fullContent = post.content;
      return;
    }
    const article = createBlogArticleElement(post);
    postsSection.appendChild(article);
  });
}

function createBlogArticleElement(post) {
  const article = document.createElement("article");

  const categoryBadge = document.createElement("span");
  categoryBadge.textContent = post.category || "General";

  const title = document.createElement("h3");
  title.textContent = post.title || "Untitled Post";

  const meta = document.createElement("p");
  meta.append("By ");
  const authorSpan = document.createElement("span");
  authorSpan.textContent = post.author || "Community Author";
  meta.append(authorSpan, " \u00B7 ");

  const timeEl = document.createElement("time");
  const dateStr = post.date || new Date().toISOString().split("T")[0];
  timeEl.setAttribute("datetime", dateStr);
  timeEl.textContent = post.formattedDate || dateStr;
  meta.append(timeEl);

  const excerpt = document.createElement("p");
  const bodyText = post.excerpt || post.content || "";
  excerpt.textContent = bodyText.length > 160 ? `${bodyText.slice(0, 157)}...` : bodyText;
  if (post.content) {
    article.dataset.fullContent = post.content;
  }

  const readMoreLink = document.createElement("a");
  readMoreLink.href = "#";
  readMoreLink.textContent = "Read More";

  article.append(categoryBadge, title, meta, excerpt, readMoreLink);
  return article;
}

function initReadMoreModal() {
  const postsSection = document.querySelector('section[aria-labelledby="latest-posts-title"]');
  if (!postsSection) return;

  let lastFocusedElement = null;

  const modalOverlay = document.createElement("div");
  modalOverlay.setAttribute("role", "dialog");
  modalOverlay.setAttribute("aria-modal", "true");
  modalOverlay.setAttribute("aria-labelledby", "blog-modal-title");
  modalOverlay.hidden = true;
  Object.assign(modalOverlay.style, {
    position: "fixed",
    inset: "0",
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    display: "none",
    alignItems: "center",
    justifyContent: "center",
    padding: "1.25rem",
    zIndex: "1000",
  });

  const modalCard = document.createElement("div");
  Object.assign(modalCard.style, {
    backgroundColor: "#ffffff",
    color: "#0f172a",
    maxWidth: "640px",
    width: "100%",
    borderRadius: "1rem",
    padding: "2rem",
    boxShadow: "0 20px 40px rgba(15, 23, 42, 0.2)",
    maxHeight: "85vh",
    overflowY: "auto",
  });

  const modalCategory = document.createElement("span");
  Object.assign(modalCategory.style, {
    display: "inline-block",
    backgroundColor: "#e0e7ff",
    color: "#4f46e5",
    fontSize: "0.75rem",
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    padding: "0.25rem 0.75rem",
    borderRadius: "9999px",
    marginBottom: "0.75rem",
  });

  const modalTitle = document.createElement("h2");
  modalTitle.id = "blog-modal-title";
  Object.assign(modalTitle.style, {
    margin: "0 0 0.5rem",
    fontSize: "1.5rem",
    lineHeight: "1.3",
  });

  const modalMeta = document.createElement("p");
  Object.assign(modalMeta.style, {
    margin: "0 0 1.25rem",
    fontSize: "0.875rem",
    color: "#475569",
  });

  const modalBody = document.createElement("p");
  Object.assign(modalBody.style, {
    margin: "0 0 1.5rem",
    lineHeight: "1.7",
    color: "#334155",
  });

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.textContent = "Close";
  Object.assign(closeBtn.style, {
    padding: "0.6rem 1.25rem",
    backgroundColor: "#4f46e5",
    color: "#ffffff",
    border: "none",
    borderRadius: "0.5rem",
    fontWeight: "600",
    cursor: "pointer",
  });

  modalCard.append(modalCategory, modalTitle, modalMeta, modalBody, closeBtn);
  modalOverlay.appendChild(modalCard);
  document.body.appendChild(modalOverlay);

  function closeModal() {
    modalOverlay.hidden = true;
    modalOverlay.style.display = "none";
    if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
      lastFocusedElement.focus();
    }
  }

  closeBtn.addEventListener("click", closeModal);
  modalOverlay.addEventListener("click", (event) => {
    if (event.target === modalOverlay) closeModal();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !modalOverlay.hidden) {
      closeModal();
    }
  });

  postsSection.addEventListener("click", (event) => {
    const readMoreLink = event.target.closest("article > a");
    if (!readMoreLink) return;

    event.preventDefault();
    const article = readMoreLink.closest("article");
    if (!article) return;

    lastFocusedElement = readMoreLink;
    modalCategory.textContent = article.querySelector(":scope > span:first-child")?.textContent || "Article";
    modalTitle.textContent = article.querySelector("h3")?.textContent || "Blog Post";
    modalMeta.textContent = article.querySelector("p:first-of-type")?.textContent || "";
    modalBody.textContent =
      article.dataset.fullContent ||
      article.querySelector("p:last-of-type")?.textContent ||
      "";

    modalOverlay.hidden = false;
    modalOverlay.style.display = "flex";
    closeBtn.focus();
  });
}
