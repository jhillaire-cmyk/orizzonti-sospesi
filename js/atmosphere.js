// ==========================================================================
// ORIZZONTI SOSPESI - Selettore Atmosfera Luminosa (Option 2)
// ==========================================================================

(function () {
  const STORAGE_KEY = "orizzonti-atmosphere";
  const VALID_THEMES = ["tramonto", "alba", "golden", "crepuscolo"];

  function applyAtmosphere(themeName) {
    const theme = VALID_THEMES.includes(themeName) ? themeName : "tramonto";
    document.body.setAttribute("data-atmosphere", theme);

    const buttons = document.querySelectorAll(".atmo-btn");
    buttons.forEach((btn) => {
      const isSelected = btn.dataset.atmosphere === theme;
      btn.setAttribute("aria-pressed", isSelected ? "true" : "false");
    });

    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (e) {
      // Ignora se localStorage non è disponibile
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    let savedTheme = "tramonto";
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored && VALID_THEMES.includes(stored)) {
        savedTheme = stored;
      }
    } catch (e) {
      // Usa il tema predefinito
    }

    applyAtmosphere(savedTheme);

    const buttons = document.querySelectorAll(".atmo-btn");
    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        applyAtmosphere(btn.dataset.atmosphere);
      });
    });
  });
})();
