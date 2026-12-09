// ==========================================================================
// ORIZZONTI SOSPESI - Radar Tramonti Live (Supabase + API Sunrise-Sunset.org)
// ==========================================================================

let liveLocationsData = [];
let countdownTimer = null;

// Funzione di sicurezza per evitare caratteri HTML non validi
function escapeHtml(text) {
  if (!text) return "";
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// Estrae l'orario locale HH:MM dalla stringa ISO 8601 restituita dall'API v2
function formatLocalTimeFromIso(isoString) {
  if (!isoString) return "Non disponibile";
  const timePart = isoString.split("T")[1];
  if (!timePart) return isoString;
  return timePart.substring(0, 5);
}

// Converte la durata del giorno da secondi a formato "Xh Ym"
function formatDayLength(seconds) {
  if (typeof seconds !== "number" || Number.isNaN(seconds)) {
    return "Non disponibile";
  }
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
}

// Formatta i millisecondi rimanenti in HH:MM:SS
function formatDuration(ms) {
  if (ms <= 0) return "00:00:00";
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds]
    .map((unit) => String(unit).padStart(2, "0"))
    .join(":");
}

// Mostra uno degli stati alternativi: caricamento, vuoto o errore
function showLiveState(type, message) {
  const stateContainer = document.getElementById("live-state");
  const liveGrid = document.getElementById("live-grid");

  liveGrid.hidden = true;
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
        <p><strong>Nessuna località registrata</strong></p>
        <p>${escapeHtml(message)}</p>
      </div>
    `;
  } else if (type === "error") {
    stateContainer.innerHTML = `
      <div class="state-message state-error" role="alert">
        <p><strong>Errore nel servizio astronomico</strong></p>
        <p>${escapeHtml(message)}</p>
      </div>
    `;
  }
}

// Interroga l'API Sunrise-Sunset.org v2 per una singola coordinata
async function fetchSunDataForLocation(location) {
  const baseUrl = APP_CONFIG.sunriseApiBase;
  const todayUrl = `${baseUrl}?lat=${encodeURIComponent(location.latitude)}&lng=${encodeURIComponent(location.longitude)}`;

  const response = await fetch(todayUrl);
  if (!response.ok) {
    throw new Error(`Risposta HTTP ${response.status} dall'API astronomica.`);
  }

  const todayData = await response.json();
  if (!todayData || (!todayData.sunset && todayData.sun_status === "normal")) {
    throw new Error("Formato dati non valido ricevuto dall'API esterna.");
  }

  let nextSunsetIso = todayData.sunset;
  const now = Date.now();

  // Se il tramonto di oggi è già passato da oltre 30 minuti, recupera l'orario di domani
  if (nextSunsetIso && now > new Date(nextSunsetIso).getTime() + 30 * 60 * 1000) {
    const tomorrowUrl = `${todayUrl}&date=tomorrow`;
    const tomorrowRes = await fetch(tomorrowUrl);
    if (tomorrowRes.ok) {
      const tomorrowData = await tomorrowRes.json();
      if (tomorrowData && tomorrowData.sunset) {
        nextSunsetIso = tomorrowData.sunset;
      }
    }
  }

  return {
    location,
    sunrise: todayData.sunrise,
    sunset: todayData.sunset,
    nextSunset: nextSunsetIso,
    dayLength: todayData.day_length,
    tzid: todayData.tzid || "Ora locale"
  };
}

// Calcola la fase solare attuale e il testo del conto alla rovescia
function computeSolarStatus(item) {
  const now = Date.now();
  const sunriseMs = item.sunrise ? new Date(item.sunrise).getTime() : null;
  const todaySunsetMs = item.sunset ? new Date(item.sunset).getTime() : null;
  const nextSunsetMs = item.nextSunset ? new Date(item.nextSunset).getTime() : null;

  let badgeLabel = "Notte / Crepuscolo";
  let badgeClass = "phase-badge";
  let countdownLabel = "Prossimo tramonto tra";
  let countdownText = "Non disponibile";

  if (todaySunsetMs && Math.abs(now - todaySunsetMs) <= 15 * 60 * 1000) {
    badgeLabel = "Tramonto in corso";
    badgeClass = "phase-badge golden";
    countdownLabel = "Momento culminante";
    countdownText = "ORA IN DIRETTA";
  } else if (todaySunsetMs && now >= todaySunsetMs - 60 * 60 * 1000 && now < todaySunsetMs) {
    badgeLabel = "Golden Hour serale";
    badgeClass = "phase-badge golden";
    countdownLabel = "Tramonto locale tra";
    countdownText = formatDuration(todaySunsetMs - now);
  } else if (sunriseMs && todaySunsetMs && now > sunriseMs && now < todaySunsetMs) {
    badgeLabel = "Luce diurna";
    badgeClass = "phase-badge";
    countdownLabel = "Prossimo tramonto tra";
    countdownText = formatDuration(todaySunsetMs - now);
  } else if (nextSunsetMs) {
    badgeLabel = "Notte / Attesa alba";
    badgeClass = "phase-badge";
    countdownLabel = "Prossimo tramonto tra";
    countdownText = formatDuration(nextSunsetMs - now);
  }

  return { badgeLabel, badgeClass, countdownLabel, countdownText };
}

