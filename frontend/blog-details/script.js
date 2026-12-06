document.addEventListener("DOMContentLoaded", async () => {
  const id = new URLSearchParams(window.location.search).get("id");
  const status = document.getElementById("post-status");
  if (!id) {
    status.textContent = "This link is missing a blog ID.";
    return;
  }

  try {
    const { blog } = await BlogApi.request(BlogApi.postPath(id));
    document.title = blog.title + " | Codomax Blog";
    document.getElementById("post-title").textContent = blog.title;
    document.getElementById("post-category").textContent = blog.category;
    document.getElementById("post-author").textContent = blog.author;
    const date = document.getElementById("post-date");
    date.dateTime = blog.date;
    date.textContent = BlogApi.formatDate(blog.date);
    document.getElementById("post-content").textContent = blog.content;
    document.getElementById("post").hidden = false;
    status.hidden = true;
    if (blog.canEdit) showOwnerActions(blog);
  } catch (error) {
    status.textContent = error.message;
  }
});


function showOwnerActions(blog) {
  const actions = document.getElementById("post-actions");
  const editLink = document.getElementById("edit-post");
  const deleteButton = document.getElementById("delete-post");
  const status = document.getElementById("mutation-status");
  actions.hidden = false;
  editLink.href = BlogApi.postPage("edit-blog", blog.id);

  deleteButton.addEventListener("click", async () => {
    if (deleteButton.disabled || !window.confirm(`Delete “${blog.title}”? This cannot be undone.`)) return;
    deleteButton.disabled = true;
    editLink.hidden = true;
    status.hidden = false;
    status.textContent = "Deleting blog post…";
    try {
      await BlogApi.request(BlogApi.postPath(blog.id), undefined, "DELETE");
      window.location.href = "../home/index.html";
    } catch (error) {
      status.textContent = error.message;
      if ([401, 403, 404].includes(error.status)) {
        actions.hidden = true;
      } else {
        editLink.hidden = false;
        deleteButton.disabled = false;
      }
    }
  });
}
