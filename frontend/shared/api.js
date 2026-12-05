const BlogApi = (() => {
  async function request(path, body) {
    let response;
    try {
      response = await fetch("/api" + path, body === undefined ? {} : {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    } catch {
      throw new Error("Could not reach the blog server. Please try again.");
    }

    const result = await response.json().catch(() => null);
    if (!response.ok) {
      const error = new Error(result?.error?.message || "The blog server could not complete the request.");
      error.status = response.status;
      error.field = result?.error?.field;
      throw error;
    }
    if (!result) throw new Error("The blog server returned an invalid response.");
    return result;
  }

  async function currentUser() {
    try {
      return (await request("/auth/me")).user;
    } catch (error) {
      if (error.status === 401) return null;
      throw error;
    }
  }

  function formatDate(date) {
    return new Date(date + "T00:00:00Z").toLocaleDateString("en-US", {
      dateStyle: "long",
      timeZone: "UTC",
    });
  }

  return { request, currentUser, formatDate };
})();
