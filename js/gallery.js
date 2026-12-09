// ==========================================================================
// ORIZZONTI SOSPESI - Galleria Supabase, Carosello Swiper e Lightbox Glass
// ==========================================================================

let allPhotos = [];
let currentVisiblePhotos = [];
let currentLightboxIndex = 0;
let lastFocusedElement = null;
let swiperInstance = null;

function escapeHtml(text) {
  if (!text) return "";
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function formatItalianDate(dateString) {
  if (!dateString) return "";
  const parts = dateString.split("-");
  if (parts.length !== 3) return dateString;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getCategoryLabel(category) {
  if (category === "colori-primari") return "Colori primari e secondari";
  if (category === "albe-tramonti" || category === "tramonto") return "Albe e tramonti";
  if (category === "mongolfiera") return "Mongolfiere";
  return category;
}

function filterPhotosByCategory(selectedFilter) {
  if (selectedFilter === "albe-tramonti") {
    return allPhotos.filter(
      (item) => item.category === "albe-tramonti" || item.category === "tramonto"
    );
  }
  return allPhotos.filter((item) => item.category === selectedFilter);
}

function showState(type, message) {
  const stateContainer = document.getElementById("gallery-state");
  const photoGrid = document.getElementById("photo-grid");

  photoGrid.hidden = true;
  stateContainer.hidden = false;

  if (type === "loading") {
    stateContainer.innerHTML = `
      <div class="state-message">
        <div class="spinner" aria-hidden="true"></div>
        <p>${escapeHtml(message)}</p>
      </div>
    `;
  } else if (type === "empty") {
    stateContainer.innerHTML = `
      <div class="state-message">
        <p><strong>Nessuna fotografia trovata</strong></p>
        <p>${escapeHtml(message)}</p>
      </div>
    `;
  } else if (type === "error") {
    stateContainer.innerHTML = `
      <div class="state-message state-error" role="alert">
        <p><strong>Errore di caricamento dei dati</strong></p>
        <p>${escapeHtml(message)}</p>
      </div>
    `;
  }
}

function renderLightboxContent() {
  const photo = currentVisiblePhotos[currentLightboxIndex];
  if (!photo) return;

  const imgEl = document.getElementById("lightbox-img");
  const titleEl = document.getElementById("lightbox-title");
  const detailsEl = document.getElementById("lightbox-details");
  const counterEl = document.getElementById("lightbox-counter");

  const locationText = photo.locations
    ? `${photo.locations.name} (${photo.locations.country})`
    : "Luogo non specificato";
  const specsText = photo.camera_settings ? ` · ${photo.camera_settings}` : "";

  imgEl.src = photo.image_url;
  imgEl.alt = photo.alt_text;
  titleEl.textContent = photo.title;
  detailsEl.textContent = `${getCategoryLabel(photo.category)} · ${locationText} · ${formatItalianDate(photo.shot_date)}${specsText}`;
  counterEl.textContent = `${currentLightboxIndex + 1} / ${currentVisiblePhotos.length}`;
}

function openLightbox(index) {
  if (!currentVisiblePhotos.length) return;
  lastFocusedElement = document.activeElement;
  currentLightboxIndex = index;
  renderLightboxContent();

  const backdrop = document.getElementById("photo-lightbox");
  backdrop.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";

  const closeBtn = document.getElementById("lightbox-close");
  if (closeBtn) closeBtn.focus();
}

function closeLightbox() {
  const backdrop = document.getElementById("photo-lightbox");
  if (!backdrop || backdrop.getAttribute("aria-hidden") === "true") return;

  backdrop.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";

  if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
    lastFocusedElement.focus();
  }
}

function navigateLightbox(direction) {
  if (!currentVisiblePhotos.length) return;
  currentLightboxIndex =
    (currentLightboxIndex + direction + currentVisiblePhotos.length) %
    currentVisiblePhotos.length;
  renderLightboxContent();
}

function setupLightboxEvents() {
  const backdrop = document.getElementById("photo-lightbox");
  const closeBtn = document.getElementById("lightbox-close");
  const prevBtn = document.getElementById("lightbox-prev");
  const nextBtn = document.getElementById("lightbox-next");

  if (!backdrop) return;

  closeBtn.addEventListener("click", closeLightbox);
  prevBtn.addEventListener("click", () => navigateLightbox(-1));
  nextBtn.addEventListener("click", () => navigateLightbox(1));

  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) {
      closeLightbox();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (backdrop.getAttribute("aria-hidden") === "true") return;

    if (event.key === "Escape") {
      closeLightbox();
    } else if (event.key === "ArrowLeft") {
      navigateLightbox(-1);
    } else if (event.key === "ArrowRight") {
      navigateLightbox(1);
    }
  });
}

