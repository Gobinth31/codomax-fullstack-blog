const DEFAULT_STARTER_POSTS = [
  {
    id: "starter-1",
    title: "Building Accessible Layouts with Semantic HTML5",
    category: "Frontend",
    author: "Alex Rivera",
    date: "2026-11-28",
    formattedDate: "November 28, 2026",
    excerpt: "Learn how landmarks, headings, and native elements improve screen reader navigation and SEO without adding extra JavaScript.",
    content: "Semantic HTML5 gives assistive technologies a clear document outline. Using header, nav, main, section, article, and footer elements ensures screen readers and search engines understand page structure natively."
  },
  {
    id: "starter-2",
    title: "Designing Clean REST APIs for Content Platforms",
    category: "Backend",
    author: "Priya Nair",
    date: "2026-11-25",
    formattedDate: "November 25, 2026",
    excerpt: "Explore resource naming conventions, pagination strategies, and consistent error responses for scalable blog backends.",
    content: "Well-designed REST APIs rely on predictable resource URLs, proper HTTP status codes, and consistent JSON error envelopes so frontend clients can handle responses reliably."
  },
  {
    id: "starter-3",
    title: "Structuring Feature Branches for Solo and Team Workflows",
    category: "DevOps",
    author: "Jordan Lee",
    date: "2026-11-20",
    formattedDate: "November 20, 2026",
    excerpt: "A straightforward Git branching workflow to keep main deployable while iterating cleanly across frontend and backend modules.",
    content: "Keeping feature modules isolated on dedicated branches while merging tested milestones into main keeps releases clean and simplifies rollbacks."
  }
];

