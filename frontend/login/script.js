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

  const confirmation = new URLSearchParams(window.location.search).get("confirmed");
  if (confirmation === "1") showAlert("Email confirmed. Log in to continue.", "success");
  if (confirmation === "0") showAlert("This email confirmation link is invalid or expired.", "error");

  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = false;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submitButton.disabled) return;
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

    submitButton.disabled = true;
    submitButton.textContent = "Logging in…";
    try {
      await BlogApi.request("/auth/login", {
        email: emailValue,
        password: passwordValue,
        rememberMe: Boolean(rememberCheckbox?.checked),
      });
    } catch (error) {
      if (error.field === "email") showFieldError(emailInput, emailError, error.message);
      if (error.field === "password") showFieldError(passwordInput, passwordError, error.message);
      showAlert(error.message, "error");
      submitButton.disabled = false;
      submitButton.textContent = "Log In";
      return;
    }

    showAlert("Login successful! Redirecting to your dashboard...", "success");
    window.setTimeout(() => {
      window.location.href = "../dashboard/index.html";
    }, 500);
  });
}
