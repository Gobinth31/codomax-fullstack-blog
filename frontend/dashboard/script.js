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

async function initUserSession() {
  const greeting = document.getElementById("dashboard-greeting");
  const subtitle = document.getElementById("dashboard-user-subtitle");
  const guestBanner = document.getElementById("guest-banner");
  const accountStatus = document.getElementById("stat-account-status");
  const logoutButton = document.getElementById("logout-btn");
  const status = document.getElementById("session-status");

  let user;
  try {
    user = await BlogApi.currentUser();
  } catch (error) {
    status.textContent = error.message;
    status.hidden = false;
    accountStatus.textContent = "Unavailable";
    return;
  }

  if (!user) {
    guestBanner.hidden = false;
    accountStatus.textContent = "Guest";
    return;
  }

  greeting.textContent = `Welcome back, ${user.fullName}`;
  subtitle.textContent = `Signed in as ${user.email}`;
  accountStatus.textContent = "Active";
  logoutButton.hidden = false;
  logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;
    status.textContent = "Logging out…";
    status.hidden = false;
    try {
      await BlogApi.request("/auth/logout", {});
      window.location.href = "../login/index.html";
    } catch (error) {
      status.textContent = error.message;
      logoutButton.disabled = false;
    }
  });
}

async function initDashboardPosts() {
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

  const status = document.getElementById("posts-status");
  let allPosts;
  try {
    ({ blogs: allPosts } = await BlogApi.request("/blogs"));
    status.textContent = "";
    status.hidden = true;
  } catch (error) {
    status.textContent = error.message;
    return;
  }
  let lastFocusedEl = null;

  const pendingDeletions = new Set();

  async function confirmDeletion(post, button) {
    if (pendingDeletions.has(post.id) || !window.confirm(`Delete “${post.title}”? This cannot be undone.`)) return;
    pendingDeletions.add(post.id);
    button.disabled = true;
    status.textContent = "Deleting blog post…";
    status.hidden = false;
    try {
      await BlogApi.request(BlogApi.postPath(post.id), undefined, "DELETE");
      allPosts = allPosts.filter(({ id }) => id !== post.id);
      BlogApi.populateCategories(categorySelect, allPosts);
      updateStats();
      status.textContent = "Blog post deleted.";
      renderPosts();
      searchInput.focus();
    } catch (error) {
      status.textContent = error.message;
      if (error.status === 401) allPosts.forEach((item) => { item.canEdit = false; });
      if (error.status === 404) post.canEdit = false;
    } finally {
      pendingDeletions.delete(post.id);
      if (allPosts.includes(post)) {
        if (post.canEdit) {
          const current = document.getElementById(button.id);
          if (current) current.disabled = false;
        } else {
          renderPosts();
          searchInput.focus();
        }
      }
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
      const dateLabel = BlogApi.formatDate(post.date);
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
    const filteredPosts = BlogApi.filterBlogs(allPosts, searchInput.value, categorySelect.value);

    postsGrid.replaceChildren();

    if (filteredPosts.length === 0) {
      if (emptyState) emptyState.hidden = false;
      return;
    }

    if (emptyState) emptyState.hidden = true;

    filteredPosts.forEach((post) => {
      const card = document.createElement("article");
      card.className = "post-card";

      const badge = document.createElement("span");
      badge.className = "category-badge";
      badge.textContent = post.category || "General";

      const title = document.createElement("h3");
      title.textContent = post.title || "Untitled Post";

      const meta = document.createElement("p");
      meta.className = "post-meta";
      const dateText = BlogApi.formatDate(post.date);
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

      actions.append(viewBtn);
      if (post.canEdit) {
        const editLink = document.createElement("a");
        editLink.className = "btn-secondary btn-view";
        editLink.href = BlogApi.postPage("edit-blog", post.id);
        editLink.textContent = "Edit";

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.id = "delete-" + post.id;
        deleteButton.className = "btn-danger";
        deleteButton.textContent = "Delete";
        deleteButton.disabled = pendingDeletions.has(post.id);
        deleteButton.addEventListener("click", () => confirmDeletion(post, deleteButton));
        actions.append(editLink, deleteButton);
      }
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

  BlogApi.populateCategories(categorySelect, allPosts);
  updateStats();
  renderPosts();
}
