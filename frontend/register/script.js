document.addEventListener("DOMContentLoaded", () => {
  initActiveNav();
  initPasswordToggle("password", "toggle-password", "password");
  initPasswordToggle("confirm-password", "toggle-confirm-password", "confirm password");
  initRegisterForm();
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
      } else if (currentPath.endsWith("/register") || currentPath.endsWith("/register/index.html")) {
        if (link.getAttribute("href")?.includes("../register/index.html")) {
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

function initPasswordToggle(inputId, buttonId, labelSubject) {
  const passwordInput = document.getElementById(inputId);
  const toggleBtn = document.getElementById(buttonId);
  if (!passwordInput || !toggleBtn) return;

  toggleBtn.addEventListener("click", () => {
    const isHidden = passwordInput.type === "password";
    passwordInput.type = isHidden ? "text" : "password";
    toggleBtn.textContent = isHidden ? "Hide" : "Show";
    toggleBtn.setAttribute(
      "aria-label",
      isHidden ? `Hide ${labelSubject}` : `Show ${labelSubject}`
    );
    toggleBtn.setAttribute("aria-pressed", String(isHidden));
  });
}

function initRegisterForm() {
  const form = document.getElementById("register-form");
  const fullNameInput = document.getElementById("full-name");
  const emailInput = document.getElementById("email");
  const passwordInput = document.getElementById("password");
  const confirmPasswordInput = document.getElementById("confirm-password");
  const termsCheckbox = document.getElementById("terms");

  const fullNameError = document.getElementById("full-name-error");
  const emailError = document.getElementById("email-error");
  const passwordError = document.getElementById("password-error");
  const confirmPasswordError = document.getElementById("confirm-password-error");
  const termsError = document.getElementById("terms-error");
  const alertBox = document.getElementById("register-alert");

  if (!form || !fullNameInput || !emailInput || !passwordInput || !confirmPasswordInput || !termsCheckbox) {
    return;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const passwordPolicyRegex = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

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

  fullNameInput.addEventListener("input", () => {
    showFieldError(fullNameInput, fullNameError, "");
    clearAlert();
  });

  emailInput.addEventListener("input", () => {
    showFieldError(emailInput, emailError, "");
    clearAlert();
  });

  passwordInput.addEventListener("input", () => {
    showFieldError(passwordInput, passwordError, "");
    clearAlert();
  });

  confirmPasswordInput.addEventListener("input", () => {
    showFieldError(confirmPasswordInput, confirmPasswordError, "");
    clearAlert();
  });

  termsCheckbox.addEventListener("change", () => {
    showFieldError(null, termsError, "");
    clearAlert();
  });

  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = false;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submitButton.disabled) return;
    clearAlert();

    const fullNameValue = fullNameInput.value.trim();
    const emailValue = emailInput.value.trim();
    const passwordValue = passwordInput.value;
    const confirmPasswordValue = confirmPasswordInput.value;
    const termsAccepted = termsCheckbox.checked;

    let isValid = true;

    if (!fullNameValue || fullNameValue.length < 2) {
      showFieldError(fullNameInput, fullNameError, "Full name must be at least 2 characters.");
      isValid = false;
    } else {
      showFieldError(fullNameInput, fullNameError, "");
    }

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
    } else if (!passwordPolicyRegex.test(passwordValue)) {
      showFieldError(
        passwordInput,
        passwordError,
        "Password must be at least 8 characters with at least one letter and one number."
      );
      isValid = false;
    } else {
      showFieldError(passwordInput, passwordError, "");
    }

    if (!confirmPasswordValue) {
      showFieldError(confirmPasswordInput, confirmPasswordError, "Please confirm your password.");
      isValid = false;
    } else if (confirmPasswordValue !== passwordValue) {
      showFieldError(confirmPasswordInput, confirmPasswordError, "Passwords do not match.");
      isValid = false;
    } else {
      showFieldError(confirmPasswordInput, confirmPasswordError, "");
    }

    if (!termsAccepted) {
      showFieldError(null, termsError, "You must agree to the Terms & Conditions.");
      isValid = false;
    } else {
      showFieldError(null, termsError, "");
    }

    if (!isValid) {
      showAlert("Please correct the highlighted fields and try again.", "error");
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "Creating account…";
    try {
      await BlogApi.request("/auth/register", {
        fullName: fullNameValue,
        email: emailValue,
        password: passwordValue,
        termsAccepted,
      });
    } catch (error) {
      if (error.field === "fullName") showFieldError(fullNameInput, fullNameError, error.message);
      if (error.field === "email") showFieldError(emailInput, emailError, error.message);
      if (error.field === "password") showFieldError(passwordInput, passwordError, error.message);
      if (error.field === "termsAccepted") showFieldError(null, termsError, error.message);
      showAlert(error.message, "error");
      submitButton.disabled = false;
      submitButton.textContent = "Create Account";
      return;
    }

    form.reset();
    showAlert("Check your email for the confirmation link, then log in.", "success");
    submitButton.disabled = false;
    submitButton.textContent = "Create Account";
  });
}
