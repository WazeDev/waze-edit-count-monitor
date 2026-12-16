// ==UserScript==
// @name            Waze Edit Count Monitor
// @namespace       https://greasyfork.org/en/users/45389-mapomatic
// @version         2026.07.26.001
// @description     Displays your daily edit count in the WME toolbar.  Warns if you might be throttled. Extended with additional statistics including session time and map tracking.
// @author          MapOMatic, hiwi234
// @match           https://www.waze.com/editor*
// @match           https://www.waze.com/*/editor*
// @match           https://beta.waze.com/editor*
// @match           https://beta.waze.com/*/editor*
// @exclude         https://www.waze.com/user/editor*
// @exclude         https://www.waze.com/*/user/editor*
// @exclude         https://beta.waze.com/user/editor*
// @exclude         https://beta.waze.com/*/user/editor*
// @require         https://greasyfork.org/scripts/24851-wazewrap/code/WazeWrap.js
// @require         https://update.greasyfork.org/scripts/509664/WME%20Utils%20-%20Bootstrap.js
// @license         GNU GPLv3
// @contributionURL https://github.com/WazeDev/Thank-The-Authors
// @grant           GM_xmlhttpRequest
// @grant           GM_addStyle
// @connect         greasyfork.org
// @downloadURL https://update.greasyfork.org/scripts/40313/Waze%20Edit%20Count%20Monitor.user.js
// @updateURL https://update.greasyfork.org/scripts/40313/Waze%20Edit%20Count%20Monitor.meta.js
// ==/UserScript==

// import type { AsyncWmeSDK, UserProfile, Segment } from "wme-sdk-typings";

/* global bootstrap */
/* global $ */

