// ==========================================================================
// ORIZZONTI SOSPESI - Gestione Galleria Supabase e Carosello Swiper
// ==========================================================================

let allPhotos = [];
let swiperInstance = null;

// Funzione di sicurezza per evitare caratteri HTML non validi
function escapeHtml(text) {
  if (!text) return "";
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// Formatta la data da YYYY-MM-DD a DD/MM/YYYY
function formatItalianDate(dateString) {
  if (!dateString) return "";
  const parts = dateString.split("-");
  if (parts.length !== 3) return dateString;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

// Restituisce l'etichetta leggibile della categoria
function getCategoryLabel(category) {
  if (category === "tramonto") return "Tramonto";
  if (category === "mongolfiera") return "Mongolfiera";
  return category;
}

// Mostra uno degli stati alternativi: caricamento, vuoto o errore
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

// Inizializza il carosello Swiper (libreria CDN) con gli scatti principali
function renderFeaturedSwiper(photos) {
  const featuredSection = document.getElementById("featured-section");
  const swiperWrapper = document.getElementById("swiper-wrapper");

  if (!photos || photos.length === 0) {
    featuredSection.hidden = true;
    return;
  }

  // Prende fino a 4 fotografie per il carosello in evidenza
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

// Genera le card della griglia principale
function renderPhotoGrid(photos) {
  const stateContainer = document.getElementById("gallery-state");
  const photoGrid = document.getElementById("photo-grid");

  if (!photos || photos.length === 0) {
    showState("empty", "Non ci sono ancora fotografie disponibili per questa selezione.");
    return;
  }

  stateContainer.hidden = true;
  photoGrid.hidden = false;

  photoGrid.innerHTML = photos
    .map((photo) => {
      const locationText = photo.locations
        ? `${photo.locations.name} (${photo.locations.country})`
        : "Luogo sconosciuto";

      const specsHtml = photo.camera_settings
        ? `<p class="photo-specs">${escapeHtml(photo.camera_settings)}</p>`
        : "";

      return `
        <article class="photo-card">
          <div class="photo-thumb">
            <img src="${escapeHtml(photo.image_url)}" alt="${escapeHtml(photo.alt_text)}" loading="lazy">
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
}

// Configura i pulsanti di filtro per categoria
function setupFilters() {
  const filterButtons = document.querySelectorAll(".filter-btn");

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const selectedFilter = button.dataset.filter;

      filterButtons.forEach((btn) => {
        btn.setAttribute("aria-pressed", btn === button ? "true" : "false");
      });

      if (selectedFilter === "all") {
        renderPhotoGrid(allPhotos);
      } else {
        const filtered = allPhotos.filter((item) => item.category === selectedFilter);
        renderPhotoGrid(filtered);
      }
    });
  });
}

// Caricamento iniziale dei dati da Supabase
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
    renderPhotoGrid(allPhotos);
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
  loadGalleryData();
});