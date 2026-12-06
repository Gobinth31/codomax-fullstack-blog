document.addEventListener("DOMContentLoaded", async () => {
  const id = new URLSearchParams(window.location.search).get("id");
  const status = document.getElementById("post-status");
  if (!id) {
    status.textContent = "This link is missing a blog ID.";
    return;
  }

  try {
    const { blog } = await BlogApi.request("/blogs/" + encodeURIComponent(id));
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
  } catch (error) {
    status.textContent = error.message;
  }
});