function renderFeaturedSwiper(photos) {
  const featuredSection = document.getElementById("featured-section");
  const swiperWrapper = document.getElementById("swiper-wrapper");

  if (!photos || photos.length === 0) {
    featuredSection.hidden = true;
    return;
  }

  const featuredPhotos = photos.slice(0, 4);

  swiperWrapper.innerHTML = featuredPhotos
    .map((photo) => {
      const locationName = photo.locations
        ? `${photo.locations.name}, ${photo.locations.country}`
        : "Luogo non specificato";

      return `
        <div class="swiper-slide">
          <img src="${escapeHtml(photo.image_url)}" alt="${escapeHtml(photo.alt_text)}" loading="lazy">
          <div class="slide-overlay">
            <h3>${escapeHtml(photo.title)}</h3>
            <p>${escapeHtml(locationName)} · ${formatItalianDate(photo.shot_date)}</p>
          </div>
        </div>
      `;
    })
    .join("");

  featuredSection.hidden = false;

  if (swiperInstance) {
    swiperInstance.destroy(true, true);
  }

  swiperInstance = new Swiper("#featured-swiper", {
    loop: featuredPhotos.length > 1,
    keyboard: {
      enabled: true
    },
    pagination: {
      el: ".swiper-pagination",
      clickable: true
    },
    navigation: {
      nextEl: ".swiper-button-next",
      prevEl: ".swiper-button-prev"
    }
  });
}

function renderPhotoGrid(photos) {
  const stateContainer = document.getElementById("gallery-state");
  const photoGrid = document.getElementById("photo-grid");

  currentVisiblePhotos = photos || [];

  if (currentVisiblePhotos.length === 0) {
    showState("empty", "Non ci sono ancora fotografie disponibili per questa serie.");
    return;
  }

  stateContainer.hidden = true;
  photoGrid.hidden = false;

  photoGrid.innerHTML = currentVisiblePhotos
    .map((photo, index) => {
      const locationText = photo.locations
        ? `${photo.locations.name} (${photo.locations.country})`
        : "Luogo sconosciuto";

      const specsHtml = photo.camera_settings
        ? `<p class="photo-specs">${escapeHtml(photo.camera_settings)}</p>`
        : "";

      return `
        <article class="photo-card" tabindex="0" role="button" data-index="${index}" aria-label="Apri ${escapeHtml(photo.title)} a schermo intero">
          <div class="photo-thumb">
            <img src="${escapeHtml(photo.image_url)}" alt="${escapeHtml(photo.alt_text)}" loading="lazy">
            <span class="photo-expand-hint" aria-hidden="true">Ingrandisci</span>
          </div>
          <div class="photo-content">
            <span class="badge-category">${escapeHtml(getCategoryLabel(photo.category))}</span>
            <h3>${escapeHtml(photo.title)}</h3>
            <p class="photo-location">${escapeHtml(locationText)} · ${formatItalianDate(photo.shot_date)}</p>
            ${specsHtml}
          </div>
        </article>
      `;
    })
    .join("");

  const cards = photoGrid.querySelectorAll(".photo-card");
  cards.forEach((card) => {
    const idx = Number(card.dataset.index);
    card.addEventListener("click", () => openLightbox(idx));
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openLightbox(idx);
      }
    });
  });
}

function setupFilters() {
  const filterButtons = document.querySelectorAll(".filter-btn");

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const selectedFilter = button.dataset.filter;

      filterButtons.forEach((btn) => {
        btn.setAttribute("aria-pressed", btn === button ? "true" : "false");
      });

      renderPhotoGrid(filterPhotosByCategory(selectedFilter));
    });
  });
}

async function loadGalleryData() {
  showState("loading", "Caricamento delle fotografie dal database in corso...");

  try {
    if (!window.supabase || typeof APP_CONFIG === "undefined") {
      throw new Error("Configurazione Supabase non disponibile.");
    }

    const supabaseClient = window.supabase.createClient(
      APP_CONFIG.supabaseUrl,
      APP_CONFIG.supabaseKey
    );

    const { data, error } = await supabaseClient
      .from("photos")
      .select(`
        id,
        title,
        category,
        image_url,
        alt_text,
        shot_date,
        camera_settings,
        locations (
          name,
          country
        )
      `)
      .order("shot_date", { ascending: false });

    if (error) {
      throw error;
    }

    allPhotos = data || [];

    if (allPhotos.length === 0) {
      showState("empty", "L'archivio fotografico è attualmente vuoto.");
      return;
    }

    renderFeaturedSwiper(allPhotos);

    const activeBtn = document.querySelector('.filter-btn[aria-pressed="true"]');
    const initialFilter = activeBtn ? activeBtn.dataset.filter : "colori-primari";
    renderPhotoGrid(filterPhotosByCategory(initialFilter));
  } catch (err) {
    console.error("Errore Supabase:", err);
    showState(
      "error",
      "Impossibile recuperare le fotografie in questo momento. Riprova più tardi."
    );
  }
}

document.addEventListener("DOMContentLoaded", () => {
  setupFilters();
  setupLightboxEvents();
  loadGalleryData();
});
