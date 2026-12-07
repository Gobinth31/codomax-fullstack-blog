document.addEventListener("DOMContentLoaded", () => {
  initPasswordToggle("password", "toggle-password", "password");
  initPasswordToggle("confirm-password", "toggle-confirm-password", "confirm password");
  initRegisterForm();
});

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
  const submitButton = form.querySelector('button[type="submit"]');
  const cooldownKey = "codomax-signup-retry-until";
  let processing = false;
  let retryUntil = 0;
  let countdown;

  try {
    const saved = Number(sessionStorage.getItem(cooldownKey));
    if (Number.isSafeInteger(saved) && saved > Date.now()) retryUntil = saved;
  } catch {
    // The countdown still works on this page when browser storage is disabled.
  }

  function updateSubmit() {
    const seconds = Math.max(0, Math.ceil((retryUntil - Date.now()) / 1000));
    submitButton.disabled = processing || seconds > 0;
    if (seconds > 0) {
      const minutes = Math.floor(seconds / 60);
      const time = minutes ? `${minutes}m ${seconds % 60}s` : `${seconds}s`;
      submitButton.textContent = `Retry in ${time}`;
      return;
    }
    submitButton.textContent = processing ? "Creating account…" : "Create Account";
    if (countdown) {
      window.clearInterval(countdown);
      countdown = undefined;
    }
  }

  function startCountdown() {
    updateSubmit();
    countdown ??= window.setInterval(updateSubmit, 1000);
  }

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
    if (!alertBox || retryUntil > Date.now()) return;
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

  if (retryUntil) {
    showAlert("Registration is temporarily paused. Wait for the countdown before trying again.", "error");
    startCountdown();
  } else {
    updateSubmit();
  }
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (processing || retryUntil > Date.now()) return;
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

    processing = true;
    updateSubmit();
    try {
      const result = await BlogApi.request("/auth/register", {
        fullName: fullNameValue,
        email: emailValue,
        password: passwordValue,
        termsAccepted,
      });
      form.reset();
      showAlert(result.message, "success");
    } catch (error) {
      if (error.field === "fullName") showFieldError(fullNameInput, fullNameError, error.message);
      if (error.field === "email") showFieldError(emailInput, emailError, error.message);
      if (error.field === "password") showFieldError(passwordInput, passwordError, error.message);
      if (error.field === "termsAccepted") showFieldError(null, termsError, error.message);
      showAlert(error.message, "error");
      if (error.status === 429) {
        retryUntil = Date.now() + (error.retryAfter || 60) * 1000;
        try {
          sessionStorage.setItem(cooldownKey, String(retryUntil));
        } catch {
          // Keep the cooldown in memory if browser storage is disabled.
        }
        startCountdown();
      }
    } finally {
      processing = false;
      updateSubmit();
    }
  });
}
