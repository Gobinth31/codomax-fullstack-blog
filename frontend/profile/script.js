document.addEventListener("DOMContentLoaded", async () => {
  const status = document.getElementById("profile-status");
  const form = document.getElementById("profile-form");
  const fields = document.getElementById("profile-fields");
  const name = document.getElementById("profile-name");
  const bio = document.getElementById("profile-bio");

  function show(message) {
    status.hidden = false;
    status.textContent = message;
  }

  function populate(profile) {
    document.getElementById("profile-email").value = profile.email || "";
    name.value = profile.fullName;
    bio.value = profile.biography;
    const joined = document.getElementById("profile-created");
    joined.dateTime = profile.createdAt;
    joined.textContent = BlogApi.formatDate(profile.createdAt.slice(0, 10));
  }

  try {
    const { profile } = await BlogAuth.request("/profile");
    populate(profile);
    form.hidden = false;
    fields.disabled = false;
    status.hidden = true;
  } catch (error) {
    show(error.message);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (fields.disabled) return;
    fields.disabled = true;
    show("Saving profile…");
    try {
      const { profile } = await BlogAuth.request("/profile", {
        fullName: name.value, biography: bio.value,
      }, "PATCH");
      populate(profile);
      show("Profile saved.");
      document.dispatchEvent(new Event("blog-session-changed"));
    } catch (error) {
      show(error.message);
    } finally {
      fields.disabled = false;
    }
  });

  document.getElementById("profile-logout").addEventListener("click", async () => {
    fields.disabled = true;
    try {
      await BlogAuth.logout();
    } catch (error) {
      fields.disabled = false;
      show(error.message);
    }
  });
});
