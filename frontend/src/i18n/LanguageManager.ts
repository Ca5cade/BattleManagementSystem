/**
 * LanguageManager — BMS Bilingual (EN / FR) Localization Engine
 *
 * Holds all translatable strings, provides a setLang() method that:
 *  - Updates every [data-i18n] element in the DOM
 *  - Dispatches a 'bms:lang-change' CustomEvent for components to react
 *  - Persists the selection to localStorage
 */

export type Lang = 'en' | 'fr';

export interface I18nStrings {
    // Status bar
    networkStatus: string;
    zuluLabel: string;

    // Ops Console
    tacticalLayers: string;
    landmarks: string;
    nightVision: string;
    preciseGrid: string;
    losAnalysis: string;
    rulerTool: string;
    tacticalHeatmap: string;
    movementPlanner: string;
    buildings3d: string;
    sectorIntel: string;
    systemDiagnostics: string;
    routeIntel: string;
    distance: string;
    estTravelTime: string;
    waypoints: string;
    clearRoute: string;
    windSpeed: string;
    visibility: string;
    temperature: string;
    airPressure: string;
    sysLoad: string;
    netRtt: string;
    satsLock: string;
    packetLoss: string;
    battlespaceHum: string;
    enable: string;
    disable: string;

    // Agent Panel
    agentOnline: string;
    agentOffline: string;
    holdToSpeak: string;
    holdToTalk: string;
    recording: string;
    processing: string;
    analyzing: string;
    speaking: string;
    micBlocked: string;
    requestingMic: string;
    commandPlaceholder: string;
    reconnectingPlaceholder: string;
    switchTypingMode: string;
    switchVoiceMode: string;
    dropPhotoLabel: string;
    analyzeLocation: string;
    analyzingLocation: string;
    classificationResults: string;
    flyTo: string;

    // Landing page
    launchBtn: string;
    systemVersion: string;

    // Tools
    areaIntel: string;
    tacticalMarkers: string;
    lineOfSight: string;
    terrainAnalysis: string;
    tacticalWhiteboard: string;
    deployGeofence: string;
    spectreAI: string;
}

const EN: I18nStrings = {
    networkStatus: 'COMMAND BMS // OPS-RUNNING',
    zuluLabel: 'ZULU_TIME:',

    tacticalLayers: 'TACTICAL LAYERS',
    landmarks: 'LANDMARKS',
    nightVision: 'NIGHT VISION',
    preciseGrid: 'PRECISE GRID',
    losAnalysis: 'LOS ANALYSIS',
    rulerTool: 'RULER TOOL',
    tacticalHeatmap: 'TACTICAL HEATMAP',
    movementPlanner: 'MOVEMENT PLANNER',
    buildings3d: '3D BUILDINGS',
    sectorIntel: 'SECTOR_INTEL',
    systemDiagnostics: 'SYSTEM_DIAGNOSTICS',
    routeIntel: 'ROUTE INTEL',
    distance: 'DISTANCE',
    estTravelTime: 'EST. TRAVEL TIME',
    waypoints: 'WAYPOINTS',
    clearRoute: 'CLEAR ROUTE',
    windSpeed: 'WIND SPEED',
    visibility: 'VISIBILITY',
    temperature: 'TEMPERATURE',
    airPressure: 'AIR PRESSURE',
    sysLoad: 'SYS LOAD',
    netRtt: 'NET RTT',
    satsLock: 'SATS LOCK',
    packetLoss: 'PACKET LOSS',
    battlespaceHum: 'BATTLESPACE HUM',
    enable: 'ENABLE',
    disable: 'DISABLE',

    agentOnline: 'ONLINE',
    agentOffline: 'OFFLINE',
    holdToSpeak: "HOLD 'T' TO SPEAK",
    holdToTalk: 'HOLD TO TALK',
    recording: '🎙 RECORDING...',
    processing: 'PROCESSING...',
    analyzing: 'ANALYZING...',
    speaking: 'SPEAKING...',
    micBlocked: 'MIC BLOCKED — GRANT ACCESS',
    requestingMic: 'REQUESTING MIC...',
    commandPlaceholder: 'Command the battlespace...',
    reconnectingPlaceholder: 'RECONNECTING TO AGENT...',
    switchTypingMode: 'switch to typing mode',
    switchVoiceMode: 'switch to voice mode',
    dropPhotoLabel: 'DROP PHOTO TO GEOLOCATE',
    analyzeLocation: '📍 ANALYZE LOCATION',
    analyzingLocation: '📍 Analyzing location...',
    classificationResults: 'CLASSIFICATION RESULTS',
    flyTo: 'FLY TO →',

    launchBtn: 'INITIALIZE SYSTEM CONSOLE',
    systemVersion: 'BATTLESPACE MANAGEMENT SYSTEM',

    areaIntel: 'Area Intelligence (Drag)',
    tacticalMarkers: 'Tactical Markers',
    lineOfSight: 'Line of Sight',
    terrainAnalysis: 'Terrain Analysis',
    tacticalWhiteboard: 'Tactical Whiteboard',
    deployGeofence: 'Deploy Geo-Fence',
    spectreAI: 'SPECTRE AI Co-Pilot (Ctrl+K)',
};