// Aggiorna tutti i contatori ogni secondo senza ricaricare la pagina
function updateCountdowns() {
  liveLocationsData.forEach((item, index) => {
    const status = computeSolarStatus(item);
    const badgeEl = document.getElementById(`phase-badge-${index}`);
    const labelEl = document.getElementById(`countdown-label-${index}`);
    const valueEl = document.getElementById(`countdown-value-${index}`);

    if (badgeEl) {
      badgeEl.textContent = status.badgeLabel;
      badgeEl.className = status.badgeClass;
    }
    if (labelEl) {
      labelEl.textContent = status.countdownLabel;
    }
    if (valueEl) {
      valueEl.textContent = status.countdownText;
    }
  });
}

// Genera le card della griglia Live Radar
function renderLiveCards(items) {
  const stateContainer = document.getElementById("live-state");
  const liveGrid = document.getElementById("live-grid");

  stateContainer.hidden = true;
  liveGrid.hidden = false;

  liveGrid.innerHTML = items
    .map((item, index) => {
      const status = computeSolarStatus(item);

      return `
        <article class="live-card">
          <div class="live-card-top">
            <div>
              <h3>${escapeHtml(item.location.name)}</h3>
              <p class="photo-location">${escapeHtml(item.location.country)} · ${escapeHtml(item.tzid)}</p>
            </div>
            <span id="phase-badge-${index}" class="${status.badgeClass}">${escapeHtml(status.badgeLabel)}</span>
          </div>

          <div class="countdown-box">
            <span id="countdown-label-${index}" class="countdown-label">${escapeHtml(status.countdownLabel)}</span>
            <strong id="countdown-value-${index}" class="countdown-value">${escapeHtml(status.countdownText)}</strong>
          </div>

          <dl class="sun-metrics">
            <div>
              <dt>Alba locale</dt>
              <dd>${escapeHtml(formatLocalTimeFromIso(item.sunrise))}</dd>
            </div>
            <div>
              <dt>Tramonto locale</dt>
              <dd>${escapeHtml(formatLocalTimeFromIso(item.sunset))}</dd>
            </div>
            <div>
              <dt>Durata del giorno</dt>
              <dd>${escapeHtml(formatDayLength(item.dayLength))}</dd>
            </div>
            <div>
              <dt>Coordinate GPS</dt>
              <dd>${Number(item.location.latitude).toFixed(2)}°, ${Number(item.location.longitude).toFixed(2)}°</dd>
            </div>
          </dl>
        </article>
      `;
    })
    .join("");

  if (countdownTimer) {
    clearInterval(countdownTimer);
  }
  countdownTimer = setInterval(updateCountdowns, 1000);
}

// Flusso principale: legge i luoghi da Supabase e poi chiama l'API esterna
async function initLiveRadar() {
  showLiveState("loading", "Sincronizzazione delle coordinate da Supabase e calcolo degli orari solari...");

  try {
    if (!window.supabase || typeof APP_CONFIG === "undefined") {
      throw new Error("Configurazione dell'applicazione mancante.");
    }

    const supabaseClient = window.supabase.createClient(
      APP_CONFIG.supabaseUrl,
      APP_CONFIG.supabaseKey
    );

    const { data: locations, error } = await supabaseClient
      .from("locations")
      .select("id, name, country, latitude, longitude")
      .order("name", { ascending: true });

    if (error) {
      throw new Error("Impossibile leggere le località dal database Supabase.");
    }

    if (!locations || locations.length === 0) {
      showLiveState("empty", "Aggiungi almeno una località nella tabella locations di Supabase per attivare il radar.");
      return;
    }

    liveLocationsData = await Promise.all(
      locations.map((loc) => fetchSunDataForLocation(loc))
    );

    renderLiveCards(liveLocationsData);
  } catch (err) {
    console.error("Errore Radar Live:", err);
    showLiveState(
      "error",
      "Impossibile contattare il servizio esterno Sunrise-Sunset.org o recuperare le coordinate. Verifica la connessione o riprova più tardi."
    );
  }
}

document.addEventListener("DOMContentLoaded", initLiveRadar);