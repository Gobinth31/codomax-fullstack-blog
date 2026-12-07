document.addEventListener("DOMContentLoaded", () => {
  const primary = document.querySelector('[data-session-nav="primary"]');
  const footer = document.querySelector('[data-session-nav="footer"] ul');
  const primaryList = primary.querySelector("ul");
  const mode = document.body.dataset.session;
  const guestContent = mode === "guest" ? document.querySelector("main") : null;
  const page = window.location.pathname.split("/").filter(Boolean)[0];
  let renderedSession;
  let profileDisclosure;
  let checking = false;
  let signingOut = false;

  const status = document.createElement("span");
  status.setAttribute("role", "status");
  const retry = document.createElement("button");
  retry.type = "button";
  retry.className = "nav-retry";
  retry.textContent = "Retry";
  retry.hidden = true;
  const feedback = document.createElement("div");
  feedback.className = "nav-feedback";
  feedback.hidden = true;
  feedback.append(status, retry);
  primary.append(feedback);

  function makeLink(label, path) {
    const link = document.createElement("a");
    link.href = `/${path}/index.html`;
    link.textContent = label;
    if (page === path) link.setAttribute("aria-current", "page");
    return link;
  }

  function makeItem(element) {
    const item = document.createElement("li");
    item.append(element);
    return item;
  }

  function makeProfile(user) {
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "nav-profile-toggle";
    trigger.textContent = "Profile";
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", "nav-profile-panel");

    const panel = document.createElement("div");
    panel.id = "nav-profile-panel";
    panel.className = "nav-profile-panel";
    panel.hidden = true;

    const name = document.createElement("strong");
    name.className = "nav-profile-name";
    name.textContent = user.fullName;
    const email = document.createElement("span");
    email.className = "nav-profile-email";
    email.textContent = user.email;
    const profileLink = makeLink("My Profile", "profile");
    const logout = document.createElement("button");
    logout.type = "button";
    logout.className = "nav-profile-logout";
    logout.textContent = "Logout";
    panel.append(name, email, profileLink, logout);

    const item = makeItem(trigger);
    item.className = "nav-profile";
    item.append(panel);
    profileDisclosure = { item, trigger, panel };

    trigger.addEventListener("click", () => {
      panel.hidden = !panel.hidden;
      trigger.setAttribute("aria-expanded", String(!panel.hidden));
    });
    logout.addEventListener("click", async () => {
      if (signingOut) return;
      signingOut = true;
      logout.disabled = true;
      logout.textContent = "Logging out…";
      showStatus("Logging out…");
      try {
        await BlogAuth.logout();
      } catch (error) {
        signingOut = false;
        logout.disabled = false;
        logout.textContent = "Logout";
        showStatus(error.message);
        trigger.focus();
      }
    });
    return item;
  }

  function closeProfile(restoreFocus = false) {
    if (!profileDisclosure || profileDisclosure.panel.hidden) return;
    const { trigger, panel } = profileDisclosure;
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus) trigger.focus();
  }

  function render(user, available) {
    const identity = available ? JSON.stringify(user ? [user.id, user.fullName, user.email] : null) : "unavailable";
    if (renderedSession === identity) return;
    renderedSession = identity;
    const hadProfileFocus = profileDisclosure?.item.contains(document.activeElement);
    profileDisclosure = null;

    const links = [["Home", "home"]];
    if (available) {
      links.push(...(user
        ? [["Dashboard", "dashboard"], ["Create Blog", "create-blog"]]
        : [["Login", "login"], ["Register", "register"]]));
    }
    const items = links.map(([label, path]) => makeItem(makeLink(label, path)));
    if (user) items.push(makeProfile(user));
    primaryList.replaceChildren(...items);
    footer.replaceChildren(...links.map(([label, path]) => makeItem(makeLink(label, path))));
    if (hadProfileFocus) (profileDisclosure?.trigger || primaryList.querySelector("a")).focus();
  }

  function showStatus(message, canRetry = false) {
    status.textContent = message;
    retry.hidden = !canRetry;
    feedback.hidden = !message;
  }

  async function checkSession() {
    if (checking || signingOut) return;
    checking = true;
    primary.setAttribute("aria-busy", "true");
    retry.disabled = true;
    try {
      const user = await BlogApi.currentUser();
      if (signingOut) return;
      if (user && mode === "guest") {
        window.location.replace("/dashboard/index.html");
        return;
      }
      if (!user && mode === "required") {
        BlogAuth.goToLogin();
        return;
      }
      render(user, true);
      showStatus("");
      if (guestContent) guestContent.hidden = false;
    } catch {
      if (signingOut) return;
      render(null, false);
      showStatus("Could not check your session.", true);
      if (guestContent) guestContent.hidden = false;
    } finally {
      checking = false;
      retry.disabled = false;
      primary.removeAttribute("aria-busy");
    }
  }

  retry.addEventListener("click", async () => {
    await checkSession();
    if (feedback.hidden) primaryList.querySelector("a").focus();
  });
  document.addEventListener("click", (event) => {
    if (profileDisclosure && !profileDisclosure.item.contains(event.target)) closeProfile();
  });
  document.addEventListener("focusin", (event) => {
    if (profileDisclosure && !profileDisclosure.item.contains(event.target)) closeProfile();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && profileDisclosure && !profileDisclosure.panel.hidden) {
      event.preventDefault();
      closeProfile(true);
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") checkSession();
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) checkSession();
  });
  document.addEventListener("blog-session-changed", checkSession);
  checkSession();
});
