/**
 * AgentPanel — Glassmorphic Tactical AI Chat Interface
 * 
 * Slide-out panel for interacting with the SPECTRE agentic co-pilot.
 * Handles WebSocket communication, message rendering, tool execution
 * indicators, and keyboard shortcuts.
 */
import { AgentBridge, ToolCall, ToolResult } from './AgentBridge';
import { LangManager } from '../i18n/LanguageManager';

interface ChatMessage {
    role: 'user' | 'agent' | 'system' | 'tool' | 'photo' | 'photo_result';
    content: string;
    timestamp: string;
    toolCalls?: ToolCall[];
    toolResults?: ToolResult[];
    imageData?: string;  // base64 image for photo messages
    photoResult?: PhotoResult;  // parsed photo analysis result
}

interface PhotoResult {
    city: string;
    confidence: number;
    lat: number;
    lng: number;
    description: string;
    top3: Array<{ city: string; confidence: number; lat: number; lng: number }>;
}

export class AgentPanel {
    private container: HTMLElement;
    private messagesContainer: HTMLElement;
    private input: HTMLInputElement;
    private ws: WebSocket | null = null;
    private bridge: AgentBridge;
    private isOpen: boolean = false;
    private isConnected: boolean = false;
    private isThinking: boolean = false;
    private messages: ChatMessage[] = [];
    private pushLog: (msg: string) => void;
    private reconnectTimer: number | null = null;
    private stateUpdateInterval: number | null = null;
    private pendingImage: string | null = null;  // base64 of staged image
    private currentAudio: HTMLAudioElement | null = null;
    
    // Voice Mode State
    private mode: 'voice' | 'typing' = 'voice';
    private recognition: any = null;            // kept as null — not used in PTT mode
    private mediaRecorder: MediaRecorder | null = null;
    private recordedChunks: Blob[] = [];
    private audioContext: AudioContext | null = null;
    private analyser: AnalyserNode | null = null;
    private mediaStream: MediaStream | null = null;
    private animationFrameId: number | null = null;
    private isPTTPressed: boolean = false;
    private BACKEND_URL = 'http://localhost:8000';  // Update if backend is on different host

    constructor(bridge: AgentBridge, pushLog: (msg: string) => void) {
        this.bridge = bridge;
        this.pushLog = pushLog;
        this.container = document.getElementById('agent-panel') as HTMLElement;
        this.messagesContainer = document.getElementById('agent-messages') as HTMLElement;
        this.input = document.getElementById('agent-input') as HTMLInputElement;

        this.setupEventListeners();
        this.connect();
        this.setupVoiceMode();
        this.updateModeUI();
        this.setupLangSwitch();
    }

    private setupLangSwitch() {
        const btn = document.getElementById('lang-toggle-btn');
        const flagEl = document.getElementById('lang-flag');

        const updateBtn = () => {
            const lang = LangManager.lang;
            if (flagEl && flagEl instanceof HTMLImageElement) {
                flagEl.src = lang === 'en' ? 'https://flagcdn.com/gb.svg' : 'https://flagcdn.com/fr.svg';
                flagEl.alt = lang === 'en' ? 'EN' : 'FR';
            }
        };
        updateBtn();

        btn?.addEventListener('click', () => {
            btn.classList.add('lang-switching');
            const next = LangManager.lang === 'en' ? 'fr' : 'en';
            LangManager.setLang(next);
            updateBtn();
            setTimeout(() => btn.classList.remove('lang-switching'), 300);
        });

        window.addEventListener('bms:lang-change', () => {
            this.onLangChange();
        });
    }

    private onLangChange() {
        const t = LangManager.t;
        // Update live status text in voice mode
        const statusText = document.getElementById('voice-status-text');
        if (statusText && !this.isPTTPressed && !this.isThinking) {
            statusText.textContent = t.holdToSpeak;
        }
        // Update input placeholder
        if (this.input) {
            this.input.placeholder = this.isConnected ? t.commandPlaceholder : t.reconnectingPlaceholder;
        }
        // Update connection label
        const label = document.getElementById('agent-status-label');
        if (label) label.textContent = this.isConnected ? t.agentOnline : t.agentOffline;
    }

    private updateModeUI() {
        const voiceContainer = document.getElementById('voice-mode-container');
        const typingContainer = document.getElementById('typing-mode-container');
        if (this.mode === 'voice') {
            voiceContainer!.style.display = 'flex';
            typingContainer!.style.display = 'none';
            this.startVisualizer();
            const statusText = document.getElementById('voice-status-text');
            if (statusText) statusText.textContent = LangManager.t.holdToSpeak;
        } else {
            voiceContainer!.style.display = 'none';
            typingContainer!.style.display = 'flex';
            this.stopVisualizer();
            if (this.recognition) {
                this.recognition.stop();
            }
            if (this.currentAudio) {
                this.currentAudio.pause();
                this.currentAudio = null;
            }
            if ('speechSynthesis' in window) {
                window.speechSynthesis.cancel();
            }
        }
    }