document.addEventListener("DOMContentLoaded", () => {
  initActiveNav();
  initUserSession();
  initDashboardPosts();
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
      } else if (currentPath.endsWith("/dashboard") || currentPath.endsWith("/dashboard/index.html")) {
        if (link.getAttribute("href")?.includes("../dashboard/index.html")) {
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

function initUserSession() {
  const greetingEl = document.getElementById("dashboard-greeting");
  const subtitleEl = document.getElementById("dashboard-user-subtitle");
  const guestBanner = document.getElementById("guest-banner");
  const accountStatusEl = document.getElementById("stat-account-status");
  const logoutBtn = document.getElementById("logout-btn");

  let currentUser = null;
  try {
    const rawUser = localStorage.getItem("codomax_current_user");
    if (rawUser) {
      currentUser = JSON.parse(rawUser);
    }
  } catch {
    currentUser = null;
  }

  if (currentUser && typeof currentUser === "object" && currentUser.email) {
    const displayName = currentUser.name || currentUser.fullName || currentUser.email;
    if (greetingEl) greetingEl.textContent = `Welcome back, ${displayName}`;
    if (subtitleEl) subtitleEl.textContent = `Signed in as ${currentUser.email}`;
    if (guestBanner) guestBanner.hidden = true;
    if (accountStatusEl) accountStatusEl.textContent = "Active";
    if (logoutBtn) logoutBtn.hidden = false;
  } else {
    if (greetingEl) greetingEl.textContent = "Welcome to Your Dashboard";
    if (subtitleEl) subtitleEl.textContent = "Manage your published articles and track your writing progress.";
    if (guestBanner) guestBanner.hidden = false;
    if (accountStatusEl) accountStatusEl.textContent = "Guest";
    if (logoutBtn) logoutBtn.hidden = true;
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      try {
        localStorage.removeItem("codomax_current_user");
      } catch {
        // Ignore storage errors
      }
      window.location.href = "../login/index.html";
    });
  }
}

function getStoredBlogs() {
  try {
    const raw = localStorage.getItem("codomax_blogs");
    if (!raw) {
      localStorage.setItem("codomax_blogs", JSON.stringify(DEFAULT_STARTER_POSTS));
      return [...DEFAULT_STARTER_POSTS];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...DEFAULT_STARTER_POSTS];
  } catch {
    return [...DEFAULT_STARTER_POSTS];
  }
}

function saveStoredBlogs(blogs) {
  try {
    localStorage.setItem("codomax_blogs", JSON.stringify(blogs));
  } catch {
    // Ignore storage errors
  }
}

function initDashboardPosts() {
  const postsGrid = document.getElementById("posts-grid");
  const emptyState = document.getElementById("empty-state");
  const searchInput = document.getElementById("search-posts");
  const categorySelect = document.getElementById("filter-category");
  const totalPostsEl = document.getElementById("stat-total-posts");
  const categoriesCountEl = document.getElementById("stat-categories");

  const modalOverlay = document.getElementById("post-modal");
  const modalCategory = document.getElementById("modal-post-category");
  const modalTitle = document.getElementById("modal-post-title");
  const modalMeta = document.getElementById("modal-post-meta");
  const modalBody = document.getElementById("modal-post-body");
  const closeModalBtn = document.getElementById("close-modal-btn");
  const modalDoneBtn = document.getElementById("modal-done-btn");

  if (!postsGrid) return;

  let allPosts = getStoredBlogs();
  let lastFocusedEl = null;

  function populateCategoryOptions() {
    if (!categorySelect) return;
    const previousValue = categorySelect.value || "all";
    const categories = Array.from(
      new Set(allPosts.map((post) => (post.category || "General").trim()).filter(Boolean))
    ).sort();

    categorySelect.innerHTML = '<option value="all">All Categories</option>';
    categories.forEach((category) => {
      const option = document.createElement("option");
      option.value = category;
      option.textContent = category;
      categorySelect.appendChild(option);
    });

    if (categories.includes(previousValue)) {
      categorySelect.value = previousValue;
    } else {
      categorySelect.value = "all";
    }
  }

  function updateStats() {
    if (totalPostsEl) {
      totalPostsEl.textContent = String(allPosts.length);
    }
    if (categoriesCountEl) {
      const uniqueCategories = new Set(
        allPosts.map((post) => (post.category || "General").trim().toLowerCase())
      );
      categoriesCountEl.textContent = String(uniqueCategories.size);
    }
  }

  function openModal(post, triggerEl) {
    if (!modalOverlay) return;
    lastFocusedEl = triggerEl || null;
    if (modalCategory) modalCategory.textContent = post.category || "General";
    if (modalTitle) modalTitle.textContent = post.title || "Untitled Post";
    if (modalMeta) {
      const author = post.author || "Codomax Author";
      const dateLabel = post.formattedDate || post.date || "";
      modalMeta.textContent = dateLabel ? `By ${author} \u00B7 ${dateLabel}` : `By ${author}`;
    }
    if (modalBody) {
      modalBody.textContent = post.content || post.excerpt || "No content available.";
    }
    modalOverlay.hidden = false;
    if (closeModalBtn) closeModalBtn.focus();
  }

  function closeModal() {
    if (!modalOverlay) return;
    modalOverlay.hidden = true;
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
    }
  }

  function renderPosts() {
    const query = (searchInput?.value || "").trim().toLowerCase();
    const selectedCategory = categorySelect?.value || "all";

    const filteredPosts = allPosts.filter((post) => {
      if (!post || typeof post !== "object") return false;
      const titleMatch = (post.title || "").toLowerCase().includes(query);
      const categoryMatch =
        selectedCategory === "all" || (post.category || "General") === selectedCategory;
      return titleMatch && categoryMatch;
    });

    postsGrid.innerHTML = "";

    if (filteredPosts.length === 0) {
      if (emptyState) emptyState.hidden = false;
      return;
    }

    if (emptyState) emptyState.hidden = true;

    filteredPosts.forEach((post, index) => {
      const card = document.createElement("article");
      card.className = "post-card";

      const badge = document.createElement("span");
      badge.className = "category-badge";
      badge.textContent = post.category || "General";

      const title = document.createElement("h3");
      title.textContent = post.title || "Untitled Post";

      const meta = document.createElement("p");
      meta.className = "post-meta";
      const dateText = post.formattedDate || post.date || "Recent";
      meta.textContent = `${post.author || "Codomax Author"} \u00B7 ${dateText}`;

      const excerpt = document.createElement("p");
      excerpt.className = "post-excerpt";
      const rawText = post.excerpt || post.content || "";
      excerpt.textContent = rawText.length > 140 ? `${rawText.slice(0, 137)}...` : rawText;

      const actions = document.createElement("div");
      actions.className = "post-card-actions";

      const viewBtn = document.createElement("button");
      viewBtn.type = "button";
      viewBtn.className = "btn-secondary btn-view";
      viewBtn.textContent = "View";
      viewBtn.addEventListener("click", () => openModal(post, viewBtn));

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "btn-danger";
      deleteBtn.textContent = "Delete";
      deleteBtn.addEventListener("click", () => {
        const targetId = post.id;
        if (targetId !== undefined) {
          allPosts = allPosts.filter((item) => item.id !== targetId);
        } else {
          const actualIndex = allPosts.indexOf(post);
          if (actualIndex > -1) allPosts.splice(actualIndex, 1);
          else allPosts.splice(index, 1);
        }
        saveStoredBlogs(allPosts);
        populateCategoryOptions();
        updateStats();
        renderPosts();
      });

      actions.append(viewBtn, deleteBtn);
      card.append(badge, title, meta, excerpt, actions);
      postsGrid.appendChild(card);
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", renderPosts);
  }
  if (categorySelect) {
    categorySelect.addEventListener("change", renderPosts);
  }
  if (closeModalBtn) {
    closeModalBtn.addEventListener("click", closeModal);
  }
  if (modalDoneBtn) {
    modalDoneBtn.addEventListener("click", closeModal);
  }
  if (modalOverlay) {
    modalOverlay.addEventListener("click", (event) => {
      if (event.target === modalOverlay) closeModal();
    });
  }
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && modalOverlay && !modalOverlay.hidden) {
      closeModal();
    }
  });

  populateCategoryOptions();
  updateStats();
  renderPosts();
}
