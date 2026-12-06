document.addEventListener("DOMContentLoaded", async () => {
  const id = new URLSearchParams(window.location.search).get("id");
  const status = document.getElementById("edit-status");
  const login = document.getElementById("edit-login");
  const cancel = document.getElementById("cancel-edit");
  const form = document.getElementById("edit-form");
  const fields = document.getElementById("edit-fields");

  function showStatus(message) {
    status.textContent = message;
    status.hidden = false;
  }

  if (!id) {
    showStatus("This link is missing a blog ID.");
    return;
  }

  let blog;
  try {
    ({ blog } = await BlogApi.request(BlogApi.postPath(id)));
  } catch (error) {
    showStatus(error.message);
    return;
  }

  const details = BlogApi.postPage("blog-details", blog.id);
  cancel.href = details;
  if (!blog.canEdit) {
    login.hidden = blog.canEdit === false;
    showStatus(blog.canEdit === false ? "Only the author can edit this post." : "Log in to edit your post.");
    return;
  }

  const keys = ["title", "category", "excerpt", "content"];
  const initial = {};
  for (const key of keys) {
    const input = form.elements.namedItem(key);
    input.value = blog[key];
    initial[key] = input.value.trim();
  }
  form.hidden = false;
  fields.disabled = false;
  status.hidden = true;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (fields.disabled) return;

    const changes = {};
    for (const key of keys) {
      const value = form.elements.namedItem(key).value.trim();
      if (value !== initial[key]) changes[key] = value;
    }
    if (!Object.keys(changes).length) {
      showStatus("There are no changes to save.");
      return;
    }

    fields.disabled = true;
    showStatus("Saving changes…");
    try {
      await BlogAuth.request(BlogApi.postPath(blog.id), changes, "PATCH");
      window.location.href = details;
    } catch (error) {
      const accessChanged = [401, 403, 404].includes(error.status);
      fields.disabled = accessChanged;
      login.hidden = error.status !== 401;
      showStatus(error.message);
      if (error.field && !accessChanged) form.elements.namedItem(error.field)?.focus();
    }
  });
});
