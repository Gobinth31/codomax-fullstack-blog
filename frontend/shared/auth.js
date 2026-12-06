const BlogAuth = (() => {
  function goToLogin() {
    window.location.replace("/login/index.html");
  }

  async function request(path, body, method) {
    try {
      return await BlogApi.request(path, body, method);
    } catch (error) {
      if (error.status === 401) goToLogin();
      throw error;
    }
  }

  async function logout() {
    await request("/auth/logout", {});
    goToLogin();
  }

  return { request, logout, goToLogin };
})();
