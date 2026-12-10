// ==========================================================================
// ORIZZONTI SOSPESI - Radar Tramonti Live (Supabase + Sunrise-Sunset API)
// ==========================================================================

let solarEntries = [];
let countdownInterval = null;

function escapeHtml(text) {
  if (!text) return "";
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function formatClockTime(dateObj) {
  return new Intl.DateTimeFormat("it-IT", {
    hour: "2-digit",
    minute: "2-digit"
  }).format(dateObj);
}

function formatDayLength(seconds) {
  const totalMinutes = Math.round(Number(seconds) / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
}

function splitDuration(ms) {
  const safeMs = Math.max(0, ms);
  const totalSeconds = Math.floor(safeMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    hours: String(hours).padStart(2, "0"),
    minutes: String(minutes).padStart(2, "0"),
    seconds: String(seconds).padStart(2, "0")
  };
}

function showLiveState(type, message) {
  const stateEl = document.getElementById("live-state");
  const gridEl = document.getElementById("live-grid");
  const spotlightEl = document.getElementById("live-spotlight");

  if (spotlightEl) spotlightEl.hidden = true;
  if (gridEl) gridEl.hidden = true;
  if (!stateEl) return;

  stateEl.hidden = false;

  if (type === "loading") {
    stateEl.innerHTML = `
      <div class="state-message">
        <div class="spinner" aria-hidden="true"></div>
        <p>${escapeHtml(message)}</p>
      </div>
    `;
  } else if (type === "empty") {
    stateEl.innerHTML = `
      <div class="state-message">
        <p><strong>Nessuna località registrata</strong></p>
        <p>${escapeHtml(message)}</p>
      </div>
    `;
  } else {
    stateEl.innerHTML = `
      <div class="state-message state-error" role="alert">
        <p><strong>Impossibile caricare i dati solari</strong></p>
        <p>${escapeHtml(message)}</p>
      </div>
    `;
  }
}

async function fetchSolarData(lat, lng, dateParam = "today") {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const url = `https://api.sunrise-sunset.org/json?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}&date=${dateParam}&formatted=0`;
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error("Risposta API non valida");
    }
    const payload = await response.json();
    if (payload.status !== "OK" || !payload.results) {
      throw new Error("Dati solari non disponibili");
    }
    return payload.results;
  } finally {
    clearTimeout(timer);
  }
}

function computeSolarStatus(entry, nowMs) {
  const sunriseMs = entry.sunriseToday.getTime();
  const sunsetMs = entry.sunsetToday.getTime();
  const nextSunsetMs = entry.nextSunset.getTime();
  const goldenHourStartMs = sunsetMs - 45 * 60 * 1000;

  let statusLabel = "Luce del giorno";
  let statusClass = "status-day";
  let phaseClass = "phase-day";
  let lightNote = "Luce piena e nitida, ideale per i contrasti architettonici.";
  let progress = 0;
  let countdownLabel = "Prossimo tramonto tra";

  if (nowMs < sunriseMs) {
    statusLabel = "Prima dell'alba";
    statusClass = "status-night";
    phaseClass = "phase-night";
    lightNote = "Cielo ancora notturno in attesa delle prime sfumature dell'alba.";
    progress = 0;
  } else if (nowMs >= goldenHourStartMs && nowMs < sunsetMs) {
    statusLabel = "Golden Hour in corso";
    statusClass = "status-golden";
    phaseClass = "phase-golden";
    lightNote = "Luce dorata e radente: il momento migliore per fotografare.";
    progress = ((nowMs - sunriseMs) / (sunsetMs - sunriseMs)) * 100;
    countdownLabel = "Tramonto imminente tra";
  } else if (nowMs >= sunriseMs && nowMs < sunsetMs) {
    statusLabel = "Luce del giorno";
    statusClass = "status-day";
    phaseClass = "phase-day";
    lightNote = "Sole alto sull'orizzonte; la golden hour inizierà 45 minuti prima del tramonto.";
    progress = ((nowMs - sunriseMs) / (sunsetMs - sunriseMs)) * 100;
  } else {
    statusLabel = "Dopo il tramonto";
    statusClass = "status-after";
    phaseClass = "phase-twilight";
    lightNote = "Il sole è già tramontato; conto alla rovescia verso il tramonto di domani.";
    progress = 100;
    countdownLabel = "Tramonto di domani tra";
  }

  const remaining = splitDuration(nextSunsetMs - nowMs);
  const clampedProgress = Math.max(0, Math.min(100, progress));

  return {
    statusLabel,
    statusClass,
    phaseClass,
    lightNote,
    progress: clampedProgress,
    countdownLabel,
    remaining
  };
}