    private setupVoiceMode() {
        // Detect backend URL from current page location
        // Works whether accessed as localhost or via LAN IP
        this.BACKEND_URL = `${window.location.protocol}//${window.location.hostname}:8000`;
        console.log('[PTT] Backend URL:', this.BACKEND_URL);

        // MediaRecorder + backend transcription approach:
        // Works on Opera GX, Chrome, Firefox, Edge, over HTTP or HTTPS, on any IP
        // Pre-request mic permission immediately so there's no delay on first PTT press
        navigator.mediaDevices.getUserMedia({ audio: true })
            .then(stream => {
                // Reuse the stream for both the visualizer and recording
                this.mediaStream = stream;
                this.setupAudioVisualizer();
                console.log('[PTT] Microphone access granted.');
            })
            .catch(err => {
                console.warn('[PTT] Microphone access denied:', err);
                const statusText = document.getElementById('voice-status-text');
                if (statusText) statusText.textContent = 'MIC BLOCKED — GRANT ACCESS';
            });
    }

    private async setupAudioVisualizer() {
        if (this.audioContext) return;
        try {
            // Reuse existing stream if available (from setupVoiceMode)
            if (!this.mediaStream) {
                this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
            }
            this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 256;
            const source = this.audioContext.createMediaStreamSource(this.mediaStream);
            source.connect(this.analyser);
            this.updateAudioVisualizer();
        } catch (err) {
            console.error('Failed to access microphone for visualizer', err);
        }
    }

    private updateAudioVisualizer() {
        if (!this.analyser || this.mode !== 'voice' || !this.isOpen) return;
        
        const dataArray = new Uint8Array(this.analyser.frequencyBinCount);
        this.analyser.getByteFrequencyData(dataArray);
        
        const waveContainer = document.getElementById('voice-wave');
        if (waveContainer) {
            // Initialize bars if missing
            if (waveContainer.childElementCount === 0) {
                for (let i = 0; i < 60; i++) {
                    const bar = document.createElement('div');
                    bar.classList.add('bar');
                    waveContainer.appendChild(bar);
                }
            }

            const bars = waveContainer.querySelectorAll('.bar');
            const numBars = bars.length; 
            const center = numBars / 2;
            
            bars.forEach((bar, i) => {
                if (!this.isPTTPressed) {
                    (bar as HTMLElement).style.transform = `scaleY(1)`; // Reset
                    bar.classList.remove('active');
                    return;
                }

                // Calculate distance from the center (0 to numBars/2)
                const distanceToCenter = Math.abs(i - center + 0.5); // +0.5 to balance the center
                
                // Bell curve weight to taper the edges
                const normalizedDistance = distanceToCenter / center;
                const bellWeight = Math.cos(normalizedDistance * (Math.PI / 2)); 
                
                // Map the distance to a frequency bin (mirroring from the center out)
                // Use the lower frequency bins (where voice energy resides)
                const maxBinUsed = 45; 
                const binIndex = Math.floor(Math.pow(normalizedDistance, 0.8) * maxBinUsed); 
                
                const value = dataArray[Math.min(binIndex, dataArray.length - 1)];
                
                const percent = Math.pow(value / 255, 1.4) * bellWeight; 
                
                // Use scaleY to expand symmetrically from the center
                const scaleY = 1 + (percent * 70); 
                
                (bar as HTMLElement).style.transform = `scaleY(${scaleY})`;
                if (percent > 0.03) {
                    bar.classList.add('active');
                } else {
                    bar.classList.remove('active');
                }
            });
        }

        // 2. Global Volume & Container Vibration
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
        }
        const average = sum / dataArray.length;
        const volume = Math.min(1, average / 128);
        
        const ballContainer = this.container.querySelector('.spectre-ball-container');
        if (ballContainer && !this.isPTTPressed) {
            ballContainer.classList.remove('vibrating');
        }

        const micContainer = document.getElementById('mic-container');
        if (micContainer) {
            micContainer.style.setProperty('--mic-volume', volume.toString());
        }
        
