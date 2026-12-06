const DRAFT_STORAGE_KEY = "codomax_blog_draft";

document.addEventListener("DOMContentLoaded", () => {
  initActiveNav();
  initCreateBlogForm();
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
      } else if (
        currentPath.endsWith("/create-blog") ||
        currentPath.endsWith("/create-blog/index.html")
      ) {
        if (link.getAttribute("href")?.includes("../create-blog/index.html")) {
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

function initCreateBlogForm() {
  const form = document.getElementById("create-blog-form");
  const titleInput = document.getElementById("blog-title");
  const categorySelect = document.getElementById("blog-category");
  const authorInput = document.getElementById("blog-author");
  const excerptInput = document.getElementById("blog-excerpt");
  const contentInput = document.getElementById("blog-content");

  const titleError = document.getElementById("blog-title-error");
  const categoryError = document.getElementById("blog-category-error");
  const excerptError = document.getElementById("blog-excerpt-error");
  const contentError = document.getElementById("blog-content-error");

  const titleCounter = document.getElementById("title-counter");
  const excerptCounter = document.getElementById("excerpt-counter");
  const contentStats = document.getElementById("content-stats");
  const alertBox = document.getElementById("create-blog-alert");

  const publishBtn = document.getElementById("publish-btn");
  const guestBanner = document.getElementById("guest-banner");
  const subtitle = document.getElementById("create-blog-subtitle");
  const originalSubtitle = subtitle.textContent;
  const sessionStatus = document.getElementById("session-status");
  const previewBtn = document.getElementById("preview-btn");
  const clearDraftBtn = document.getElementById("clear-draft-btn");

  const modalOverlay = document.getElementById("preview-modal");
  const modalCategory = document.getElementById("preview-modal-category");
  const modalTitle = document.getElementById("preview-modal-title");
  const modalMeta = document.getElementById("preview-modal-meta");
  const modalBody = document.getElementById("preview-modal-body");
  const closePreviewBtn = document.getElementById("close-preview-btn");
  const previewDoneBtn = document.getElementById("preview-done-btn");

  if (!form || !titleInput || !categorySelect || !authorInput || !excerptInput || !contentInput) {
    return;
  }

  let lastFocusedEl = null;
  let user = null;

  function showSession(currentUser) {
    user = currentUser;
    authorInput.value = user?.fullName || "";
    subtitle.textContent = user ? `Publishing as ${user.fullName} (${user.email}).` : originalSubtitle;
    guestBanner.hidden = Boolean(user);
    publishBtn.disabled = !user;
  }

  BlogApi.currentUser().then((currentUser) => {
    showSession(currentUser);
    sessionStatus.textContent = "";
    sessionStatus.hidden = true;
  }).catch((error) => {
    sessionStatus.textContent = error.message;
  });

  function showFieldError(input, errorEl, message) {
    if (input) input.classList.toggle("input-invalid", Boolean(message));
    if (errorEl) errorEl.textContent = message;
  }

  function showAlert(message, type) {
    if (!alertBox) return;
    alertBox.textContent = message;
    alertBox.className = `alert ${type === "success" ? "alert-success" : "alert-error"}`;
    alertBox.hidden = false;
  }

  function clearAlert() {
    if (!alertBox) return;
    alertBox.textContent = "";
    alertBox.className = "alert";
    alertBox.hidden = true;
  }

  function updateCounters() {
    if (titleCounter) {
      titleCounter.textContent = `${titleInput.value.length} / 120`;
    }
    if (excerptCounter) {
      excerptCounter.textContent = `${excerptInput.value.length} / 200`;
    }
    if (contentStats) {
      const trimmed = contentInput.value.trim();
      const words = trimmed ? trimmed.split(/\s+/).length : 0;
      const chars = contentInput.value.length;
      const readMinutes = Math.max(1, Math.ceil(words / 200));
      contentStats.textContent = words
        ? `${words} words \u00B7 ${chars} chars \u00B7 ~${readMinutes} min read`
        : "0 words \u00B7 0 chars";
    }
  }

  function saveDraft() {
    try {
      const draft = {
        title: titleInput.value,
        category: categorySelect.value,
        excerpt: excerptInput.value,
        content: contentInput.value,
      };
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage errors
    }
  }

  function loadDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw);
      if (!draft || typeof draft !== "object") return;

      if (draft.title) titleInput.value = draft.title;
      if (draft.category) categorySelect.value = draft.category;
      if (draft.excerpt) excerptInput.value = draft.excerpt;
      if (draft.content) contentInput.value = draft.content;
    } catch {
      // Ignore malformed draft data
    }
  }

  function clearDraft() {
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  function openPreviewModal() {
    if (!modalOverlay) return;
    lastFocusedEl = document.activeElement;
    const formattedDate = BlogApi.formatDate(new Date().toISOString().slice(0, 10));

    if (modalCategory) {
      modalCategory.textContent = categorySelect.value || "General";
    }
    if (modalTitle) {
      modalTitle.textContent = titleInput.value.trim() || "Untitled Post";
    }
    if (modalMeta) {
      const author = authorInput.value.trim() || "Codomax Author";
      modalMeta.textContent = `By ${author} \u00B7 ${formattedDate}`;
    }
    if (modalBody) {
      modalBody.textContent =
        contentInput.value.trim() || "Start writing your article content to preview it here.";
    }

    modalOverlay.hidden = false;
    if (closePreviewBtn) closePreviewBtn.focus();
  }

  function closePreviewModal() {
    if (!modalOverlay) return;
    modalOverlay.hidden = true;
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
    }
  }

  loadDraft();
  updateCounters();

  [
    { el: titleInput, err: titleError },
    { el: excerptInput, err: excerptError },
    { el: contentInput, err: contentError },
  ].forEach(({ el, err }) => {
    el.addEventListener("input", () => {
      showFieldError(el, err, "");
      clearAlert();
      updateCounters();
      saveDraft();
    });
  });

  categorySelect.addEventListener("change", () => {
    showFieldError(categorySelect, categoryError, "");
    clearAlert();
    saveDraft();
  });

  if (previewBtn) {
    previewBtn.addEventListener("click", openPreviewModal);
  }
  if (closePreviewBtn) {
    closePreviewBtn.addEventListener("click", closePreviewModal);
  }
  if (previewDoneBtn) {
    previewDoneBtn.addEventListener("click", closePreviewModal);
  }
  if (modalOverlay) {
    modalOverlay.addEventListener("click", (event) => {
      if (event.target === modalOverlay) closePreviewModal();
    });
  }
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && modalOverlay && !modalOverlay.hidden) {
      closePreviewModal();
    }
  });

  if (clearDraftBtn) {
    clearDraftBtn.addEventListener("click", () => {
      form.reset();
      clearDraft();
      clearAlert();
      showFieldError(titleInput, titleError, "");
      showFieldError(categorySelect, categoryError, "");
      showFieldError(excerptInput, excerptError, "");
      showFieldError(contentInput, contentError, "");
      authorInput.value = user?.fullName || "";
      updateCounters();
    });
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (publishBtn.disabled) return;
    clearAlert();

    const titleValue = titleInput.value.trim();
    const categoryValue = categorySelect.value.trim();
    const excerptValue = excerptInput.value.trim();
    const contentValue = contentInput.value.trim();

    let isValid = true;

    if (!titleValue) {
      showFieldError(titleInput, titleError, "Post title is required.");
      isValid = false;
    } else if (titleValue.length < 5) {
      showFieldError(titleInput, titleError, "Post title must be at least 5 characters.");
      isValid = false;
    } else {
      showFieldError(titleInput, titleError, "");
    }

    if (!categoryValue) {
      showFieldError(categorySelect, categoryError, "Please select a category.");
      isValid = false;
    } else {
      showFieldError(categorySelect, categoryError, "");
    }

    if (excerptValue.length > 200) {
      showFieldError(excerptInput, excerptError, "Excerpt cannot exceed 200 characters.");
      isValid = false;
    } else {
      showFieldError(excerptInput, excerptError, "");
    }

    if (!contentValue) {
      showFieldError(contentInput, contentError, "Article content is required.");
      isValid = false;
    } else if (contentValue.length < 50) {
      showFieldError(
        contentInput,
        contentError,
        "Article content must be at least 50 characters."
      );
      isValid = false;
    } else {
      showFieldError(contentInput, contentError, "");
    }

    if (!isValid) {
      showAlert("Please correct the highlighted fields before publishing.", "error");
      return;
    }

    publishBtn.disabled = true;
    publishBtn.textContent = "Publishing…";
    form.inert = true;
    try {
      await BlogAuth.request("/blogs", {
        title: titleValue,
        category: categoryValue,
        excerpt: excerptValue,
        content: contentValue,
      });
    } catch (error) {
      if (error.status === 401) showSession(null);
      if (error.field === "title") showFieldError(titleInput, titleError, error.message);
      if (error.field === "category") showFieldError(categorySelect, categoryError, error.message);
      if (error.field === "excerpt") showFieldError(excerptInput, excerptError, error.message);
      if (error.field === "content") showFieldError(contentInput, contentError, error.message);
      showAlert(error.message, "error");
      publishBtn.disabled = !user;
      publishBtn.textContent = "Publish Post";
      form.inert = false;
      return;
    }

    clearDraft();
    showAlert("Blog post published! Redirecting to your dashboard...", "success");
    window.setTimeout(() => {
      window.location.href = "../dashboard/index.html";
    }, 1000);
  });
}
