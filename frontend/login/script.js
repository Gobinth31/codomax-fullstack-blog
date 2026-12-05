document.addEventListener("DOMContentLoaded", () => {
  initActiveNav();
  initPasswordToggle();
  initLoginForm();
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
      } else if (currentPath.endsWith("/login") || currentPath.endsWith("/login/index.html")) {
        if (link.getAttribute("href")?.includes("../login/index.html")) {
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

function initPasswordToggle() {
  const passwordInput = document.getElementById("password");
  const toggleBtn = document.getElementById("toggle-password");
  if (!passwordInput || !toggleBtn) return;

  toggleBtn.addEventListener("click", () => {
    const isHidden = passwordInput.type === "password";
    passwordInput.type = isHidden ? "text" : "password";
    toggleBtn.textContent = isHidden ? "Hide" : "Show";
    toggleBtn.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
    toggleBtn.setAttribute("aria-pressed", String(isHidden));
  });
}

function initLoginForm() {
  const form = document.getElementById("login-form");
  const emailInput = document.getElementById("email");
  const passwordInput = document.getElementById("password");
  const rememberCheckbox = document.getElementById("remember-me");
  const emailError = document.getElementById("email-error");
  const passwordError = document.getElementById("password-error");
  const alertBox = document.getElementById("login-alert");

  if (!form || !emailInput || !passwordInput) return;

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

  emailInput.addEventListener("input", () => {
    showFieldError(emailInput, emailError, "");
    clearAlert();
  });

  passwordInput.addEventListener("input", () => {
    showFieldError(passwordInput, passwordError, "");
    clearAlert();
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    clearAlert();

    const emailValue = emailInput.value.trim();
    const passwordValue = passwordInput.value;
    let isValid = true;

    if (!emailValue) {
      showFieldError(emailInput, emailError, "Email address is required.");
      isValid = false;
    } else if (!emailRegex.test(emailValue)) {
      showFieldError(emailInput, emailError, "Please enter a valid email address.");
      isValid = false;
    } else {
      showFieldError(emailInput, emailError, "");
    }

    if (!passwordValue) {
      showFieldError(passwordInput, passwordError, "Password is required.");
      isValid = false;
    } else {
      showFieldError(passwordInput, passwordError, "");
    }

    if (!isValid) {
      showAlert("Please fix the errors below before logging in.", "error");
      return;
    }

    const authenticatedUser = authenticateUser(emailValue, passwordValue);
    if (!authenticatedUser) {
      showAlert("Invalid email or password. Please try again.", "error");
      return;
    }

    const sessionUser = {
      name: authenticatedUser.name || authenticatedUser.fullName || "Codomax User",
      email: authenticatedUser.email,
      rememberMe: Boolean(rememberCheckbox?.checked),
      loggedInAt: new Date().toISOString(),
    };

    try {
      localStorage.setItem("codomax_current_user", JSON.stringify(sessionUser));
    } catch {
      showAlert("Unable to save session in browser storage.", "error");
      return;
    }

    showAlert("Login successful! Redirecting to your dashboard...", "success");
    window.setTimeout(() => {
      window.location.href = "../dashboard/index.html";
    }, 500);
  });
}

function authenticateUser(email, password) {
  const normalizedEmail = email.toLowerCase();
  let users = [];

  try {
    const raw = localStorage.getItem("codomax_users");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        users = parsed;
      }
    }
  } catch {
    users = [];
  }

  const matchedUser = users.find(
    (user) =>
      user &&
      typeof user.email === "string" &&
      user.email.toLowerCase() === normalizedEmail &&
      user.password === password
  );

  if (matchedUser) {
    return matchedUser;
  }

  if (users.length === 0 && normalizedEmail === "intern@codomax.com" && password === "Codomax@2026") {
    return {
      name: "Codomax Intern",
      email: "intern@codomax.com",
    };
  }

  return null;
}
