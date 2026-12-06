document.addEventListener("DOMContentLoaded", () => {
  initActiveNav();
  initMobileNav();
  initSmoothScroll();
  loadBlogs();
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

async function loadBlogs() {
  const postsSection = document.querySelector('section[aria-labelledby="latest-posts-title"]');
  const status = document.getElementById("posts-status");
  status.textContent = "Loading blog posts…";
  status.hidden = false;
  try {
    const { blogs } = await BlogApi.request("/blogs");
    if (!blogs.length) {
      status.textContent = "No blog posts have been published yet.";
      return;
    }
    const search = document.getElementById("search-posts");
    const category = document.getElementById("filter-category");
    BlogApi.populateCategories(category, blogs);
    document.getElementById("post-filters").hidden = false;

    function render() {
      postsSection.querySelectorAll("article").forEach((article) => article.remove());
      const results = BlogApi.filterBlogs(blogs, search.value, category.value);
      for (const blog of results) postsSection.appendChild(createBlogArticleElement(blog));
      status.textContent = results.length ? "" : "No blog posts match your filters.";
      status.hidden = results.length > 0;
    }

    search.addEventListener("input", render);
    category.addEventListener("change", render);
    render();
  } catch (error) {
    status.textContent = error.message;
  }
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
  timeEl.textContent = BlogApi.formatDate(dateStr);
  meta.append(timeEl);

  const excerpt = document.createElement("p");
  const bodyText = post.excerpt || post.content || "";
  excerpt.textContent = bodyText.length > 160 ? `${bodyText.slice(0, 157)}...` : bodyText;
  const readMoreLink = document.createElement("a");
  readMoreLink.href = BlogApi.postPage("blog-details", post.id);
  readMoreLink.textContent = "Read More";

  article.append(categoryBadge, title, meta, excerpt, readMoreLink);
  return article;
}
