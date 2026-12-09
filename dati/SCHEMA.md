# Schema dei dati (`dati/SCHEMA.md`)

## 1. Sorgente dei dati e aggiornamento
- **Database utilizzato:** Supabase (PostgreSQL), interrogato dal browser tramite la libreria ufficiale `@supabase/supabase-js` (caricata da CDN).
- **Modalità di aggiornamento:** L'autore del sito aggiunge, modifica o elimina luoghi e fotografie direttamente dall'interfaccia web **Table Editor** di Supabase, senza dover modificare il codice HTML/JS né ripubblicare il sito.
- **Sicurezza (RLS):** La *Row Level Security* è attiva su entrambe le tabelle con una policy di sola lettura (`SELECT`) per il ruolo pubblico `anon`. Nessuna chiave segreta è presente nel codice.

## 2. Entità e campi

### Tabella `locations` (Luoghi di scatto)
Contiene i luoghi geografici in cui sono state scattate le fotografie. Le coordinate GPS (`latitude` e `longitude`) vengono utilizzate anche per interrogare l'API esterna Sunrise-Sunset.org.

| Campo | Tipo | Chiave / Vincolo | Esempio | Descrizione |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | **Primary Key (PK)** | `550e8400-e29b-41d4-a716-446655440000` | Identificativo univoco generato automaticamente |
| `name` | `text` | `NOT NULL` | `Parco del Valentino, Torino` | Nome specifico del luogo |
| `country` | `text` | `NOT NULL` | `Italia` | Nazione del luogo |
| `latitude` | `float8` | `NOT NULL` | `45.0545` | Latitudine in gradi decimali |
| `longitude` | `float8` | `NOT NULL` | `7.6869` | Longitudine in gradi decimali |
| `created_at` | `timestamptz` | `DEFAULT now()` | `2026-12-09T16:30:00Z` | Data e ora di creazione del record |

### Tabella `photos` (Fotografie personali)
Contiene i metadati e i riferimenti alle fotografie personali mostrate nella galleria.

| Campo | Tipo | Chiave / Vincolo | Esempio | Descrizione |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | **Primary Key (PK)** | `9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d` | Identificativo univoco dello scatto |
| `location_id` | `uuid` | **Foreign Key (FK)** $\rightarrow$ `locations.id` | `550e8400-e29b-41d4-a716-446655440000` | Collegamento al luogo di scatto |
| `title` | `text` | `NOT NULL` | `Riflessi dorati sul Po` | Titolo della fotografia |
| `category` | `text` | `NOT NULL` (`CHECK`) | `tramonto` | Categoria (`tramonto` oppure `mongolfiera`) |
| `image_url` | `text` | `NOT NULL` | `assets/img/tramonto-torino-01.jpg` | Percorso relativo del file immagine nel sito |
| `alt_text` | `text` | `NOT NULL` | `Tramonto arancione riflesso sul fiume Po a Torino` | Testo alternativo descrittivo per l'accessibilità |
| `shot_date` | `date` | `NOT NULL` | `2026-10-18` | Data dello scatto |
| `camera_settings` | `text` | `NULL` | `35mm · f/2.8 · 1/500s · ISO 200` | Parametri tecnici di scatto (opzionale) |

## 3. Relazioni e quantità
- **Relazione (1:N):** Un luogo (`locations`) può essere associato a molte fotografie (`photos`), mentre ogni fotografia appartiene a un solo luogo (`location_id`). In caso di eliminazione di un luogo, le foto collegate vengono rimosse a cascata (`ON DELETE CASCADE`).
- **Quantità prevista:** Da 3 a 6 luoghi e da 6 a 12 fotografie.

## 4. Visualizzazione nelle pagine del sito
- **`index.html` (Galleria):** Mostra l'elenco delle fotografie unite ai dati del rispettivo luogo (`locations.name` e `locations.country`), con filtri per categoria (`Tutti`, `Tramonti`, `Mongolfiere`).
- **`live.html` (Radar Tramonti Live):** Legge l'elenco dei luoghi dalla tabella `locations` e usa `latitude` e `longitude` per calcolare in tempo reale l'orario del tramonto tramite API esterna.

## 5. Diagramma Entità-Relazione (Mermaid)

```mermaid
erDiagram
    LOCATIONS ||--o{ PHOTOS : "ospita"
    LOCATIONS {
        uuid id PK
        text name
        text country
        float8 latitude
        float8 longitude
        timestamptz created_at
    }
    PHOTOS {
        uuid id PK
        uuid location_id FK
        text title
        text category
        text image_url
        text alt_text
        date shot_date
        text camera_settings
    }