(function editCountMonitor() {
    'use strict';

    const STORAGE_KEYS = {
        settings: 'wecm-time-tracking-settings',
        data: 'wecm-time-tracking-data'
    };
    const MAX_HISTORY_ENTRIES = 100;
    const KM_TO_MILES = 0.621371;
    const REALTIME_UPDATE_MS = 1000;
    const SAVE_FEEDBACK_MS = 2000;
    const WARNING_THRESHOLDS = {
        yellow: 5,
        red: 10
    };
    const TOOLBAR_ANCHOR_SELECTOR = '#toolbar > div > div.secondary-toolbar > div:nth-child(1)';

    interface TimeTrackingData {
        timestamp: number;
        duration: number;
        kilometers: number;
    }

    const EN_TRANSLATIONS = {
        tooltipHeader: 'Your daily edit count from your profile. Click to open your profile.',
        sessionInfo: 'Session Info',
        basicStats: 'Basic Statistics',
        averageValues: 'Average Values',
        mapEdits: 'Map Edits',
        closures: 'Closures',
        segmentsEdited: 'Segments edited',
        totalEdits: 'Total edits',
        maxDailyEdits: 'Max daily edits',
        currentStreak: 'Current streak',
        days: 'days',
        avgLast7Days: 'Avg last 7 days',
        avgLast30Days: 'Avg last 30 days',
        avgLast90Days: 'Avg last 90 days',
        segmentEdits: 'Segment edits',
        placeEdits: 'Place edits',
        houseNumberEdits: 'House number edits',
        totalMapEdits: 'Total map edits',
        ursClosed: 'URs closed',
        pursClosed: 'PURs closed',
        mpsClosed: 'MPs closed',
        totalClosures: 'Total closures',
        timeTracking: 'Time Tracking',
        saveCurrentTime: 'Save Current Time',
        timeSaved: 'Time saved successfully!',
        sessionHistory: 'Session History',
        date: 'Date',
        duration: 'Duration',
        clearHistory: 'Clear History',
        confirmClear: 'Are you sure you want to clear all session history?',
        confirmDeleteSession: 'Are you sure you want to delete this session?',
        pauseTimeTracking: 'Pause time',
        showTimeDisplay: 'Show time display',
        noDataAvailable: 'No data available',
        total: 'Total',
        sessions: 'Sessions',
        edited: 'edited',
        deleteSession: 'Delete session',
        day: 'day',
        daysPlural: 'days',
        hour: 'hour',
        hoursPlural: 'hours',
        and: 'and',
        realtimeTooltip: 'Current session time (updated every second)',
        pauseTooltip: 'Pause/Resume timer'
    };

    type TranslationTable = typeof EN_TRANSLATIONS;

    const TRANSLATIONS: Record<string, TranslationTable> = {
        en: EN_TRANSLATIONS,
        de: {
            tooltipHeader: 'Ihre tägliche Bearbeitungsanzahl aus Ihrem Profil. Klicken Sie, um Ihr Profil zu öffnen.',
            sessionInfo: 'Session-Info',
            basicStats: 'Grundstatistiken',
            averageValues: 'Durchschnittswerte',
            mapEdits: 'Karten-Edits',
            closures: 'Schließungen',
            segmentsEdited: 'Segmente bearbeitet',
            totalEdits: 'Total edits',
            maxDailyEdits: 'Max Tagesedits',
            currentStreak: 'Aktuelle Serie',
            days: 'Tage',
            avgLast7Days: 'Ø letzte 7 Tage',
            avgLast30Days: 'Ø letzte 30 Tage',
            avgLast90Days: 'Ø letzte 90 Tage',
            segmentEdits: 'Segment edits',
            placeEdits: 'Place edits',
            houseNumberEdits: 'Hausnummern Edits',
            totalMapEdits: 'Karten-Edits gesamt',
            ursClosed: 'URs closed',
            pursClosed: 'PURs closed',
            mpsClosed: 'MPs closed',
            totalClosures: 'Schließungen gesamt',
            timeTracking: 'Zeit-Tracking',
            saveCurrentTime: 'Aktuelle Zeit speichern',
            timeSaved: 'Zeit erfolgreich gespeichert!',
            sessionHistory: 'Session-Verlauf',
            date: 'Datum',
            duration: 'Dauer',
            clearHistory: 'Verlauf löschen',
            confirmClear: 'Sind Sie sicher, dass Sie den gesamten Session-Verlauf löschen möchten?',
            confirmDeleteSession: 'Sind Sie sicher, dass Sie diese Session löschen möchten?',
            pauseTimeTracking: 'Zeit pausieren',
            showTimeDisplay: 'Zeit anzeigen',
            noDataAvailable: 'Keine Daten verfügbar',
            total: 'Gesamt',
            sessions: 'Sessions',
            edited: 'bearbeitet',
            deleteSession: 'Session löschen',
            day: 'Tag',
            daysPlural: 'Tage',
            hour: 'Stunde',
            hoursPlural: 'Stunden',
            and: 'und',
            realtimeTooltip: 'Aktuelle Session-Zeit (wird jede Sekunde aktualisiert)',
            pauseTooltip: 'Timer pausieren/fortsetzen'
        },
        fr: {
            tooltipHeader: 'Votre nombre de modifications quotidiennes de votre profil. Cliquez pour ouvrir votre profil.',
            sessionInfo: 'Infos session',
            basicStats: 'Stat. de base',
            averageValues: 'Moyennes',
            mapEdits: 'Modif. carte',
            closures: 'Clôtures',
            segmentsEdited: 'Segments mod.',
            totalEdits: 'Total modifs',
            maxDailyEdits: 'Max quot.',
            currentStreak: 'Série actu.',
            days: 'j.',
            avgLast7Days: 'Moy. 7j',
            avgLast30Days: 'Moy. 30j',
            avgLast90Days: 'Moy. 90j',
            segmentEdits: 'Modif. seg.',
            placeEdits: 'Modif. lieux',
            houseNumberEdits: 'Modif. num. maison',
            totalMapEdits: 'Total mod. carte',
            ursClosed: 'URs clôtu.',
            pursClosed: 'PURs clôtu.',
            mpsClosed: 'MPs clôtu.',
            totalClosures: 'Total clôtu.',
            timeTracking: 'Suivi du temps',
            saveCurrentTime: 'Sauvegarder le temps actuel',
            timeSaved: 'Temps sauvegardé avec succès!',
            sessionHistory: 'Historique des sessions',
            date: 'Date',
            duration: 'Durée',
            clearHistory: "Effacer l'historique",
            confirmClear: "Êtes-vous sûr de vouloir effacer tout l'historique des sessions?",
            confirmDeleteSession: 'Êtes-vous sûr de vouloir supprimer cette session?',
            pauseTimeTracking: 'Pause temps',
            showTimeDisplay: 'Afficher le temps',
            noDataAvailable: 'Aucune donnée disponible',
            total: 'Total',
            sessions: 'Sessions',
            edited: 'modifié',
            deleteSession: 'Supprimer la session',
            day: 'jour',
            daysPlural: 'jours',
            hour: 'heure',
            hoursPlural: 'heures',
            and: 'et',
            realtimeTooltip: 'Temps de session actuel (mis à jour chaque seconde)',
            pauseTooltip: 'Mettre en pause/Reprendre le minuteur'
        },
        es: {
            tooltipHeader: 'Su recuento diario de ediciones de su perfil. Haga clic para abrir su perfil.',
            sessionInfo: 'Info sesión',
            basicStats: 'Estadísticas básicas',
            averageValues: 'Valores promedio',
            mapEdits: 'Ediciones mapa',
            closures: 'Cierres',
            segmentsEdited: 'Segmentos editados',
            totalEdits: 'Total ediciones',
            maxDailyEdits: 'Máx. diarias',
            currentStreak: 'Racha actual',
            days: 'días',
            avgLast7Days: 'Prom. 7 días',
            avgLast30Days: 'Prom. 30 días',
            avgLast90Days: 'Prom. 90 días',
            segmentEdits: 'Edic. segmentos',
            placeEdits: 'Edic. lugares',
            houseNumberEdits: 'Edic. núm. casa',
            totalMapEdits: 'Total edic. mapa',
            ursClosed: 'URs cerrados',
            pursClosed: 'PURs cerrados',
            mpsClosed: 'MPs cerrados',
            totalClosures: 'Total cierres',
            timeTracking: 'Seguimiento de tiempo',
            saveCurrentTime: 'Guardar tiempo actual',
            timeSaved: '¡Tiempo guardado exitosamente!',
            sessionHistory: 'Historial de sesiones',
            date: 'Fecha',
            duration: 'Duración',
            clearHistory: 'Borrar historial',
            confirmClear: '¿Está seguro de que desea borrar todo el historial de sesiones?',
            confirmDeleteSession: '¿Está seguro de que desea eliminar esta sesión?',
            pauseTimeTracking: 'Pausar tiempo',
            showTimeDisplay: 'Mostrar tiempo',
            noDataAvailable: 'No hay datos disponibles',
            total: 'Total',
            sessions: 'Sesiones',
            edited: 'editado',
            deleteSession: 'Eliminar sesión',
            day: 'día',
            daysPlural: 'días',
            hour: 'hora',
            hoursPlural: 'horas',
            and: 'y',
            realtimeTooltip: 'Tiempo de sesión actual (actualizado cada segundo)',
            pauseTooltip: 'Pausar/Reanudar temporizador'
        },
        it: {
            tooltipHeader: 'Il tuo conteggio giornaliero di modifiche dal tuo profilo. Clicca per aprire il tuo profilo.',
            sessionInfo: 'Info sessione',
            basicStats: 'Statistiche base',
            averageValues: 'Valori medi',
            mapEdits: 'Modifiche mappa',
            closures: 'Chiusure',
            segmentsEdited: 'Segmenti modificati',
            totalEdits: 'Totale modifiche',
            maxDailyEdits: 'Max giornaliere',
            currentStreak: 'Serie attuale',
            days: 'giorni',
            avgLast7Days: 'Media 7 giorni',
            avgLast30Days: 'Media 30 giorni',
            avgLast90Days: 'Media 90 giorni',
            segmentEdits: 'Modif. segmenti',
            placeEdits: 'Modif. luoghi',
            houseNumberEdits: 'Modif. num. civici',
            totalMapEdits: 'Totale modif. mappa',
            ursClosed: 'UR chiusi',
            pursClosed: 'PUR chiusi',
            mpsClosed: 'MP chiusi',
            totalClosures: 'Totale chiusure',
            timeTracking: 'Tracciamento tempo',
            saveCurrentTime: 'Salva tempo corrente',
            timeSaved: 'Tempo salvato con successo!',
            sessionHistory: 'Cronologia sessioni',
            date: 'Data',
            duration: 'Durata',
            clearHistory: 'Cancella cronologia',
            confirmClear: 'Sei sicuro di voler cancellare tutta la cronologia delle sessioni?',
            confirmDeleteSession: 'Sei sicuro di voler eliminare questa sessione?',
            pauseTimeTracking: 'Pausa tempo',
            showTimeDisplay: 'Mostra tempo',
            noDataAvailable: 'Nessun dato disponibile',
            total: 'Totale',
            sessions: 'Sessioni',
            edited: 'modificato',
            deleteSession: 'Elimina sessione',
            day: 'giorno',
            daysPlural: 'giorni',
            hour: 'ora',
            hoursPlural: 'ore',
            and: 'e',
            realtimeTooltip: 'Tempo di sessione attuale (aggiornato ogni secondo)',
            pauseTooltip: 'Pausa/Riprendi timer'
        },
        nl: {
            tooltipHeader: 'Uw dagelijkse bewerkingsaantal uit uw profiel. Klik om uw profiel te openen.',
            sessionInfo: 'Sessie-info',
            basicStats: 'Basisstatistieken',
            averageValues: 'Gemiddelde waarden',
            mapEdits: 'Kaart bewerkingen',
            closures: 'Sluitingen',
            segmentsEdited: 'Segmenten bewerkt',
            totalEdits: 'Totaal bewerkingen',
            maxDailyEdits: 'Max dagelijks',
            currentStreak: 'Huidige reeks',
            days: 'dagen',
            avgLast7Days: 'Gem. 7 dagen',
            avgLast30Days: 'Gem. 30 dagen',
            avgLast90Days: 'Gem. 90 dagen',
            segmentEdits: 'Segment bewerkingen',
            placeEdits: 'Plaats bewerkingen',
            houseNumberEdits: 'Huisnummer bewerkingen',
            totalMapEdits: 'Totaal kaart bewerkingen',
            ursClosed: 'URs gesloten',
            pursClosed: 'PURs gesloten',
            mpsClosed: 'MPs gesloten',
            totalClosures: 'Totaal sluitingen',
            timeTracking: 'Tijdregistratie',
            saveCurrentTime: 'Huidige tijd opslaan',
            timeSaved: 'Tijd succesvol opgeslagen!',
            sessionHistory: 'Sessiegeschiedenis',
            date: 'Datum',
            duration: 'Duur',
            clearHistory: 'Geschiedenis wissen',
            confirmClear: 'Weet u zeker dat u alle sessiegeschiedenis wilt wissen?',
            confirmDeleteSession: 'Weet u zeker dat u deze sessie wilt verwijderen?',
            pauseTimeTracking: 'Tijd pauzeren',
            showTimeDisplay: 'Tijd tonen',
            noDataAvailable: 'Geen gegevens beschikbaar',
            total: 'Totaal',
            sessions: 'Sessies',
            edited: 'bewerkt',
            deleteSession: 'Sessie verwijderen',
            day: 'dag',
            daysPlural: 'dagen',
            hour: 'uur',
            hoursPlural: 'uur',
            and: 'en',
            realtimeTooltip: 'Huidige sessie-tijd (bijgewerkt elke seconde)',
            pauseTooltip: 'Pauzeer/Hervat timer'
        },
        fi: {
            tooltipHeader: 'Päivittäinen muokkausmääräsi profiilistasi. Klikkaa avataksesi profiilisi.',
            sessionInfo: 'Istuntotiedot',
            basicStats: 'Perustilastot',
            averageValues: 'Keskiarvot',
            mapEdits: 'Karttamuokkaukset',
            closures: 'Sulkemiset',
            segmentsEdited: 'Segmenttejä muokattu',
            totalEdits: 'Muokkauksia yhteensä',
            maxDailyEdits: 'Maks. päivittäin',
            currentStreak: 'Nykyinen putki',
            days: 'päivää',
            avgLast7Days: 'Ka. 7 päivää',
            avgLast30Days: 'Ka. 30 päivää',
            avgLast90Days: 'Ka. 90 päivää',
            segmentEdits: 'Segmenttimuokkaukset',
            placeEdits: 'Paikkamuokkaukset',
            houseNumberEdits: 'Osoitenumeromuokkaukset',
            totalMapEdits: 'Karttamuokkauksia yhteensä',
            ursClosed: 'URit suljettu',
            pursClosed: 'PURit suljettu',
            mpsClosed: 'MPt suljettu',
            totalClosures: 'Sulkemisia yhteensä',
            timeTracking: 'Ajanseuranta',
            saveCurrentTime: 'Tallenna nykyinen aika',
            timeSaved: 'Aika tallennettu onnistuneesti!',
            sessionHistory: 'Istuntohistoria',
            date: 'Päivämäärä',
            duration: 'Kesto',
            clearHistory: 'Tyhjennä historia',
            confirmClear: 'Haluatko varmasti tyhjentää koko istuntohistorian?',
            confirmDeleteSession: 'Haluatko varmasti poistaa tämän istunnon?',
            pauseTimeTracking: 'Keskeytä aika',
            showTimeDisplay: 'Näytä aika',
            noDataAvailable: 'Ei tietoja saatavilla',
            total: 'Yhteensä',
            sessions: 'Istunnot',
            edited: 'muokattu',
            deleteSession: 'Poista istunto',
            day: 'päivä',
            daysPlural: 'päivää',
            hour: 'tunti',
            hoursPlural: 'tuntia',
            and: 'ja',
            realtimeTooltip: 'Nykyinen istunto-aika (päivitetään joka sekunti)',
            pauseTooltip: 'Keskeytä/Jatka ajastinta'
        }
    };

    const STYLES = `
        :root {
            --wecm-accent: #2196F3;
            --wecm-distance: #FF9800;
            --wecm-surface: #f5f5f5;
            --wecm-border: #ddd;
        }

        /* Tooltip */
        .wecm-tooltip {
            max-width: 400px;
        }
        .wecm-tooltip strong {
            color: var(--wecm-accent);
            display: block;
            margin: 8px 0 4px;
        }
        .wecm-tooltip ul {
            margin: 5px 0;
            padding-inline-start: 20px;
        }
        .wecm-tooltip li {
            text-align: start;
            margin: 2px 0;
        }
        .wecm-tooltip .wecm-warning {
            border-radius: 8px;
            padding: 3px;
            margin: 8px 0 5px;
        }
        .wecm-tooltip .wecm-warning.yellow {
            color: black;
        }

        /* Toolbar */
        .toolbar-button.wecm-count-container,
        .toolbar-button.wecm-realtime-container {
            font-weight: bold;
            border-radius: 10px;
            margin-inline-start: 4px;
        }
        .toolbar-button.wecm-count-container {
            font-size: 16px;
            background-color: white;
        }
        .toolbar-button.wecm-count-container.wecm-warning-yellow,
        .wecm-tooltip .wecm-warning.yellow {
            background-color: yellow;
        }
        .toolbar-button.wecm-count-container.wecm-warning-red,
        .wecm-tooltip .wecm-warning.red {
            background-color: red;
            color: white;
        }
        .toolbar-button.wecm-realtime-container {
            font-size: 14px;
            background-color: rgba(33, 150, 243, 0.1);
            border: 1px solid rgba(33, 150, 243, 0.3);
        }
        .wecm-count-container .item-container {
            cursor: default;
            padding-inline: 10px;
        }
        .wecm-realtime-container .item-container {
            cursor: default;
            padding-inline: 8px;
        }
        #wecm-count {
            text-decoration: none;
            color: #354148;
        }
        .wecm-count-container.wecm-warning-red #wecm-count {
            color: white;
        }
        #wecm-realtime-counter {
            display: inline-block;
            color: var(--wecm-accent);
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            font-weight: 600;
            text-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
            transition: all 0.3s ease;
        }
        #wecm-realtime-counter:hover {
            color: #1976D2;
            transform: scale(1.05);
        }
        #wecm-pause-button {
            background: none;
            border: none;
            cursor: pointer;
            font-size: 16px;
            padding: 0 4px;
            margin-inline-start: 4px;
            opacity: 0.7;
            transition: opacity 0.2s;
        }
        #wecm-pause-button:hover,
        #wecm-pause-button.wecm-paused {
            opacity: 1;
        }

        /* Sidebar tab */
        #wecm-time-tracking-tab {
            padding: 15px;
        }
        .wecm-section-block {
            margin-bottom: 20px;
        }
        .wecm-checkbox-label {
            display: flex;
            align-items: center;
            font-weight: bold;
            margin-bottom: 10px;
        }
        .wecm-checkbox-label input {
            margin-inline-end: 8px;
        }
        #wecm-save-time-btn,
        .wecm-delete-session-btn,
        #wecm-clear-history-btn {
            color: white;
            border: none;
            border-radius: 3px;
            cursor: pointer;
            font-size: 12px;
            font-weight: bold;
        }
        #wecm-save-time-btn {
            background: var(--wecm-accent);
            padding: 6px 12px;
            transition: background 0.3s ease;
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 28px;
        }
        #wecm-save-time-btn:hover {
            background: #1976D2;
        }
        #wecm-save-time-btn.wecm-saved {
            background: #4CAF50;
        }
        .wecm-delete-session-btn,
        #wecm-clear-history-btn {
            background: #f44336;
        }
        .wecm-delete-session-btn:hover,
        #wecm-clear-history-btn:hover {
            background: #d32f2f;
        }
        .wecm-delete-session-btn {
            padding: 4px 8px;
        }
        #wecm-clear-history-btn {
            padding: 8px 16px;
        }
        .wecm-clear-container {
            text-align: center;
            margin-top: 20px;
        }
        .wecm-history-heading {
            margin: 0 0 15px;
            color: var(--wecm-accent);
        }
        #wecm-time-history-table {
            max-height: 300px;
            overflow-y: auto;
            border: 1px solid var(--wecm-border);
            border-radius: 5px;
            margin-bottom: 15px;
        }
        #wecm-time-history-table table {
            width: 100%;
            border-collapse: collapse;
        }
        #wecm-time-history-table thead {
            background: var(--wecm-surface);
            position: sticky;
            top: 0;
        }
        #wecm-time-history-table th,
        #wecm-time-history-table td {
            padding: 8px;
        }
        #wecm-time-history-table th {
            border-bottom: 1px solid var(--wecm-border);
            text-align: start;
        }
        #wecm-time-history-table th:last-child {
            width: 40px;
        }
        #wecm-time-history-table th:last-child,
        #wecm-time-history-table td:last-child {
            text-align: center;
        }
        #wecm-time-history-table tbody tr {
            border-bottom: 1px solid #eee;
        }
        #wecm-time-history-table tbody tr:nth-child(odd) {
            background: #fafafa;
        }
        .wecm-history-date {
            font-size: 12px;
        }
        .wecm-history-duration {
            font-weight: bold;
            color: var(--wecm-accent);
        }
        .wecm-history-distance {
            font-weight: bold;
        }
        .wecm-history-distance,
        .wecm-total-distance {
            color: var(--wecm-distance);
        }
        #wecm-time-history-table .wecm-history-empty {
            padding: 20px;
            text-align: center;
            color: #666;
            font-style: italic;
        }
        .wecm-total-summary {
            margin-top: 15px;
            padding: 12px;
            background: var(--wecm-surface);
            color: #333;
            border: 1px solid var(--wecm-border);
            border-radius: 8px;
            text-align: center;
            font-weight: bold;
            font-size: 14px;
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
        }

        /* Fallback floating panel */
        .wecm-fallback-button,
        #wecm-time-tracking-panel {
            position: fixed;
            inset-inline-end: 20px;
        }
        .wecm-fallback-button {
            top: 100px;
            z-index: 10000;
            background: var(--wecm-accent);
            color: white;
            padding: 10px 15px;
            border-radius: 5px;
            cursor: pointer;
            font-weight: bold;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.3);
        }
        #wecm-time-tracking-panel {
            top: 150px;
            width: 400px;
            background: white;
            border: 2px solid var(--wecm-accent);
            border-radius: 8px;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
            z-index: 10001;
            display: none;
        }
    `;

    let sdk: AsyncWmeSDK;
    let $outputElem: JQuery<HTMLElement> | null = null;
    let $outputElemContainer: JQuery<HTMLElement> | null = null;
    let $realtimeCounterElem: JQuery<HTMLElement> | null = null;
    let $realtimeContainer: JQuery<HTMLElement> | null = null;

    let userName = '';
    let userProfileLink = '';
    let savesWithoutIncrease = 0;
    let lastProfile: UserProfile | null = null;
    let isImperial = false;
    let currentLanguage = 'en';

    // Sequence tokens for discarding stale responses
    let profileFetchSeq = 0;
    let settingsFetchSeq = 0;
    let selectionSeq = 0;
    let saveGeneration = 0;

    // Session time & distance tracking (distances stored in km, displayed per WME unit setting)
    let sessionStartTime = Date.now();
    let sessionKilometers = 0;
    let timeTrackingPaused = false;
    let timeTrackingVisible = true;
    let timeTrackingData: TimeTrackingData[] = [];
    let pausedTime = 0;
    let pauseStartTime = 0;
    const segmentLengthCache = new Map<number, number>();

    const log = (...args: unknown[]): void => console.log('Edit Count Monitor:', ...args);
    const warn = (...args: unknown[]): void => console.warn('Edit Count Monitor:', ...args);
    const logError = (...args: unknown[]): void => console.error('Edit Count Monitor:', ...args);

    function getLocalizedText(): TranslationTable {
        return TRANSLATIONS[currentLanguage] || TRANSLATIONS.en;
    }

    function readStorageJson(key: string): unknown {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : null;
        } catch (error) {
            logError(`Failed to read localStorage key "${key}".`, error);
            return null;
        }
    }

    function writeStorageJson(key: string, value: unknown): void {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (error) {
            logError(`Failed to save localStorage key "${key}".`, error);
        }
    }

    async function refreshUnitSystem(): Promise<boolean> {
        const seq = ++settingsFetchSeq;
        try {
            const userSettings = await sdk.Settings.getUserSettings();
            if (seq !== settingsFetchSeq) {
                return false;
            }
            const nextImperial = Boolean(userSettings?.isImperial);
            const changed = nextImperial !== isImperial;
            isImperial = nextImperial;
            return changed;
        } catch (error) {
            warn('Could not determine unit system.', error);
            return false;
        }
    }

    async function refreshLocale(): Promise<void> {
        let localeCode = navigator.language || 'en';
        try {
            const locale = await sdk.Settings.getLocale();
            if (locale?.localeCode) {
                localeCode = locale.localeCode;
            }
        } catch (error) {
            warn('Could not determine WME locale.', error);
        }
        currentLanguage = localeCode.toLowerCase().split('-')[0] || 'en';
    }

    function getDistanceHeader(): string {
        return isImperial ? 'Miles' : 'Kilometer';
    }

    async function onUserSettingsChanged(): Promise<void> {
        const changed = await refreshUnitSystem();
        if (!changed) {
            return;
        }
        $('#wecm-distance-header').text(getDistanceHeader());
        updateTimeHistoryTable();
        if (lastProfile && sessionKilometers > 0) {
            renderTooltip(lastProfile);
        }
    }

    function formatDistance(km: number, decimals = 2): string {
        if (isImperial) {
            return `${(km * KM_TO_MILES).toFixed(decimals)} mi`;
        }
        return `${km.toFixed(decimals)} km`;
    }

    function getCurrentSessionDurationMs(): number {
        const end = timeTrackingPaused && pauseStartTime > 0 ? pauseStartTime : Date.now();
        return Math.max(0, end - sessionStartTime - pausedTime);
    }

    function syncPauseButton(): void {
        $('#wecm-pause-button')
            .text(timeTrackingPaused ? '▶️' : '⏸️')
            .toggleClass('wecm-paused', timeTrackingPaused);
    }

    function setTimeTrackingPaused(nextPaused: boolean): void {
        if (nextPaused === timeTrackingPaused) {
            return;
        }
        timeTrackingPaused = nextPaused;

        if (timeTrackingPaused) {
            pauseStartTime = Date.now();
        } else {
            if (pauseStartTime > 0) {
                pausedTime += Date.now() - pauseStartTime;
            }
            pauseStartTime = 0;
        }

        $('#wecm-pause-tracking-checkbox').prop('checked', timeTrackingPaused);
        syncPauseButton();
        updateRealtimeCounter();
        saveTimeTrackingSettings();
        log(`Time tracking ${timeTrackingPaused ? 'paused' : 'resumed'}.`);
    }

    function syncRealtimeVisibility(): void {
        $realtimeContainer?.toggle(timeTrackingVisible);
    }

    function updateRealtimeCounter(): void {
        if (!$realtimeCounterElem || !timeTrackingVisible) {
            return;
        }
        const formatted = formatSessionTime(getCurrentSessionDurationMs());
        if ($realtimeCounterElem.text() !== formatted) {
            $realtimeCounterElem.text(formatted);
        }
    }

    function loadTimeTrackingSettings(): void {
        const settings = readStorageJson(STORAGE_KEYS.settings);
        if (!settings || typeof settings !== 'object') {
            return;
        }
        const record = settings as Record<string, unknown>;
        timeTrackingPaused = record.paused === true;
        timeTrackingVisible = record.visible !== false;
        if (timeTrackingPaused) {
            pauseStartTime = sessionStartTime;
        }
    }

    function saveTimeTrackingSettings(): void {
        writeStorageJson(STORAGE_KEYS.settings, {
            paused: timeTrackingPaused,
            visible: timeTrackingVisible
        });
    }

    function loadTimeTrackingData(): void {
        const parsed = readStorageJson(STORAGE_KEYS.data);
        if (!Array.isArray(parsed)) {
            timeTrackingData = [];
            return;
        }

        const loaded: TimeTrackingData[] = [];
        for (const entry of parsed) {
            if (!entry || typeof entry !== 'object') {
                continue;
            }
            const { timestamp, duration, kilometers } = entry as Partial<TimeTrackingData>;
            if (typeof timestamp !== 'number' || typeof duration !== 'number') {
                continue;
            }
            loaded.push({
                timestamp,
                duration: Math.max(0, Math.floor(duration)),
                kilometers: typeof kilometers === 'number' && kilometers >= 0 ? kilometers : 0
            });
        }
        loaded.sort((a, b) => b.timestamp - a.timestamp);
        timeTrackingData = loaded.slice(0, MAX_HISTORY_ENTRIES);
    }

    function saveTimeTrackingData(): void {
        writeStorageJson(STORAGE_KEYS.data, timeTrackingData);
    }

    function saveCurrentSessionTime(): void {
        const currentSessionTime = getCurrentSessionDurationMs();
        const nowMs = Date.now();
        const timestamp = Math.max(nowMs, (timeTrackingData[0]?.timestamp ?? 0) + 1);
        const sessionEntry: TimeTrackingData = {
            timestamp,
            duration: Math.floor(currentSessionTime / 1000),
            kilometers: sessionKilometers
        };

        timeTrackingData.unshift(sessionEntry);
        if (timeTrackingData.length > MAX_HISTORY_ENTRIES) {
            timeTrackingData = timeTrackingData.slice(0, MAX_HISTORY_ENTRIES);
        }

        saveTimeTrackingData();

        // Reset session counters for the next session
        sessionStartTime = nowMs;
        sessionKilometers = 0;
        pausedTime = 0;
        pauseStartTime = timeTrackingPaused ? sessionStartTime : 0;

        $realtimeCounterElem?.text(formatSessionTime(0));
        updateTimeHistoryTable();
        if (lastProfile) {
            renderTooltip(lastProfile);
        }
    }

    function getLastNDaysAverage(dailyEditCount: number[], days: number): number {
        const slice = dailyEditCount.slice(-days);
        if (slice.length === 0) {
            return 0;
        }
        const sum = slice.reduce((a, b) => a + b, 0);
        return Math.round(sum / slice.length);
    }

    function getMaxDailyEdits(dailyEditCount: number[]): number {
        return Math.max(0, ...dailyEditCount);
    }

    function getCurrentStreak(dailyEditCount: number[]): number {
        let streak = 0;
        for (let i = dailyEditCount.length - 1; i >= 0; i--) {
            if (!(dailyEditCount[i] > 0)) {
                break;
            }
            streak += 1;
        }
        return streak;
    }

    function formatSessionTime(milliseconds: number): string {
        const totalSeconds = Math.floor(milliseconds / 1000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;

        if (hours > 0) {
            return `${hours}h ${minutes}m`;
        }
        if (minutes > 0) {
            return `${minutes}m ${seconds}s`;
        }
        return `${seconds}s`;
    }

    function formatDuration(seconds: number): string {
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;

        if (hours > 0) {
            return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
        }
        return `${minutes}:${secs.toString().padStart(2, '0')}`;
    }

    function formatDurationDetailed(seconds: number): string {
        const texts = getLocalizedText();
        const days = Math.floor(seconds / 86400);
        const hours = Math.floor((seconds % 86400) / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;

        const parts = [`${days} ${days === 1 ? texts.day : texts.daysPlural}`];
        if (hours > 0) {
            parts.push(`${hours} ${hours === 1 ? texts.hour : texts.hoursPlural}`);
        }
        if (minutes > 0) {
            parts.push(`${minutes} min`);
        }
        if (secs > 0 || (hours === 0 && minutes === 0)) {
            parts.push(`${secs} sec`);
        }

        const last = parts.pop();
        return `${parts.join(', ')} ${texts.and} ${last}`;
    }

    // Cache lengths of selected segments until the next save
    async function handleSelectionChange(): Promise<void> {
        const seq = ++selectionSeq;
        const saveGen = saveGeneration;
        try {
            const selection = await sdk.Editing.getSelection();
            if (seq !== selectionSeq || saveGen !== saveGeneration) {
                return;
            }
            if (selection?.objectType !== 'segment' || selection.ids.length === 0) {
                return;
            }

            const uncachedIds = [...new Set<number>(selection.ids)].filter(id => !segmentLengthCache.has(id));
            if (uncachedIds.length === 0) {
                return;
            }

            const results = await Promise.all(
                uncachedIds.map(async segmentId => ({
                    segmentId,
                    lengthKm: await calculateSegmentLength(segmentId)
                }))
            );

            if (saveGen !== saveGeneration) {
                return;
            }

            for (const { segmentId, lengthKm } of results) {
                if (lengthKm > 0) {
                    segmentLengthCache.set(segmentId, lengthKm);
                }
            }
        } catch (error) {
            logError('Error in selection-changed handler.', error);
        }
    }

    function flushSegmentLengthCache(): void {
        saveGeneration += 1;
        if (segmentLengthCache.size === 0) {
            return;
        }
        for (const length of segmentLengthCache.values()) {
            sessionKilometers += length;
        }
        segmentLengthCache.clear();
    }

    // Segment.length is returned in meters; convert to kilometers
    async function calculateSegmentLength(segmentId: number): Promise<number> {
        try {
            const segment: Segment | null = await sdk.DataModel.Segments.getById({ segmentId });
            const length = segment?.length ?? 0;
            return length > 0 ? length / 1000 : 0;
        } catch (error) {
            warn(`Could not calculate segment length for ${segmentId}.`, error);
            return 0;
        }
    }

    function getWarningLevel(): '' | 'yellow' | 'red' {
        if (savesWithoutIncrease < WARNING_THRESHOLDS.yellow) {
            return '';
        }
        if (savesWithoutIncrease < WARNING_THRESHOLDS.red) {
            return 'yellow';
        }
        return 'red';
    }

    function renderTooltipSection(icon: string, title: string, items: Array<[string, string]>): string {
        const listItems = items.map(([label, value]) => `<li>${label}:&nbsp;${value}</li>`).join('');
        return `<strong>${icon} ${title}:</strong><ul>${listItems}</ul>`;
    }

    function ensureToolbarElements(): void {
        if ($('#wecm-count').length > 0) {
            return;
        }

        const $anchor = $(TOOLBAR_ANCHOR_SELECTOR);
        if ($anchor.length === 0) {
            warn('WME toolbar container not found; skipping toolbar mount.');
            return;
        }

        const texts = getLocalizedText();
        $outputElemContainer = $('<div>', { class: 'toolbar-button wecm-count-container' });
        const $innerDiv = $('<div>', { class: 'item-container' });
        $outputElem = $('<a>', {
            id: 'wecm-count',
            href: userProfileLink,
            target: '_blank',
            rel: 'noopener noreferrer',
            'data-original-title': texts.tooltipHeader
        });
        $innerDiv.append($outputElem);
        $outputElemContainer.append($innerDiv);
        $anchor.after($outputElemContainer);

        $outputElem.tooltip({
            placement: 'auto top',
            delay: { show: 100, hide: 100 },
            html: true,
            template: '<div class="tooltip wecm-tooltip" role="tooltip"><div class="tooltip-arrow"></div>'
                + '<div class="wecm-tooltip-header"><b></b></div>'
                + '<div class="wecm-tooltip-body tooltip-inner"></div></div>'
        });

        // Add real-time session timer next to the edit count
        $realtimeContainer = $('<div>', { class: 'toolbar-button wecm-realtime-container' });
        const $realtimeInnerDiv = $('<div>', { class: 'item-container' });

        $realtimeCounterElem = $('<span>', {
            id: 'wecm-realtime-counter',
            title: texts.realtimeTooltip,
            text: formatSessionTime(getCurrentSessionDurationMs())
        });

        const $pauseButton = $('<button>', {
            id: 'wecm-pause-button',
            type: 'button',
            title: texts.pauseTooltip
        });

        $pauseButton.on('click', () => {
            setTimeTrackingPaused(!timeTrackingPaused);
        });

        $realtimeInnerDiv.append($realtimeCounterElem, $pauseButton);
        $realtimeContainer.append($realtimeInnerDiv);
        $outputElemContainer.after($realtimeContainer);

        syncPauseButton();
        syncRealtimeVisibility();
    }

    function renderTooltip(profile: UserProfile): void {
        const texts = getLocalizedText();
        const dailyEditCount = profile.dailyEditCount ?? [];
        const {
            segments = 0,
            venues = 0,
            segmentHouseNumbers: houseNumbers = 0,
            updateRequests = 0,
            placeUpdateRequests = 0,
            mapProblems = 0
        } = profile.editCountByType ?? {};

        const sections = [
            renderTooltipSection('📊', texts.basicStats, [
                [texts.totalEdits, (profile.totalEditCount || 0).toLocaleString()],
                [texts.maxDailyEdits, getMaxDailyEdits(dailyEditCount).toLocaleString()],
                [texts.currentStreak, `${getCurrentStreak(dailyEditCount)}&nbsp;${texts.days}`]
            ]),
            renderTooltipSection('📈', texts.averageValues, [
                [texts.avgLast7Days, getLastNDaysAverage(dailyEditCount, 7).toLocaleString()],
                [texts.avgLast30Days, getLastNDaysAverage(dailyEditCount, 30).toLocaleString()],
                [texts.avgLast90Days, getLastNDaysAverage(dailyEditCount, 90).toLocaleString()]
            ]),
            renderTooltipSection('🗺️', texts.mapEdits, [
                [texts.segmentEdits, segments.toLocaleString()],
                [texts.placeEdits, venues.toLocaleString()],
                [texts.houseNumberEdits, houseNumbers.toLocaleString()],
                [texts.totalMapEdits, (segments + venues).toLocaleString()]
            ]),
            renderTooltipSection('🔧', texts.closures, [
                [texts.ursClosed, updateRequests.toLocaleString()],
                [texts.pursClosed, placeUpdateRequests.toLocaleString()],
                [texts.mpsClosed, mapProblems.toLocaleString()],
                [texts.totalClosures, (updateRequests + placeUpdateRequests + mapProblems).toLocaleString()]
            ])
        ];

        if (sessionKilometers > 0) {
            sections.push(renderTooltipSection('📏', texts.sessionInfo, [
                [texts.segmentsEdited, formatDistance(sessionKilometers, 1)]
            ]));
        }

        let warningText = '';
        if (savesWithoutIncrease) {
            const warningLevel = getWarningLevel();
            const warningClass = warningLevel ? ` ${warningLevel}` : '';
            const savesLabel = savesWithoutIncrease > 1 ? 'consecutive saves' : 'save';
            const throttledHint = warningLevel ? ' (Are you throttled?)' : '';
            warningText = `<div class="wecm-warning${warningClass}">${savesWithoutIncrease} ${savesLabel} without an increase.${throttledHint}</div>`;
        }

        $outputElem?.attr('data-original-title', `${texts.tooltipHeader}<br><br>${sections.join('')}${warningText}`);
    }

    function hasProfileChanged(prev: UserProfile, next: UserProfile): boolean {
        const prevToday = prev.dailyEditCount?.at(-1) ?? 0;
        const nextToday = next.dailyEditCount?.at(-1) ?? 0;
        const prevTypes = prev.editCountByType;
        const nextTypes = next.editCountByType;
        return prevToday !== nextToday
            || prevTypes?.updateRequests !== nextTypes?.updateRequests
            || prevTypes?.mapProblems !== nextTypes?.mapProblems
            || prevTypes?.placeUpdateRequests !== nextTypes?.placeUpdateRequests
            || prevTypes?.segmentHouseNumbers !== nextTypes?.segmentHouseNumbers
            || prev.totalEditCount !== next.totalEditCount;
    }

    async function updateEditCount(): Promise<void> {
        const seq = ++profileFetchSeq;
        try {
            const profile = await sdk.DataModel.Users.getUserProfile({ userName });
            if (seq !== profileFetchSeq || !profile) {
                return;
            }

            ensureToolbarElements();

            const todayEdits = profile.dailyEditCount?.at(-1) ?? 0;
            if (lastProfile) {
                savesWithoutIncrease = hasProfileChanged(lastProfile, profile) ? 0 : savesWithoutIncrease + 1;
            }

            const warningLevel = getWarningLevel();
            $outputElemContainer
                ?.toggleClass('wecm-warning-yellow', warningLevel === 'yellow')
                .toggleClass('wecm-warning-red', warningLevel === 'red');
            $outputElem?.text(todayEdits.toLocaleString());

            renderTooltip(profile);
            lastProfile = profile;
        } catch (error) {
            logError('Failed to fetch user profile.', error);
        }
    }

    // Fallback floating panel if sidebar tab registration fails
    function createFallbackTimeTrackingPanel(timeTrackingTab: JQuery<HTMLElement>): void {
        const texts = getLocalizedText();
        const $timeTrackingButton = $(`<div class="wecm-fallback-button">📊 ${texts.timeTracking}</div>`);
        const $timeTrackingPanel = $('<div id="wecm-time-tracking-panel"></div>');
        $timeTrackingPanel.append(timeTrackingTab);

        $timeTrackingButton.on('click', () => {
            $timeTrackingPanel.toggle();
        });

        $('body').append($timeTrackingButton, $timeTrackingPanel);
    }

    function createTimeTrackingTab(): JQuery<HTMLElement> {
        const texts = getLocalizedText();
        let saveFeedbackTimer: number | null = null;

        const tabContent = $(`
            <div id="wecm-time-tracking-tab">
                <div class="wecm-section-block">
                    <label class="wecm-checkbox-label">
                        <input type="checkbox" id="wecm-pause-tracking-checkbox" ${timeTrackingPaused ? 'checked' : ''}>
                        ${texts.pauseTimeTracking}
                    </label>
                    <label class="wecm-checkbox-label">
                        <input type="checkbox" id="wecm-show-time-checkbox" ${timeTrackingVisible ? 'checked' : ''}>
                        ${texts.showTimeDisplay}
                    </label>
                </div>

                <div class="wecm-section-block">
                    <button type="button" id="wecm-save-time-btn">${texts.saveCurrentTime}</button>
                </div>

                <h3 class="wecm-history-heading">${texts.sessionHistory}</h3>

                <div id="wecm-time-history-table">
                    <table>
                        <thead>
                            <tr>
                                <th>${texts.date}</th>
                                <th>${texts.duration}</th>
                                <th id="wecm-distance-header">${getDistanceHeader()}</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody id="wecm-time-history-body"></tbody>
                    </table>
                </div>

                <div class="wecm-clear-container">
                    <button type="button" id="wecm-clear-history-btn">${texts.clearHistory}</button>
                </div>
            </div>
        `);

        tabContent.find('#wecm-pause-tracking-checkbox').on('change', function () {
            setTimeTrackingPaused($(this).is(':checked'));
        });

        tabContent.find('#wecm-show-time-checkbox').on('change', function () {
            timeTrackingVisible = $(this).is(':checked');
            saveTimeTrackingSettings();
            syncRealtimeVisibility();
            updateRealtimeCounter();
            log(`Time display ${timeTrackingVisible ? 'shown' : 'hidden'}.`);
        });

        tabContent.find('#wecm-save-time-btn').on('click', function () {
            saveCurrentSessionTime();

            const $button = $(this);
            $button.text(texts.timeSaved).addClass('wecm-saved');
            if (saveFeedbackTimer !== null) {
                window.clearTimeout(saveFeedbackTimer);
            }
            saveFeedbackTimer = window.setTimeout(() => {
                $button.text(texts.saveCurrentTime).removeClass('wecm-saved');
                saveFeedbackTimer = null;
            }, SAVE_FEEDBACK_MS);
        });

        tabContent.find('#wecm-clear-history-btn').on('click', () => {
            if (!confirm(texts.confirmClear)) {
                return;
            }
            timeTrackingData = [];
            saveTimeTrackingData();
            updateTimeHistoryTable();
            log('Session history cleared.');
        });

        tabContent.on('click', '.wecm-delete-session-btn', function () {
            if (!confirm(texts.confirmDeleteSession)) {
                return;
            }
            const timestamp = Number($(this).attr('data-timestamp'));
            timeTrackingData = timeTrackingData.filter(entry => entry.timestamp !== timestamp);
            saveTimeTrackingData();
            updateTimeHistoryTable();
            log('Session deleted.');
        });

        return tabContent;
    }

    function updateTimeHistoryTable(): void {
        const texts = getLocalizedText();
        const $tableContainer = $('#wecm-time-history-table');
        const $tbody = $('#wecm-time-history-body');
        $tableContainer.next('.wecm-total-summary').remove();

        if (timeTrackingData.length === 0) {
            $tbody.html(`<tr><td colspan="4" class="wecm-history-empty">${texts.noDataAvailable}</td></tr>`);
            return;
        }

        let totalDuration = 0;
        let totalKilometers = 0;

        const rowsHtml = timeTrackingData.map(entry => {
            totalDuration += entry.duration;
            totalKilometers += entry.kilometers;

            const date = new Date(entry.timestamp);
            const dateStr = `${date.toLocaleDateString()} ${date.toLocaleTimeString()}`;
            return `
                <tr>
                    <td class="wecm-history-date">${dateStr}</td>
                    <td class="wecm-history-duration">${formatDuration(entry.duration)}</td>
                    <td class="wecm-history-distance">${formatDistance(entry.kilometers)}</td>
                    <td>
                        <button type="button" class="wecm-delete-session-btn" data-timestamp="${entry.timestamp}" title="${texts.deleteSession}">×</button>
                    </td>
                </tr>
            `;
        }).join('');

        $tbody.html(rowsHtml);

        const summaryHtml = `
            <div class="wecm-total-summary">
                ${texts.total}: ${timeTrackingData.length} ${texts.sessions}<br>
                ${formatDurationDetailed(totalDuration)}<br>
                <span class="wecm-total-distance">${formatDistance(totalKilometers)} ${texts.edited}</span>
            </div>
        `;
        $tableContainer.after(summaryHtml);
    }

    function onSaveFinished(result: { success: boolean }): void {
        if (!result?.success) {
            return;
        }

        flushSegmentLengthCache();
        void updateEditCount();

        if (!timeTrackingPaused) {
            saveCurrentSessionTime();
            return;
        }
        if (lastProfile) {
            renderTooltip(lastProfile);
        }
    }

    async function init(): Promise<void> {
        const userInfo = await sdk.State.getUserInfo();
        if (!userInfo?.userName) {
            log('User is not logged in; skipping initialization.');
            return;
        }
        userName = userInfo.userName;

        const [profileLink] = await Promise.all([
            sdk.DataModel.Users.getUserProfileLink({ userName }),
            refreshUnitSystem(),
            refreshLocale()
        ]);
        userProfileLink = profileLink;

        GM_addStyle(STYLES);

        // Start session timer after bootstrap completes
        sessionStartTime = Date.now();
        loadTimeTrackingSettings();
        loadTimeTrackingData();

        const texts = getLocalizedText();
        const timeTrackingTab = createTimeTrackingTab();

        try {
            const { tabLabel, tabPane } = await sdk.Sidebar.registerScriptTab();
            tabLabel.textContent = '📊';
            tabLabel.title = texts.timeTracking;
            $(tabPane).append(timeTrackingTab);
            log('Time-tracking sidebar tab registered.');
        } catch (error) {
            warn('Failed to register time-tracking sidebar tab; falling back to floating panel.', error);
            createFallbackTimeTrackingPanel(timeTrackingTab);
        }
        updateTimeHistoryTable();

        sdk.Events.on({
            eventName: 'wme-selection-changed',
            eventHandler: () => {
                void handleSelectionChange();
            }
        });
        sdk.Events.on({
            eventName: 'wme-user-settings-changed',
            eventHandler: () => {
                void onUserSettingsChanged();
            }
        });
        sdk.Events.on({
            eventName: 'wme-save-finished',
            eventHandler: onSaveFinished
        });
        void handleSelectionChange();

        window.setInterval(() => {
            if (!timeTrackingPaused) {
                updateRealtimeCounter();
            }
        }, REALTIME_UPDATE_MS);

        await updateEditCount();
        log('Initialized with extended statistics, session tracking, real-time counter, and time-tracking tab.');
    }

    async function start(): Promise<void> {
        try {
            sdk = await bootstrap({
                scriptId: 'WazeEditCountMonitor',
                mode: 'async',
                scriptUpdateMonitor: {
                    downloadUrl: GM_info.script.downloadURL,
                    metaUrl: GM_info.script.updateURL
                }
            });
            await init();
        } catch (error) {
            logError('Initialization failed.', error);
        }
    }

    void start();
})();