const FR: I18nStrings = {
    networkStatus: 'COMMAND BMS // OPS-EN COURS',
    zuluLabel: 'HEURE_ZULU:',

    tacticalLayers: 'COUCHES TACTIQUES',
    landmarks: 'REPÈRES',
    nightVision: 'VISION NOCTURNE',
    preciseGrid: 'GRILLE PRÉCISE',
    losAnalysis: 'ANALYSE LOS',
    rulerTool: 'OUTIL RÈGLE',
    tacticalHeatmap: 'CARTE THERMIQUE',
    movementPlanner: 'PLANIF. MOUVEMENT',
    buildings3d: 'BÂTIMENTS 3D',
    sectorIntel: 'INTEL_SECTEUR',
    systemDiagnostics: 'DIAG_SYSTÈME',
    routeIntel: 'INTEL ITINÉRAIRE',
    distance: 'DISTANCE',
    estTravelTime: 'DURÉE ESTIMÉE',
    waypoints: 'POINTS DE PASSAGE',
    clearRoute: 'EFFACER ITINÉRAIRE',
    windSpeed: 'VENT',
    visibility: 'VISIBILITÉ',
    temperature: 'TEMPÉRATURE',
    airPressure: 'PRESSION',
    sysLoad: 'CHARGE SYS',
    netRtt: 'RTT RÉSEAU',
    satsLock: 'VERROUIL. SATS',
    packetLoss: 'PERTE PAQUETS',
    battlespaceHum: 'HUM. ESPACE BATAILLE',
    enable: 'ACTIVER',
    disable: 'DÉSACTIVER',

    agentOnline: 'EN LIGNE',
    agentOffline: 'HORS LIGNE',
    holdToSpeak: "MAINTENIR 'T' POUR PARLER",
    holdToTalk: 'MAINTENIR POUR PARLER',
    recording: '🎙 ENREGISTREMENT...',
    processing: 'TRAITEMENT...',
    analyzing: 'ANALYSE...',
    speaking: 'PAROLE...',
    micBlocked: 'MICRO BLOQUÉ — AUTORISER',
    requestingMic: 'ACCÈS MICRO...',
    commandPlaceholder: 'Commander le champ de bataille...',
    reconnectingPlaceholder: 'RECONNEXION À L\'AGENT...',
    switchTypingMode: 'passer en mode saisie',
    switchVoiceMode: 'passer en mode voix',
    dropPhotoLabel: 'DÉPOSER PHOTO POUR GÉOLOCALISER',
    analyzeLocation: '📍 ANALYSER POSITION',
    analyzingLocation: '📍 Analyse en cours...',
    classificationResults: 'RÉSULTATS DE CLASSIFICATION',
    flyTo: 'ALLER À →',

    launchBtn: 'INITIALISER LA CONSOLE SYSTÈME',
    systemVersion: 'SYSTÈME DE GESTION DU CHAMP DE BATAILLE',

    areaIntel: 'Rens. de zone (Glisser)',
    tacticalMarkers: 'Marqueurs tactiques',
    lineOfSight: 'Ligne de mire',
    terrainAnalysis: 'Analyse terrain',
    tacticalWhiteboard: 'Tableau blanc tactique',
    deployGeofence: 'Déployer géo-barrière',
    spectreAI: 'IA SPECTRE Co-Pilote (Ctrl+K)',
};

export const TRANSLATIONS: Record<Lang, I18nStrings> = { en: EN, fr: FR };

// STT language codes for speech recognition
export const STT_LANG: Record<Lang, string> = {
    en: 'en-GB',
    fr: 'fr-FR',
};

// Pocket TTS voice names (must match available voices)
export const TTS_VOICE: Record<Lang, string> = {
    en: 'marius',   // male English voice
    fr: 'marius',   // reuse same voice model; pocket-tts doesn't separate lang
};

class LanguageManagerClass {
    private _lang: Lang = 'en';

    get lang(): Lang { return this._lang; }
    get t(): I18nStrings { return TRANSLATIONS[this._lang]; }

    init() {
        const saved = localStorage.getItem('bms_lang') as Lang | null;
        if (saved && (saved === 'en' || saved === 'fr')) {
            this._lang = saved;
        }
        this._applyToDOM();
    }

    setLang(lang: Lang) {
        if (lang === this._lang) return;
        this._lang = lang;
        localStorage.setItem('bms_lang', lang);
        this._applyToDOM();
        window.dispatchEvent(new CustomEvent('bms:lang-change', { detail: { lang } }));
    }

    /** Update all elements carrying [data-i18n="key"] attributes */
    private _applyToDOM() {
        const strings = TRANSLATIONS[this._lang];
        document.querySelectorAll<HTMLElement>('[data-i18n]').forEach(el => {
            const key = el.dataset.i18n as keyof I18nStrings;
            if (key && strings[key] !== undefined) {
                el.textContent = strings[key];
            }
        });
        document.querySelectorAll<HTMLElement>('[data-i18n-placeholder]').forEach(el => {
            const key = (el as HTMLInputElement).dataset.i18nPlaceholder as keyof I18nStrings;
            if (key && strings[key] !== undefined) {
                (el as HTMLInputElement).placeholder = strings[key];
            }
        });
        document.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach(el => {
            const key = el.dataset.i18nTitle as keyof I18nStrings;
            if (key && strings[key] !== undefined) {
                el.title = strings[key];
            }
        });
    }
}

export const LangManager = new LanguageManagerClass();
