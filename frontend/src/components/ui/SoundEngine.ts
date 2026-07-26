export class SoundEngine {
    private static ctx: AudioContext | null = null;
    private static ambientOsc: OscillatorNode | null = null;
    private static ambientGain: GainNode | null = null;
    private static isHumming: boolean = false;

    private static initContext() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    public static playHover() {
        try {
            this.initContext();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            
            osc.type = 'sine';
            osc.frequency.setValueAtTime(1200, now);
            osc.frequency.exponentialRampToValueAtTime(3000, now + 0.04);
            
            gain.gain.setValueAtTime(0.015, now);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
            
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            
            osc.start(now);
            osc.stop(now + 0.05);
        } catch (e) {
            // Audio context blocked or unsupported
        }
    }

    public static playClick() {
        try {
            this.initContext();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(150, now);
            osc.frequency.exponentialRampToValueAtTime(60, now + 0.1);
            
            gain.gain.setValueAtTime(0.12, now);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
            
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            
            osc.start(now);
            osc.stop(now + 0.13);
            
            // Add a high click element
            const clickOsc = this.ctx.createOscillator();
            const clickGain = this.ctx.createGain();
            clickOsc.type = 'sine';
            clickOsc.frequency.setValueAtTime(2000, now);
            clickOsc.frequency.exponentialRampToValueAtTime(500, now + 0.02);
            clickGain.gain.setValueAtTime(0.03, now);
            clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);
            clickOsc.connect(clickGain);
            clickGain.connect(this.ctx.destination);
            clickOsc.start(now);
            clickOsc.stop(now + 0.03);
        } catch (e) {}
    }

    public static playAlert() {
        try {
            this.initContext();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            
            const osc1 = this.ctx.createOscillator();
            const osc2 = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            
            osc1.type = 'sine';
            osc1.frequency.setValueAtTime(880, now);
            osc1.frequency.setValueAtTime(880, now + 0.08);
            
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(1320, now + 0.08);
            
            gain.gain.setValueAtTime(0.04, now);
            gain.gain.setValueAtTime(0.04, now + 0.08);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
            
            osc1.connect(gain);
            osc2.connect(gain);
            gain.connect(this.ctx.destination);
            
            osc1.start(now);
            osc1.stop(now + 0.08);
            osc2.start(now + 0.08);
            osc2.stop(now + 0.25);
        } catch (e) {}
    }

    public static playSuccess() {
        try {
            this.initContext();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            
            const freqs = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
            freqs.forEach((freq, index) => {
                const osc = this.ctx!.createOscillator();
                const gain = this.ctx!.createGain();
                
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now + index * 0.06);
                
                gain.gain.setValueAtTime(0.03, now + index * 0.06);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.06 + 0.25);
                
                osc.connect(gain);
                gain.connect(this.ctx!.destination);
                
                osc.start(now + index * 0.06);
                osc.stop(now + index * 0.06 + 0.26);
            });
        } catch (e) {}
    }

    public static startHum() {
        if (this.isHumming) return;
        try {
            this.initContext();
            if (!this.ctx) return;
            
            const now = this.ctx.currentTime;
            
            // Core atmospheric low hum
            this.ambientOsc = this.ctx.createOscillator();
            this.ambientGain = this.ctx.createGain();
            
            this.ambientOsc.type = 'sine';
            this.ambientOsc.frequency.setValueAtTime(55, now); // Low A hum
            
            // Tonal filter to make it extremely soft and atmospheric
            this.ambientGain.gain.setValueAtTime(0.015, now);
            
            this.ambientOsc.connect(this.ambientGain);
            this.ambientGain.connect(this.ctx.destination);
            
            this.ambientOsc.start(now);
            this.isHumming = true;
        } catch (e) {}
    }

    public static stopHum() {
        if (!this.isHumming) return;
        try {
            if (this.ambientOsc) {
                this.ambientOsc.stop();
                this.ambientOsc.disconnect();
                this.ambientOsc = null;
            }
            if (this.ambientGain) {
                this.ambientGain.disconnect();
                this.ambientGain = null;
            }
            this.isHumming = false;
        } catch (e) {}
    }

    public static isHummingActive(): boolean {
        return this.isHumming;
    }
}