function renderSpotlight(entry, nowMs) {
  const spotlightEl = document.getElementById("live-spotlight");
  if (!spotlightEl || !entry) return;

  const state = computeSolarStatus(entry, nowMs);
  const goldenStart = new Date(entry.sunsetToday.getTime() - 45 * 60 * 1000);

  spotlightEl.hidden = false;
  spotlightEl.innerHTML = `
    <div class="spotlight-card ${state.phaseClass}" data-spotlight-index="0">
      <div class="spotlight-info">
        <span class="eyebrow">Prossimo tramonto più vicino</span>
        <h2>${escapeHtml(entry.location.name)} · <span>${escapeHtml(entry.location.country)}</span></h2>
        <p class="spotlight-note" data-role="sp-note">${escapeHtml(state.lightNote)}</p>
        <div class="spotlight-times">
          <span>Alba <strong>${formatClockTime(entry.sunriseToday)}</strong></span>
          <span>Golden Hour <strong>${formatClockTime(goldenStart)}</strong></span>
          <span>Tramonto <strong>${formatClockTime(entry.sunsetToday)}</strong></span>
        </div>
      </div>

      <div class="spotlight-timer">
        <span class="countdown-caption" data-role="sp-label">${state.countdownLabel}</span>
        <div class="countdown-digits spotlight-digits">
          <div class="time-unit">
            <span class="time-value" data-role="sp-hours">${state.remaining.hours}</span>
            <span class="time-label">Ore</span>
          </div>
          <span class="time-sep" aria-hidden="true">:</span>
          <div class="time-unit">
            <span class="time-value" data-role="sp-minutes">${state.remaining.minutes}</span>
            <span class="time-label">Minuti</span>
          </div>
          <span class="time-sep" aria-hidden="true">:</span>
          <div class="time-unit">
            <span class="time-value" data-role="sp-seconds">${state.remaining.seconds}</span>
            <span class="time-label">Secondi</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderLiveCards() {
  const stateEl = document.getElementById("live-state");
  const gridEl = document.getElementById("live-grid");
  const nowMs = Date.now();

  stateEl.hidden = true;
  gridEl.hidden = false;

  if (solarEntries.length > 0) {
    renderSpotlight(solarEntries[0], nowMs);
  }

  gridEl.innerHTML = solarEntries
    .map((entry, idx) => {
      const state = computeSolarStatus(entry, nowMs);
      const goldenStart = new Date(entry.sunsetToday.getTime() - 45 * 60 * 1000);
      const coords = `${Number(entry.location.latitude).toFixed(2)}°, ${Number(entry.location.longitude).toFixed(2)}°`;

      return `
        <article class="live-card ${state.phaseClass}" data-entry-index="${idx}">
          <div class="live-card-top">
            <div class="live-location">
              <h3>${escapeHtml(entry.location.name)}</h3>
              <span class="live-country">${escapeHtml(entry.location.country)}</span>
            </div>
            <span class="solar-status-pill ${state.statusClass}" data-role="status-pill">
              <span class="status-dot" aria-hidden="true"></span>
              <span data-role="status-text">${state.statusLabel}</span>
            </span>
          </div>

          <p class="live-phase-note" data-role="phase-note">${escapeHtml(state.lightNote)}</p>

          <div class="countdown-box">
            <span class="countdown-caption" data-role="countdown-label">${state.countdownLabel}</span>
            <div class="countdown-digits" aria-label="Conto alla rovescia">
              <div class="time-unit">
                <span class="time-value" data-role="hours">${state.remaining.hours}</span>
                <span class="time-label">Ore</span>
              </div>
              <span class="time-sep" aria-hidden="true">:</span>
              <div class="time-unit">
                <span class="time-value" data-role="minutes">${state.remaining.minutes}</span>
                <span class="time-label">Min</span>
              </div>
              <span class="time-sep" aria-hidden="true">:</span>
              <div class="time-unit">
                <span class="time-value" data-role="seconds">${state.remaining.seconds}</span>
                <span class="time-label">Sec</span>
              </div>
            </div>
          </div>

          <div class="solar-progress-wrap">
            <div class="solar-progress-labels">
              <span>Alba · ${formatClockTime(entry.sunriseToday)}</span>
              <span>Tramonto · ${formatClockTime(entry.sunsetToday)}</span>
            </div>
            <div class="solar-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(state.progress)}" data-role="progress-track">
              <div class="solar-fill" style="width: ${state.progress.toFixed(1)}%" data-role="progress-fill"></div>
              <span class="solar-orb" style="left: ${state.progress.toFixed(1)}%" data-role="progress-orb"></span>
            </div>
          </div>

          <div class="solar-metrics">
            <div class="solar-metric">
              <span class="metric-label">Golden Hour</span>
              <span class="metric-value">${formatClockTime(goldenStart)}</span>
            </div>
            <div class="solar-metric">
              <span class="metric-label">Durata luce</span>
              <span class="metric-value">${formatDayLength(entry.dayLength)}</span>
            </div>
            <div class="solar-metric">
              <span class="metric-label">Coordinate</span>
              <span class="metric-value">${coords}</span>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function updateCountdowns() {
  const nowMs = Date.now();

  if (solarEntries[0]) {
    const spState = computeSolarStatus(solarEntries[0], nowMs);
    const spHours = document.querySelector('[data-role="sp-hours"]');
    const spMinutes = document.querySelector('[data-role="sp-minutes"]');
    const spSeconds = document.querySelector('[data-role="sp-seconds"]');
    const spLabel = document.querySelector('[data-role="sp-label"]');
    const spNote = document.querySelector('[data-role="sp-note"]');

    if (spHours) spHours.textContent = spState.remaining.hours;
    if (spMinutes) spMinutes.textContent = spState.remaining.minutes;
    if (spSeconds) spSeconds.textContent = spState.remaining.seconds;
    if (spLabel) spLabel.textContent = spState.countdownLabel;
    if (spNote) spNote.textContent = spState.lightNote;
  }

  const cards = document.querySelectorAll(".live-card[data-entry-index]");
  cards.forEach((card) => {
    const idx = Number(card.dataset.entryIndex);
    const entry = solarEntries[idx];
    if (!entry) return;

    const state = computeSolarStatus(entry, nowMs);

    const hoursEl = card.querySelector('[data-role="hours"]');
    const minutesEl = card.querySelector('[data-role="minutes"]');
    const secondsEl = card.querySelector('[data-role="seconds"]');
    const labelEl = card.querySelector('[data-role="countdown-label"]');
    const noteEl = card.querySelector('[data-role="phase-note"]');
    const statusTextEl = card.querySelector('[data-role="status-text"]');
    const statusPillEl = card.querySelector('[data-role="status-pill"]');
    const fillEl = card.querySelector('[data-role="progress-fill"]');
    const orbEl = card.querySelector('[data-role="progress-orb"]');
    const trackEl = card.querySelector('[data-role="progress-track"]');

    card.className = `live-card ${state.phaseClass}`;
    if (hoursEl) hoursEl.textContent = state.remaining.hours;
    if (minutesEl) minutesEl.textContent = state.remaining.minutes;
    if (secondsEl) secondsEl.textContent = state.remaining.seconds;
    if (labelEl) labelEl.textContent = state.countdownLabel;
    if (noteEl) noteEl.textContent = state.lightNote;
    if (statusTextEl) statusTextEl.textContent = state.statusLabel;
    if (statusPillEl) statusPillEl.className = `solar-status-pill ${state.statusClass}`;
    if (fillEl) fillEl.style.width = `${state.progress.toFixed(1)}%`;
    if (orbEl) orbEl.style.left = `${state.progress.toFixed(1)}%`;
    if (trackEl) trackEl.setAttribute("aria-valuenow", String(Math.round(state.progress)));
  });
}

async function loadLiveRadar() {
  showLiveState("loading", "Connessione a Supabase e calcolo degli orari solari...");

  try {
    if (!window.supabase || typeof APP_CONFIG === "undefined") {
      throw new Error("Configurazione Supabase non disponibile.");
    }

    const supabaseClient = window.supabase.createClient(
      APP_CONFIG.supabaseUrl,
      APP_CONFIG.supabaseKey
    );

    const { data: locations, error } = await supabaseClient
      .from("locations")
      .select("id, name, country, latitude, longitude")
      .order("name", { ascending: true });

    if (error) throw error;

    if (!locations || locations.length === 0) {
      showLiveState("empty", "Aggiungi almeno una città nella tabella locations di Supabase.");
      return;
    }

    const nowMs = Date.now();

    const settled = await Promise.allSettled(
      locations.map(async (loc) => {
        const todayData = await fetchSolarData(loc.latitude, loc.longitude, "today");
        const sunriseToday = new Date(todayData.sunrise);
        const sunsetToday = new Date(todayData.sunset);
        let nextSunset = sunsetToday;

        if (nowMs >= sunsetToday.getTime()) {
          try {
            const tomorrowData = await fetchSolarData(loc.latitude, loc.longitude, "tomorrow");
            nextSunset = new Date(tomorrowData.sunset);
          } catch {
            nextSunset = new Date(sunsetToday.getTime() + 24 * 60 * 60 * 1000);
          }
        }

        return {
          location: loc,
          sunriseToday,
          sunsetToday,
          nextSunset,
          dayLength: todayData.day_length
        };
      })
    );

    const validResults = settled
      .filter((item) => item.status === "fulfilled")
      .map((item) => item.value);

    if (validResults.length === 0) {
      throw new Error("Nessuna risposta valida dall'API solare.");
    }

    solarEntries = validResults.sort(
      (a, b) => a.nextSunset.getTime() - b.nextSunset.getTime()
    );

    renderLiveCards();

    if (countdownInterval) clearInterval(countdownInterval);
    countdownInterval = setInterval(updateCountdowns, 1000);
  } catch (err) {
    console.error("Errore Radar Tramonti Live:", err);
    showLiveState(
      "error",
      "Impossibile recuperare gli orari solari in questo momento. Riprova tra qualche istante."
    );
  }
}

document.addEventListener("DOMContentLoaded", loadLiveRadar);