        this.animationFrameId = requestAnimationFrame(() => this.updateAudioVisualizer());
    }

    private startVisualizer() {
        this.setupAudioVisualizer().then(() => {
            if (this.animationFrameId === null) {
                this.updateAudioVisualizer();
            }
        });
    }

    private stopVisualizer() {
        if (this.animationFrameId !== null) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
    }

    private startPTT() {
        if (this.isPTTPressed) return;
        if (!this.mediaStream) {
            // Mic not yet granted — request it
            const statusText = document.getElementById('voice-status-text');
            if (statusText) statusText.textContent = LangManager.t.requestingMic;
            navigator.mediaDevices.getUserMedia({ audio: true })
                .then(stream => {
                    this.mediaStream = stream;
                    this.setupAudioVisualizer();
                    this.startPTT();
                })
                .catch(() => {
                    if (statusText) statusText.textContent = LangManager.t.micBlocked;
                });
            return;
        }

        this.isPTTPressed = true;
        this.recordedChunks = [];

        const pttSection = document.getElementById('mic-container');
        if (pttSection) pttSection.classList.add('ptt-active');
        const hint = pttSection?.querySelector('.ptt-hint') as HTMLElement;
        if (hint) hint.textContent = LangManager.t.holdToTalk;

        const statusText = document.getElementById('voice-status-text');
        if (statusText) statusText.textContent = LangManager.t.recording;

        // Pick the best supported format
        const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
            ? 'audio/webm;codecs=opus'
            : MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')
                ? 'audio/ogg;codecs=opus'
                : 'audio/webm';

        try {
            this.mediaRecorder = new MediaRecorder(this.mediaStream, { mimeType });
            this.mediaRecorder.ondataavailable = (e) => {
                if (e.data && e.data.size > 0) {
                    this.recordedChunks.push(e.data);
                }
            };
            this.mediaRecorder.onstop = () => {
                this.transcribeRecording(mimeType);
            };
            this.mediaRecorder.start(100);  // collect chunks every 100ms
            console.log('[PTT] Recording started with', mimeType);
        } catch (err) {
            console.error('[PTT] MediaRecorder failed:', err);
            if (statusText) statusText.textContent = 'RECORDING ERROR';
            this.isPTTPressed = false;
        }
    }

    private stopPTT() {
        if (!this.isPTTPressed) return;
        this.isPTTPressed = false;

        const pttSection = document.getElementById('mic-container');
        if (pttSection) pttSection.classList.remove('ptt-active');
        const hint = pttSection?.querySelector('.ptt-hint') as HTMLElement;
        if (hint) hint.textContent = 'HOLD TO TALK';

        const statusText = document.getElementById('voice-status-text');
        if (statusText) statusText.textContent = LangManager.t.processing;

        if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
            this.mediaRecorder.stop();   // triggers onstop → transcribeRecording
        } else if (statusText) {
            statusText.textContent = LangManager.t.holdToSpeak;
        }
    }

    private async transcribeRecording(mimeType: string) {
        const statusText = document.getElementById('voice-status-text');
        if (this.recordedChunks.length === 0) {
            if (statusText) statusText.textContent = LangManager.t.holdToSpeak;
            return;
        }

        const ext = mimeType.includes('ogg') ? 'ogg' : 'webm';
        const blob = new Blob(this.recordedChunks, { type: mimeType });
        this.recordedChunks = [];

        console.log('[PTT] Sending audio to backend for transcription, size:', blob.size, 'bytes');

        const formData = new FormData();
        formData.append('audio', blob, `recording.${ext}`);
        // Send current language so backend uses correct STT locale
        const sttLang = LangManager.lang === 'fr' ? 'fr-FR' : 'en-GB';
        formData.append('lang', sttLang);

        try {
            const resp = await fetch(`${this.BACKEND_URL}/api/transcribe`, {
                method: 'POST',
                body: formData
            });
            const result = await resp.json();
            console.log('[PTT] Transcription result:', result);

            if (result.success && result.transcript) {
                const transcript = result.transcript.trim().toLowerCase();

                const typeCmd = LangManager.t.switchTypingMode.toLowerCase();
                const isTypeMode = /(switch|change|go).*?(type|typing|text|keyboard).*?mode/i.test(transcript) || transcript.includes('type mode') || transcript.includes(typeCmd);
                if (isTypeMode) {
                    this.mode = 'typing';
                    this.updateModeUI();
                    return;
                }

                if (this.isConnected) {
                    this.sendVoiceMessage(transcript);
                }
            } else if (result.error === 'no_speech') {
                if (statusText && this.mode === 'voice') statusText.textContent = LangManager.t.holdToSpeak;
            } else {
                console.warn('[PTT] Transcription failed:', result.error);
                if (statusText && this.mode === 'voice') statusText.textContent = LangManager.t.holdToSpeak;
            }
        } catch (err) {
            console.error('[PTT] Fetch to /api/transcribe failed:', err);
            if (statusText && this.mode === 'voice') statusText.textContent = LangManager.t.holdToSpeak;
        }
    }
    private sendVoiceMessage(text: string) {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
        
        // Show as user message in the hidden typing container just for history
        this.addMessage({ role: 'user', content: text, timestamp: new Date().toISOString() });
        
        const statusText = document.getElementById('voice-status-text');
        if (statusText) statusText.textContent = LangManager.t.analyzing;

        // Ensure agent has latest camera coords
        this.pushBattlespaceState();

        this.ws.send(JSON.stringify({ type: 'chat', message: text, lang: LangManager.lang }));
        this.setThinkingState(true);
    }

    private abortCurrentRequest() {
        // Stop any ongoing TTS audio immediately
        if (this.currentAudio) {
            this.currentAudio.pause();
            this.currentAudio.src = '';
            this.currentAudio = null;
        }
        // Send abort signal to backend via WebSocket
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ type: 'abort' }));
        }
        this.setThinkingState(false);
        this.hideThinkingIndicator();
        const statusText = document.getElementById('voice-status-text');
        if (statusText && this.mode === 'voice') statusText.textContent = LangManager.t.holdToSpeak;
    }

    private setThinkingState(thinking: boolean) {
        this.isThinking = thinking;
        // Typing mode: swap send ↔ stop buttons
        const sendBtn = document.getElementById('agent-send-btn') as HTMLElement | null;
        const stopBtn = document.getElementById('agent-stop-btn') as HTMLElement | null;
        if (sendBtn) sendBtn.style.display = thinking ? 'none' : '';
        if (stopBtn) stopBtn.style.display = thinking ? '' : 'none';
        // Voice mode: show/hide the abort overlay button
        const voiceStopBtn = document.getElementById('voice-stop-btn') as HTMLElement | null;
        if (voiceStopBtn) voiceStopBtn.style.display = thinking && this.mode === 'voice' ? '' : 'none';
    }

    private setupEventListeners() {
        // Send on Enter
        this.input?.addEventListener('keydown', (e: KeyboardEvent) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (this.pendingImage) {
                    this.sendPhoto(this.pendingImage);
                } else {
                    this.sendMessage();
                }
            }
        });

        // Send button
        const sendBtn = document.getElementById('agent-send-btn');
        sendBtn?.addEventListener('click', () => {
            if (this.pendingImage) {
                this.sendPhoto(this.pendingImage);
            } else {
                this.sendMessage();
            }
        });

        // Stop (abort) buttons
        document.getElementById('agent-stop-btn')?.addEventListener('click', () => {
            this.abortCurrentRequest();
        });
        document.getElementById('voice-stop-btn')?.addEventListener('click', () => {
            this.abortCurrentRequest();
        });

        // Photo upload button
        const photoBtn = document.getElementById('agent-photo-btn');
        const photoInput = document.getElementById('agent-photo-input') as HTMLInputElement;
        photoBtn?.addEventListener('click', () => photoInput?.click());
        photoInput?.addEventListener('change', (e: Event) => {
            const target = e.target as HTMLInputElement;
            const file = target.files?.[0];
            if (file) this.handleImageFile(file);
            target.value = '';  // reset so same file can be re-selected
        });

        // Drag & Drop on messages container
        const panel = this.container;
        if (panel) {
            panel.addEventListener('dragover', (e: DragEvent) => {
                e.preventDefault();
                e.stopPropagation();
                panel.classList.add('agent-drag-over');
            });
            panel.addEventListener('dragleave', (e: DragEvent) => {
                e.preventDefault();
                e.stopPropagation();
                panel.classList.remove('agent-drag-over');
            });
            panel.addEventListener('drop', (e: DragEvent) => {
                e.preventDefault();
                e.stopPropagation();
                panel.classList.remove('agent-drag-over');
                const file = e.dataTransfer?.files?.[0];
                if (file && file.type.startsWith('image/')) {
                    this.handleImageFile(file);
                }
            });
        }

        // Paste support (Ctrl+V image)
        document.addEventListener('paste', (e: ClipboardEvent) => {
            if (!this.isOpen) return;
            const items = e.clipboardData?.items;
            if (!items) return;
            for (const item of Array.from(items)) {
                if (item.type.startsWith('image/')) {
                    e.preventDefault();
                    const file = item.getAsFile();
                    if (file) this.handleImageFile(file);
                    break;
                }
            }
        });

        // Toggle panel
        const toggleBtn = document.getElementById('agent-toggle-btn');
        toggleBtn?.addEventListener('click', () => this.toggle());

        // Close button
        const closeBtn = document.getElementById('agent-close-btn');
        closeBtn?.addEventListener('click', () => this.close());

        // Global keyboard shortcut (Ctrl+K or backtick)
        document.addEventListener('keydown', (e: KeyboardEvent) => {
            if ((e.ctrlKey && e.key === 'k') || (e.key === '`' && !this.isInputFocused())) {
                e.preventDefault();
                this.toggle();
            }
            if (e.key === 'Escape' && this.isOpen) {
                this.close();
            }
        });

        // PTT (Push-To-Talk) using 'T' key
        const pttKeyDown = (e: KeyboardEvent) => {
            if (!this.isOpen || this.mode !== 'voice' || this.isInputFocused()) return;
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            if (e.repeat) return;  // ignore key-repeat events (held key)
            
            if (e.key.toLowerCase() === 't' && !this.isPTTPressed) {
                e.preventDefault();
                this.startPTT();
            }
        };

        const pttKeyUp = (e: KeyboardEvent) => {
            if (!this.isOpen || this.mode !== 'voice') return;
            if (e.key.toLowerCase() === 't' && this.isPTTPressed) {
                e.preventDefault();
                this.stopPTT();
            }
        };

        document.addEventListener('keydown', pttKeyDown);
        document.addEventListener('keyup', pttKeyUp);

        // Also support mouse/touch on the PTT button
        const pttBtn = document.getElementById('ptt-button');
        if (pttBtn) {
            pttBtn.addEventListener('mousedown', (e) => { e.preventDefault(); if (this.mode === 'voice') this.startPTT(); });
            pttBtn.addEventListener('mouseup',   (e) => { e.preventDefault(); if (this.mode === 'voice') this.stopPTT(); });
            pttBtn.addEventListener('mouseleave', () => { if (this.isPTTPressed && this.mode === 'voice') this.stopPTT(); });
            pttBtn.addEventListener('touchstart', (e) => { e.preventDefault(); if (this.mode === 'voice') this.startPTT(); }, { passive: false });
            pttBtn.addEventListener('touchend',   (e) => { e.preventDefault(); if (this.mode === 'voice') this.stopPTT(); }, { passive: false });
        }
        const manualTypeBtn = document.getElementById('manual-type-btn');
        manualTypeBtn?.addEventListener('click', () => {
            this.mode = 'typing';
            this.updateModeUI();
        });

        const manualVoiceBtn = document.getElementById('manual-voice-btn');
        manualVoiceBtn?.addEventListener('click', () => {
            this.mode = 'voice';
            this.updateModeUI();
        });
    }

    private isInputFocused(): boolean {
        const active = document.activeElement;
        return active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement;
    }

    // ─── WebSocket Connection ────────────────────────────────────────────

    private connect() {
        if (this.ws && this.ws.readyState <= 1) return;

        try {
            this.ws = new WebSocket('ws://localhost:8000/ws/agent');

            this.ws.onopen = () => {
                this.isConnected = true;
                this.updateConnectionStatus(true);
                this.pushLog('AGENT: SPECTRE WebSocket connected.');

                // Start pushing battlespace state every 30s
                this.stateUpdateInterval = window.setInterval(() => {
                    this.pushBattlespaceState();
                }, 30000);
            };

            this.ws.onmessage = (event: MessageEvent) => {
                try {
                    const data = JSON.parse(event.data);
                    this.handleAgentMessage(data);
                } catch (err) {
                    console.error('[Agent] Failed to parse message:', err);
                }
            };

            this.ws.onclose = () => {
                this.isConnected = false;
                this.isThinking = false; // Prevent permanent hang if backend drops during request
                this.updateConnectionStatus(false);
                if (this.stateUpdateInterval) {
                    clearInterval(this.stateUpdateInterval);
                    this.stateUpdateInterval = null;
                }
                // Auto-reconnect after 5s
                this.reconnectTimer = window.setTimeout(() => this.connect(), 5000);
            };

            this.ws.onerror = () => {
                this.isConnected = false;
                this.isThinking = false;
                this.updateConnectionStatus(false);
            };
        } catch (err) {
            console.error('[Agent] WebSocket connection failed:', err);
        }
    }

    // ─── Message Handling ────────────────────────────────────────────────

    private async handleAgentMessage(data: any) {
        const type = data.type;

        if (type === 'agent_thinking') {
            this.showThinkingIndicator();
            this.setThinkingState(true);
            return;
        }

        this.hideThinkingIndicator();
        this.setThinkingState(false);

        // Handle photo analysis results
        if (type === 'photo_result') {
            if (data.error) {
                this.addMessage({
                    role: 'agent',
                    content: data.text || 'Photo analysis failed.',
                    timestamp: new Date().toISOString()
                });
            } else {
                // Render rich photo result card
                this.addMessage({
                    role: 'photo_result',
                    content: data.description || '',
                    timestamp: new Date().toISOString(),
                    photoResult: {
                        city: data.city,
                        confidence: data.confidence,
                        lat: data.lat,
                        lng: data.lng,
                        description: data.description,
                        top3: data.top3 || []
                    }
                });

                // Auto draw zone + fly to on map when geolocation confirmed
                if (data.draw_zone && data.lat && data.lng) {
                    await this.bridge.executeToolCalls([
                        {
                            name: 'fly_to',
                            arguments: { lat: data.lat, lon: data.lng, altitude: 8000 }
                        },
                        {
                            name: 'draw_zone',
                            arguments: {
                                lat: data.lat,
                                lon: data.lng,
                                radius_km: 1.5,
                                label: `📍 ${data.city}`
                            }
                        }
                    ]);
                    this.pushLog(`GEOLOCATE: Marked estimated area for ${data.city} (${data.lat?.toFixed(4)}, ${data.lng?.toFixed(4)})`);
                }

                // Execute any extra tool calls provided by the backend
                const toolCalls = data.tool_calls || [];
                if (toolCalls.length > 0) {
                    await this.bridge.executeToolCalls(toolCalls);
                }
            }
            return;
        }

        if (type === 'agent_response' || type === 'agent_followup' || type === 'proactive_alert') {
            const text = data.text || '';
            const toolCalls = data.tool_calls || [];

            // Add agent message
            if (text) {
                this.addMessage({
                    role: 'agent',
                    content: text,
                    timestamp: new Date().toISOString(),
                    toolCalls: toolCalls.length > 0 ? toolCalls : undefined
                });
                this.speakText(text);
            }

            // Execute tool calls via the bridge
            if (toolCalls.length > 0) {
                this.addMessage({
                    role: 'tool',
                    content: `Executing ${toolCalls.length} tool${toolCalls.length > 1 ? 's' : ''}: ${toolCalls.map((t: ToolCall) => t.name).join(', ')}`,
                    timestamp: new Date().toISOString()
                });

                const results = await this.bridge.executeToolCalls(toolCalls);

                // Update tool message with results
                this.updateLastToolMessage(results);

                // Send results back to agent for follow-up
                if (this.ws && this.ws.readyState === WebSocket.OPEN) {
                    this.ws.send(JSON.stringify({
                        type: 'tool_results',
                        results: results
                    }));
                }
            }
        }
    }

    private sendMessage() {
        const text = this.input?.value?.trim();
        if (!text || !this.ws || this.ws.readyState !== WebSocket.OPEN || this.isThinking) return;

        const lowerText = text.toLowerCase();
        const voiceCmd = LangManager.t.switchVoiceMode.toLowerCase();
        if (lowerText.includes('switch to voice mode') || lowerText.includes('voice mode') || lowerText.includes(voiceCmd)) {
            this.mode = 'voice';
            this.updateModeUI();
            this.input.value = '';
            return;
        }

        // Add user message to UI
        this.addMessage({
            role: 'user',
            content: text,
            timestamp: new Date().toISOString()
        });

        // Ensure agent has latest camera coords
        this.pushBattlespaceState();

        // Send to backend with current language
        this.ws.send(JSON.stringify({
            type: 'chat',
            message: text,
            lang: LangManager.lang
        }));
        this.setThinkingState(true);

        // Clear input
        this.input.value = '';
        this.input.focus();
    }

    // ─── Photo Handling ──────────────────────────────────────────────────

    private handleImageFile(file: File) {
        if (!file.type.startsWith('image/')) return;
        
        // Max 10MB
        if (file.size > 10 * 1024 * 1024) {
            this.addMessage({
                role: 'system',
                content: 'Image too large. Maximum size is 10MB.',
                timestamp: new Date().toISOString()
            });
            return;
        }

        const reader = new FileReader();
        reader.onload = () => {
            const dataUrl = reader.result as string;
            const base64 = dataUrl.split(',')[1];
            this.pendingImage = base64;
            this.showImagePreview(dataUrl);
        };
        reader.readAsDataURL(file);
    }

    private showImagePreview(dataUrl: string) {
        // Show preview above the input bar
        let preview = this.container.querySelector('.agent-image-preview') as HTMLElement;
        if (!preview) {
            preview = document.createElement('div');
            preview.className = 'agent-image-preview';
            const inputBar = this.container.querySelector('.agent-input-bar');
            inputBar?.parentNode?.insertBefore(preview, inputBar);
        }
        preview.innerHTML = `
            <div class="agent-preview-inner">
                <img src="${dataUrl}" alt="Upload preview" />
                <div class="agent-preview-actions">
                    <span class="agent-preview-label">📍 ANALYZE LOCATION</span>
                    <button class="agent-preview-remove" title="Remove">✕</button>
                </div>
            </div>
        `;
        preview.style.display = 'block';

        // Remove button
        preview.querySelector('.agent-preview-remove')?.addEventListener('click', () => {
            this.clearImagePreview();
        });

        // Update input placeholder
        if (this.input) {
            this.input.placeholder = 'Press Enter to analyze photo location...';
        }
    }

    private clearImagePreview() {
        this.pendingImage = null;
        const preview = this.container.querySelector('.agent-image-preview') as HTMLElement;
        if (preview) {
            preview.style.display = 'none';
            preview.innerHTML = '';
        }
        if (this.input && this.isConnected) {
            this.input.placeholder = 'Command the battlespace...';
        }
    }

    private sendPhoto(base64: string) {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN || this.isThinking) return;

        // Add photo message to UI
        this.addMessage({
            role: 'photo',
            content: 'Photo uploaded for geolocation analysis',
            timestamp: new Date().toISOString(),
            imageData: base64
        });

        // Send to backend
        this.ws.send(JSON.stringify({
            type: 'photo',
            image: base64
        }));

        // Clear preview
        this.clearImagePreview();
        this.input.focus();
    }

    // ─── UI Rendering ────────────────────────────────────────────────────

    private addMessage(msg: ChatMessage) {
        this.messages.push(msg);

        const el = document.createElement('div');
        el.className = `agent-msg agent-msg-${msg.role}`;

        const time = new Date(msg.timestamp).toISOString().split('T')[1].split('.')[0] + 'Z';

        if (msg.role === 'tool') {
            el.innerHTML = `
                <div class="agent-tool-indicator">
                    <div class="agent-tool-spinner"></div>
                    <span>${msg.content}</span>
                </div>
            `;
            el.dataset.toolMsg = 'true';
        } else if (msg.role === 'photo') {
            // User-uploaded photo thumbnail
            el.innerHTML = `
                <div class="agent-msg-header">
                    <span class="agent-role-user">YOU</span>
                    <span class="agent-msg-time">${time}</span>
                </div>
                <div class="agent-photo-thumb">
                    <img src="data:image/jpeg;base64,${msg.imageData}" alt="Uploaded photo" />
                    <div class="agent-photo-label">📍 Analyzing location...</div>
                </div>
            `;
        } else if (msg.role === 'photo_result' && msg.photoResult) {
            // Rich photo result card with clickable coordinates
            const pr = msg.photoResult;
            const confPct = (pr.confidence * 100).toFixed(1);
            const confClass = pr.confidence > 0.7 ? 'high' : pr.confidence > 0.4 ? 'medium' : 'low';
            
            // Build top-3 rows
            const top3Html = pr.top3.map((p, i) => {
                const pConf = (p.confidence * 100).toFixed(1);
                const cityDisplay = p.city.replace(/_/g, ' ');
                return `<div class="photo-result-row ${i === 0 ? 'primary' : ''}">
                    <span class="photo-result-rank">${i + 1}</span>
                    <span class="photo-result-city">${this.escapeHtml(cityDisplay)}</span>
                    <span class="photo-result-conf">${pConf}%</span>
                </div>`;
            }).join('');

            el.innerHTML = `
                <div class="agent-msg-header">
                    <span class="agent-role-ai">SPECTRE</span>
                    <span class="agent-msg-time">${time}</span>
                </div>
                <div class="agent-photo-result-card">
                    <div class="photo-result-header">
                        <div class="photo-result-city-name">${this.escapeHtml(pr.city.replace(/_/g, ' '))}</div>
                        <div class="photo-result-conf-badge ${confClass}">${confPct}%</div>
                    </div>
                    <div class="photo-result-coords" data-lat="${pr.lat}" data-lng="${pr.lng}" title="Click to fly to location">
                        <span class="photo-coords-icon">🎯</span>
                        <span class="photo-coords-value">${pr.lat.toFixed(6)}°N, ${pr.lng.toFixed(6)}°E</span>
                        <span class="photo-coords-action">FLY TO →</span>
                    </div>
                    <div class="photo-result-description">${this.escapeHtml(pr.description.replace(/\[.*?\]/g, '').trim())}</div>
                    ${pr.top3.length > 0 ? `<div class="photo-result-top3">
                        <div class="photo-result-top3-header">CLASSIFICATION RESULTS</div>
                        ${top3Html}
                    </div>` : ''}
                </div>
            `;

            // Make coordinates clickable — fly to location
            const coordsEl = el.querySelector('.photo-result-coords') as HTMLElement;
            coordsEl?.addEventListener('click', () => {
                const lat = parseFloat(coordsEl.dataset.lat || '0');
                const lng = parseFloat(coordsEl.dataset.lng || '0');
                if (lat && lng) {
                    this.bridge.executeToolCalls([{
                        name: 'fly_to',
                        arguments: { lat, lon: lng, altitude: 3000 }
                    }]);
                    this.pushLog(`NAV: Flying to ${pr.city} (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
                }
            });
        } else {
            const roleLabel = msg.role === 'user' ? 'YOU' : 'SPECTRE';
            const roleClass = msg.role === 'user' ? 'agent-role-user' : 'agent-role-ai';
            el.innerHTML = `
                <div class="agent-msg-header">
                    <span class="${roleClass}">${roleLabel}</span>
                    <span class="agent-msg-time">${time}</span>
                </div>
                <div class="agent-msg-body">${this.escapeHtml(msg.content)}</div>
            `;
        }

        this.messagesContainer?.appendChild(el);
        this.scrollToBottom();
    }

    private updateLastToolMessage(results: ToolResult[]) {
        const toolMsgs = this.messagesContainer?.querySelectorAll('[data-tool-msg="true"]');
        if (!toolMsgs || toolMsgs.length === 0) return;

        const lastTool = toolMsgs[toolMsgs.length - 1] as HTMLElement;
        const successCount = results.filter(r => r.success).length;
        const failCount = results.length - successCount;

        let statusIcon = '✓';
        let statusClass = 'tool-success';
        if (failCount > 0 && successCount === 0) {
            statusIcon = '✗';
            statusClass = 'tool-error';
        } else if (failCount > 0) {
            statusIcon = '⚠';
            statusClass = 'tool-partial';
        }

        const resultSummary = results.map(r => {
            const icon = r.success ? '✓' : '✗';
            return `<div class="tool-result-item">${icon} ${r.tool}: ${r.success ? 'OK' : r.result?.error || 'failed'}</div>`;
        }).join('');

        lastTool.innerHTML = `
            <div class="agent-tool-indicator ${statusClass}">
                <span class="tool-status-icon">${statusIcon}</span>
                <div class="tool-results-list">${resultSummary}</div>
            </div>
        `;
    }

    private showThinkingIndicator() {
        this.isThinking = true;
        let thinking = this.messagesContainer?.querySelector('.agent-thinking');
        if (!thinking) {
            thinking = document.createElement('div');
            thinking.className = 'agent-thinking';
            thinking.innerHTML = `
                <div class="agent-thinking-dots">
                    <span></span><span></span><span></span>
                </div>
                <span class="agent-thinking-text">SPECTRE is analyzing...</span>
            `;
            this.messagesContainer?.appendChild(thinking);
        }
        this.scrollToBottom();
    }

    private hideThinkingIndicator() {
        this.isThinking = false;
        const thinking = this.messagesContainer?.querySelector('.agent-thinking');
        thinking?.remove();
        
        const statusText = document.getElementById('voice-status-text');
        if (statusText && statusText.textContent === LangManager.t.analyzing) {
            statusText.textContent = LangManager.t.holdToSpeak;
        }
    }

    private scrollToBottom() {
        if (this.messagesContainer) {
            this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
        }
    }

    private updateConnectionStatus(connected: boolean) {
        const dot = document.getElementById('agent-status-dot');
        const label = document.getElementById('agent-status-label');
        const sendBtn = document.getElementById('agent-send-btn') as HTMLButtonElement;
        
        if (dot) {
            dot.className = connected ? 'agent-dot agent-dot-online' : 'agent-dot agent-dot-offline';
        }
        if (label) {
            label.textContent = connected ? LangManager.t.agentOnline : LangManager.t.agentOffline;
        }
        if (this.input) {
            this.input.disabled = !connected;
            this.input.placeholder = connected ? LangManager.t.commandPlaceholder : LangManager.t.reconnectingPlaceholder;
        }
        if (sendBtn) {
            sendBtn.disabled = !connected;
        }
    }

    private escapeHtml(text: string): string {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // ─── Panel Visibility ────────────────────────────────────────────────

    toggle() {
        if (this.isOpen) this.close();
        else this.open();
    }

    open() {
        this.isOpen = true;
        this.container?.classList.add('agent-panel-open');
        this.input?.focus();
        if (!this.isConnected) {
            this.pushLog("AGENT_WARN: Connecting to tactical co-pilot...");
        }
        // Push initial state when panel opens
        this.pushBattlespaceState();
        
        if (this.mode === 'voice') {
            this.startVisualizer();
        }
    }

    close() {
        this.isOpen = false;
        this.container?.classList.remove('agent-panel-open');
        this.stopVisualizer();
        if (this.recognition) {
            this.recognition.stop();
        }
    }

    // ─── State Updates ───────────────────────────────────────────────────

    private pushBattlespaceState() {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
        try {
            const state = this.bridge.getBattlespaceState();
            this.ws.send(JSON.stringify({ type: 'state_update', state }));
        } catch (err) {
            // Non-critical
        }
    }

    private async speakText(text: string) {
        // Strip basic markdown
        let cleanText = text.replace(/<[^>]*>?/gm, '').replace(/_|\*|#/g, '');
        
        // Cancel any ongoing speech
        if (this.currentAudio) {
            this.currentAudio.pause();
            this.currentAudio = null;
        }
        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
        }
        
        const spectreBall = document.getElementById('spectre-ball');
        const ballContainer = this.container.querySelector('.spectre-ball-container');
        const statusText = document.getElementById('voice-status-text');

        if (spectreBall) spectreBall.classList.add('active');
        if (ballContainer) ballContainer.classList.add('vibrating');
        if (statusText) statusText.textContent = LangManager.t.speaking;

        try {
            // Use the backend /api/tts endpoint which runs Microsoft Edge Neural TTS
            // This gives a natural, human voice with proper French/English pronunciation
            const lang = LangManager.lang === 'fr' ? 'fr' : 'en';
            const TTS_URL = `${window.location.protocol}//${window.location.hostname}:8000/api/tts`;
            const formData = new FormData();
            formData.append('text', cleanText);
            formData.append('lang', lang);

            const response = await fetch(TTS_URL, { method: 'POST', body: formData });
            if (!response.ok) throw new Error(`TTS HTTP error ${response.status}`);

            const blob = await response.blob();
            const audioUrl = URL.createObjectURL(blob);

            this.currentAudio = new Audio(audioUrl);
            this.currentAudio.playbackRate = 1.05;

            this.currentAudio.onended = () => {
                if (spectreBall) spectreBall.classList.remove('active');
                if (ballContainer) ballContainer.classList.remove('vibrating');
                if (statusText && this.mode === 'voice') statusText.textContent = LangManager.t.holdToSpeak;
                URL.revokeObjectURL(audioUrl);
            };
            this.currentAudio.onerror = () => {
                URL.revokeObjectURL(audioUrl);
                this.fallbackBrowserTTS(cleanText, spectreBall, ballContainer, statusText);
            };

            await this.currentAudio.play();

        } catch (err) {
            console.warn('Backend TTS failed, falling back to browser TTS:', err);
            this.fallbackBrowserTTS(cleanText, spectreBall, ballContainer, statusText);
        }
    }

    private fallbackBrowserTTS(cleanText: string, spectreBall: HTMLElement | null, ballContainer: Element | null, statusText: HTMLElement | null) {
        if ('speechSynthesis' in window) {
            const utterance = new SpeechSynthesisUtterance(cleanText);
            utterance.lang = LangManager.lang === 'fr' ? 'fr-FR' : 'en-US';
            utterance.pitch = 1.1;
            utterance.rate = 1.05;
            
            const voices = window.speechSynthesis.getVoices();
            if (voices.length > 0) {
                const langPrefix = utterance.lang.split('-')[0];
                const bestVoice = voices.find(v => 
                    v.lang.startsWith(langPrefix) && 
                    (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Premium'))
                ) || voices.find(v => v.lang.startsWith(langPrefix));
                
                if (bestVoice) utterance.voice = bestVoice;
            }
            
            utterance.onend = () => {
                if (spectreBall) spectreBall.classList.remove('active');
                if (ballContainer) ballContainer.classList.remove('vibrating');
                if (statusText && this.mode === 'voice') statusText.textContent = LangManager.t.holdToSpeak;
            };
            utterance.onerror = () => {
                if (spectreBall) spectreBall.classList.remove('active');
                if (ballContainer) ballContainer.classList.remove('vibrating');
                if (statusText && this.mode === 'voice') statusText.textContent = LangManager.t.holdToSpeak;
            };
            
            window.speechSynthesis.speak(utterance);
        } else {
            if (spectreBall) spectreBall.classList.remove('active');
            if (ballContainer) ballContainer.classList.remove('vibrating');
            if (statusText && this.mode === 'voice') statusText.textContent = LangManager.t.holdToSpeak;
        }
    }

    destroy() {
        if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
        if (this.stateUpdateInterval) clearInterval(this.stateUpdateInterval);
        if (this.ws) this.ws.close();
        if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    }
}
