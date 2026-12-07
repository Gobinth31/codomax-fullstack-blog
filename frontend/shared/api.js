const BlogApi = (() => {
  let sessionRequest;

  async function request(path, body, method = body === undefined ? "GET" : "POST") {
    let response;
    try {
      response = await fetch("/api" + path, {
        method,
        ...(path === "/auth/me" && { signal: AbortSignal.timeout(10000) }),
        ...(["/auth/register", "/auth/login"].includes(path) && { signal: AbortSignal.timeout(15000) }),
        ...(body !== undefined && {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
      });
    } catch {
      throw new Error("Could not reach the blog server. Please try again.");
    }

    if (response.status === 204) return;
    const result = await response.json().catch(() => null);
    if (!response.ok) {
      const error = new Error(result?.error?.message || "The blog server could not complete the request.");
      error.status = response.status;
      error.field = result?.error?.field;
      if (error.status === 429) {
        const retryAfter = Number(response.headers.get("Retry-After"));
        if (Number.isSafeInteger(retryAfter) && retryAfter > 0) error.retryAfter = retryAfter;
      }
      if (error.status === 401 && method !== "GET" && !path.startsWith("/auth/")) {
        document.dispatchEvent(new Event("blog-session-changed"));
      }
      throw error;
    }
    if (!result) throw new Error("The blog server returned an invalid response.");
    return result;
  }

  function currentUser() {
    if (!sessionRequest) {
      sessionRequest = request("/auth/me").then(({ user }) => {
        if (!user?.id) throw new Error("The server returned an invalid session.");
        return user;
      }).catch((error) => {
        if (error.status === 401) return null;
        throw error;
      }).finally(() => {
        sessionRequest = undefined;
      });
    }
    return sessionRequest;
  }

  function formatDate(date) {
    return new Date(date + "T00:00:00Z").toLocaleDateString("en-US", {
      dateStyle: "long",
      timeZone: "UTC",
    });
  }

  function postPath(id) {
    return "/blogs/" + encodeURIComponent(id);
  }

  function postPage(page, id) {
    return "../" + page + "/index.html?id=" + encodeURIComponent(id);
  }

  function filterBlogs(blogs, search, category) {
    const query = search.trim().toLowerCase();
    return blogs.filter((blog) => (category === "all" || blog.category === category) &&
      (blog.title.toLowerCase().includes(query) || blog.excerpt.toLowerCase().includes(query)));
  }

  function populateCategories(select, blogs) {
    const previous = select.value;
    const categories = [...new Set(blogs.map((blog) => blog.category))].sort();
    select.replaceChildren(new Option("All Categories", "all"));
    for (const category of categories) select.add(new Option(category, category));
    select.value = categories.includes(previous) ? previous : "all";
  }

  return { request, currentUser, formatDate, postPath, postPage, filterBlogs, populateCategories };
})();
