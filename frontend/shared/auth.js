const BlogAuth = (() => {
  let logoutRequest;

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

  function logout() {
    if (!logoutRequest) {
      logoutRequest = request("/auth/logout", {}).then(goToLogin).finally(() => {
        logoutRequest = undefined;
      });
    }
    return logoutRequest;
  }

  return { request, logout, goToLogin };
})();
