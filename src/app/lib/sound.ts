'use client';

export type RetroSound =
    | 'login_click'
    | 'login_progress'
    | 'startup'
    | 'terminal_type'
    | 'popup_show'
    | 'popup_action'
    | 'ui_click'
    | 'app_open'
    | 'error'
    | 'window_minimize'
    | 'window_maximize'
    | 'window_restore'
    | 'window_close'
    | 'window_focus'
    | 'start_open'
    | 'start_close'
    | 'menu_select'
    | 'new_mail'
    | 'mail_open'
    | 'mail_read'
    | 'attachment_open'
    | 'news_open'
    | 'shutdown'
    | 'restart';

interface ToneOptions {
    start: number;
    frequency: number;
    duration: number;
    volume?: number;
    type?: OscillatorType;
    endFrequency?: number;
}

interface NoiseOptions {
    start: number;
    duration: number;
    volume?: number;
}

interface AmbientNodes {
    gain: GainNode;
    oscA: OscillatorNode;
    oscB: OscillatorNode;
    lfo: OscillatorNode;
    lfoGain: GainNode;
}

interface MusicState {
    gain: GainNode;
    intervalId: number;
    nextStepTime: number;
    step: number;
    tempo: number;
}

let audioContext: AudioContext | null = null;
let masterGain: GainNode | null = null;
let ambientNodes: AmbientNodes | null = null;
let musicState: MusicState | null = null;
let musicVolume = 0.75;
let musicVolumeLoaded = false;
let masterVolume = 1;
let masterVolumeLoaded = false;

const MUSIC_VOLUME_STORAGE_KEY = 'retro_music_volume';
const MASTER_VOLUME_STORAGE_KEY = 'retro_master_volume';
const MAX_MUSIC_GAIN = 0.82;
const MASTER_OUTPUT_GAIN = 0.78;

const midiToFrequency = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

const clamp01 = (value: number): number => {
    if (Number.isNaN(value)) return 0;
    return Math.max(0, Math.min(1, value));
};

const getTargetMusicGain = (): number => Math.max(0.0001, musicVolume * MAX_MUSIC_GAIN);
const getTargetMasterGain = (): number => Math.max(0, masterVolume * MASTER_OUTPUT_GAIN);

const ensureMusicVolumeLoaded = (): void => {
    if (musicVolumeLoaded) return;
    musicVolumeLoaded = true;
    if (typeof window === 'undefined') return;

    const raw = window.localStorage.getItem(MUSIC_VOLUME_STORAGE_KEY);
    if (!raw) return;

    const parsed = Number(raw);
    if (!Number.isNaN(parsed)) {
        musicVolume = clamp01(parsed);
    }
};

const ensureMasterVolumeLoaded = (): void => {
    if (masterVolumeLoaded) return;
    masterVolumeLoaded = true;
    if (typeof window === 'undefined') return;

    const raw = window.localStorage.getItem(MASTER_VOLUME_STORAGE_KEY);
    if (!raw) return;

    const parsed = Number(raw);
    if (!Number.isNaN(parsed)) {
        masterVolume = clamp01(parsed);
    }
};

const getAudioContext = (): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    if (audioContext) return audioContext;

    const ctor =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!ctor) return null;

    audioContext = new ctor();
    return audioContext;
};

const getMasterGain = (ctx: AudioContext): GainNode => {
    if (masterGain && masterGain.context === ctx) return masterGain;
    ensureMasterVolumeLoaded();

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 16;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.18;

    const gain = ctx.createGain();
    gain.gain.value = getTargetMasterGain();
    gain.connect(compressor);
    compressor.connect(ctx.destination);

    masterGain = gain;
    return gain;
};

const withReadyContext = (cb: (ctx: AudioContext, start: number) => void): void => {
    const ctx = getAudioContext();
    if (!ctx) return;

    const run = () => cb(ctx, ctx.currentTime + 0.01);

    if (ctx.state === 'suspended') {
        void ctx.resume().then(run).catch(() => undefined);
        return;
    }

    run();
};

const playTone = (
    ctx: AudioContext,
    output: AudioNode,
    { start, frequency, duration, volume = 0.05, type = 'square', endFrequency }: ToneOptions
): void => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    if (endFrequency !== undefined) {
        osc.frequency.linearRampToValueAtTime(endFrequency, start + duration);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(output);

    osc.start(start);
    osc.stop(start + duration + 0.01);
};

const playNoise = (
    ctx: AudioContext,
    output: AudioNode,
    { start, duration, volume = 0.03 }: NoiseOptions
): void => {
    const frameCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
        data[i] = Math.random() * 2 - 1;
    }

    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    source.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, start);
    filter.Q.value = 0.8;

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(output);

    source.start(start);
    source.stop(start + duration + 0.01);
};

const tensionLeadPattern: Array<number | null> = [
    62, null, 60, null, 57, null, 55, null,
    60, null, 58, null, 55, null, 53, null,
    62, null, 65, null, 63, null, 60, null,
    58, null, 57, null, 55, null, 53, null,
];

const bassRoots = [38, 38, 36, 36, 33, 33, 31, 31];

const scheduleRetroMusicStep = (
    ctx: AudioContext,
    output: AudioNode,
    stepTime: number,
    step: number,
    tempo: number
): void => {
    const stepDuration = (60 / tempo) / 4;
    const leadMidi = tensionLeadPattern[step % tensionLeadPattern.length];
    const bassIndex = Math.floor((step / 4) % bassRoots.length);
    const bassMidi = bassRoots[bassIndex];

    if (leadMidi !== null) {
        playTone(ctx, output, {
            start: stepTime,
            frequency: midiToFrequency(leadMidi),
            duration: stepDuration * 0.92,
            volume: 0.105,
            type: 'square',
        });

        playTone(ctx, output, {
            start: stepTime + stepDuration * 0.03,
            frequency: midiToFrequency(leadMidi + 12),
            duration: stepDuration * 0.56,
            volume: 0.028,
            type: 'sawtooth',
        });
    }

    if (step % 4 === 0) {
        playTone(ctx, output, {
            start: stepTime,
            frequency: midiToFrequency(bassMidi),
            duration: stepDuration * 3.6,
            volume: 0.125,
            type: 'triangle',
        });

        playTone(ctx, output, {
            start: stepTime,
            frequency: 92,
            endFrequency: 46,
            duration: stepDuration * 0.58,
            volume: 0.032,
            type: 'square',
        });

        playTone(ctx, output, {
            start: stepTime + stepDuration * 0.02,
            frequency: midiToFrequency(bassMidi + 7),
            duration: stepDuration * 1.8,
            volume: 0.03,
            type: 'sawtooth',
        });
    }

    if (step % 8 === 0) {
        playTone(ctx, output, {
            start: stepTime + stepDuration * 0.01,
            frequency: midiToFrequency(bassMidi + 12),
            duration: stepDuration * 6.8,
            volume: 0.024,
            type: 'triangle',
        });
    }

    if (step % 8 === 4) {
        playNoise(ctx, output, { start: stepTime, duration: stepDuration * 0.28, volume: 0.016 });
        playTone(ctx, output, {
            start: stepTime,
            frequency: 420,
            endFrequency: 360,
            duration: stepDuration * 0.26,
            volume: 0.03,
            type: 'square',
        });
    } else if (step % 4 === 2) {
        playNoise(ctx, output, { start: stepTime, duration: stepDuration * 0.15, volume: 0.011 });
    }

    if (step % 16 === 12) {
        playTone(ctx, output, {
            start: stepTime + stepDuration * 0.05,
            frequency: midiToFrequency(bassMidi + 6),
            duration: stepDuration * 1.2,
            volume: 0.035,
            type: 'sawtooth',
        });
    }
};

export const unlockRetroAudio = (): void => {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
        void ctx.resume();
    }
};

export const playRetroSound = (sound: RetroSound): void => {
    withReadyContext((ctx, start) => {
        const output = getMasterGain(ctx);

        switch (sound) {
            case 'login_click':
                playTone(ctx, output, { start, frequency: 840, duration: 0.045, volume: 0.05 });
                playTone(ctx, output, {
                    start: start + 0.06,
                    frequency: 1180,
                    duration: 0.05,
                    volume: 0.05,
                });
                break;
            case 'login_progress':
                playTone(ctx, output, { start, frequency: 460, duration: 0.08, volume: 0.04, type: 'triangle' });
                playTone(ctx, output, {
                    start: start + 0.09,
                    frequency: 560,
                    duration: 0.08,
                    volume: 0.04,
                    type: 'triangle',
                });
                playTone(ctx, output, {
                    start: start + 0.18,
                    frequency: 660,
                    duration: 0.09,
                    volume: 0.04,
                    type: 'triangle',
                });
                break;
            case 'startup':
                playTone(ctx, output, { start, frequency: 523, duration: 0.2, volume: 0.05, type: 'sine' });
                playTone(ctx, output, {
                    start: start + 0.08,
                    frequency: 659,
                    duration: 0.2,
                    volume: 0.05,
                    type: 'sine',
                });
                playTone(ctx, output, {
                    start: start + 0.18,
                    frequency: 784,
                    duration: 0.28,
                    volume: 0.055,
                    type: 'sine',
                });
                break;
            case 'terminal_type':
                playTone(ctx, output, {
                    start,
                    frequency: 1180,
                    duration: 0.018,
                    volume: 0.012,
                    type: 'square',
                });
                break;
            case 'popup_show':
                playTone(ctx, output, { start, frequency: 740, duration: 0.07, volume: 0.04 });
                playTone(ctx, output, { start: start + 0.08, frequency: 920, duration: 0.08, volume: 0.04 });
                break;
            case 'popup_action':
                playTone(ctx, output, { start, frequency: 780, duration: 0.05, volume: 0.045 });
                break;
            case 'ui_click':
                playTone(ctx, output, { start, frequency: 620, duration: 0.03, volume: 0.035 });
                break;
            case 'app_open':
                playTone(ctx, output, {
                    start,
                    frequency: 420,
                    endFrequency: 760,
                    duration: 0.12,
                    volume: 0.045,
                    type: 'triangle',
                });
                break;
            case 'error':
                playTone(ctx, output, { start, frequency: 210, duration: 0.09, volume: 0.06, type: 'square' });
                playTone(ctx, output, {
                    start: start + 0.11,
                    frequency: 170,
                    duration: 0.11,
                    volume: 0.06,
                    type: 'square',
                });
                break;
            case 'window_minimize':
                playTone(ctx, output, {
                    start,
                    frequency: 740,
                    endFrequency: 430,
                    duration: 0.1,
                    volume: 0.045,
                    type: 'triangle',
                });
                break;
            case 'window_maximize':
                playTone(ctx, output, {
                    start,
                    frequency: 420,
                    endFrequency: 820,
                    duration: 0.11,
                    volume: 0.045,
                    type: 'triangle',
                });
                break;
            case 'window_restore':
                playTone(ctx, output, { start, frequency: 540, duration: 0.05, volume: 0.04 });
                playTone(ctx, output, { start: start + 0.06, frequency: 700, duration: 0.07, volume: 0.04 });
                break;
            case 'window_close':
                playTone(ctx, output, {
                    start,
                    frequency: 700,
                    endFrequency: 340,
                    duration: 0.11,
                    volume: 0.045,
                    type: 'triangle',
                });
                break;
            case 'window_focus':
                playTone(ctx, output, { start, frequency: 660, duration: 0.03, volume: 0.03 });
                break;
            case 'start_open':
                playNoise(ctx, output, { start, duration: 0.06, volume: 0.018 });
                playTone(ctx, output, {
                    start: start + 0.02,
                    frequency: 520,
                    endFrequency: 680,
                    duration: 0.09,
                    volume: 0.04,
                    type: 'triangle',
                });
                break;
            case 'start_close':
                playTone(ctx, output, { start, frequency: 460, duration: 0.05, volume: 0.03, type: 'triangle' });
                break;
            case 'menu_select':
                playTone(ctx, output, { start, frequency: 960, duration: 0.04, volume: 0.04 });
                break;
            case 'new_mail':
                playTone(ctx, output, { start, frequency: 660, duration: 0.09, volume: 0.045, type: 'sine' });
                playTone(ctx, output, {
                    start: start + 0.1,
                    frequency: 830,
                    duration: 0.09,
                    volume: 0.045,
                    type: 'sine',
                });
                playTone(ctx, output, {
                    start: start + 0.2,
                    frequency: 990,
                    duration: 0.14,
                    volume: 0.045,
                    type: 'sine',
                });
                break;
            case 'mail_open':
                playTone(ctx, output, { start, frequency: 560, duration: 0.06, volume: 0.04, type: 'triangle' });
                playTone(ctx, output, {
                    start: start + 0.07,
                    frequency: 760,
                    duration: 0.08,
                    volume: 0.04,
                    type: 'triangle',
                });
                break;
            case 'mail_read':
                playTone(ctx, output, { start, frequency: 700, duration: 0.04, volume: 0.035, type: 'triangle' });
                break;
            case 'attachment_open':
                playTone(ctx, output, {
                    start,
                    frequency: 500,
                    endFrequency: 980,
                    duration: 0.12,
                    volume: 0.045,
                    type: 'triangle',
                });
                break;
            case 'news_open':
                playTone(ctx, output, { start, frequency: 520, duration: 0.08, volume: 0.045, type: 'triangle' });
                playTone(ctx, output, {
                    start: start + 0.09,
                    frequency: 690,
                    duration: 0.08,
                    volume: 0.045,
                    type: 'triangle',
                });
                playTone(ctx, output, {
                    start: start + 0.18,
                    frequency: 860,
                    duration: 0.12,
                    volume: 0.045,
                    type: 'triangle',
                });
                break;
            case 'shutdown':
                playTone(ctx, output, {
                    start,
                    frequency: 540,
                    endFrequency: 150,
                    duration: 0.36,
                    volume: 0.055,
                    type: 'sine',
                });
                playNoise(ctx, output, { start: start + 0.02, duration: 0.28, volume: 0.008 });
                break;
            case 'restart':
                playTone(ctx, output, { start, frequency: 620, duration: 0.08, volume: 0.05, type: 'sine' });
                playTone(ctx, output, {
                    start: start + 0.1,
                    frequency: 880,
                    duration: 0.14,
                    volume: 0.05,
                    type: 'sine',
                });
                break;
            default:
                break;
        }
    });
};

export const startAmbientHum = (): void => {
    withReadyContext((ctx, start) => {
        if (ambientNodes) return;
        const output = getMasterGain(ctx);

        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        const oscA = ctx.createOscillator();
        const oscB = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(380, start);
        filter.Q.value = 0.2;

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.01, start + 0.8);

        oscA.type = 'sawtooth';
        oscA.frequency.setValueAtTime(58, start);
        oscB.type = 'triangle';
        oscB.frequency.setValueAtTime(117, start);

        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(0.12, start);
        lfoGain.gain.setValueAtTime(1.8, start);

        lfo.connect(lfoGain);
        lfoGain.connect(oscA.frequency);

        oscA.connect(filter);
        oscB.connect(filter);
        filter.connect(gain);
        gain.connect(output);

        oscA.start(start);
        oscB.start(start);
        lfo.start(start);

        ambientNodes = { gain, oscA, oscB, lfo, lfoGain };
    });
};

export const stopAmbientHum = (): void => {
    if (!ambientNodes) return;
    const { gain, oscA, oscB, lfo, lfoGain } = ambientNodes;
    const ctx = gain.context;
    const now = ctx.currentTime;
    const stopAt = now + 0.24;

    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, stopAt);

    try {
        oscA.stop(stopAt + 0.02);
        oscB.stop(stopAt + 0.02);
        lfo.stop(stopAt + 0.02);
    } catch {
        // no-op: nodes may already be stopped
    }

    window.setTimeout(() => {
        oscA.disconnect();
        oscB.disconnect();
        lfo.disconnect();
        lfoGain.disconnect();
        gain.disconnect();
    }, 350);

    ambientNodes = null;
};

export const getRetroMusicVolume = (): number => {
    ensureMusicVolumeLoaded();
    return musicVolume;
};

export const getRetroMasterVolume = (): number => {
    ensureMasterVolumeLoaded();
    return masterVolume;
};

export const setRetroMasterVolume = (volume: number): void => {
    ensureMasterVolumeLoaded();
    masterVolume = clamp01(volume);

    if (typeof window !== 'undefined') {
        window.localStorage.setItem(MASTER_VOLUME_STORAGE_KEY, String(masterVolume));
    }

    if (!masterGain) return;
    const ctx = masterGain.context;
    const now = ctx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(masterGain.gain.value, now);
    masterGain.gain.linearRampToValueAtTime(getTargetMasterGain(), now + 0.08);
};

export const setRetroMusicVolume = (volume: number): void => {
    ensureMusicVolumeLoaded();
    musicVolume = clamp01(volume);

    if (typeof window !== 'undefined') {
        window.localStorage.setItem(MUSIC_VOLUME_STORAGE_KEY, String(musicVolume));
    }

    if (!musicState) return;
    const ctx = musicState.gain.context;
    const now = ctx.currentTime;
    musicState.gain.gain.cancelScheduledValues(now);
    musicState.gain.gain.setValueAtTime(Math.max(0.0001, musicState.gain.gain.value), now);
    musicState.gain.gain.linearRampToValueAtTime(getTargetMusicGain(), now + 0.08);
};

export const startRetroMusic = (): void => {
    ensureMusicVolumeLoaded();

    withReadyContext((ctx, start) => {
        if (musicState) return;
        const output = getMasterGain(ctx);
        const gain = ctx.createGain();

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(getTargetMusicGain(), start + 0.75);
        gain.connect(output);

        musicState = {
            gain,
            intervalId: 0,
            nextStepTime: start + 0.1,
            step: 0,
            tempo: 90,
        };

        const scheduler = () => {
            if (!musicState) return;
            const lookAhead = 0.2;
            const stepDuration = (60 / musicState.tempo) / 4;

            while (musicState.nextStepTime < ctx.currentTime + lookAhead) {
                scheduleRetroMusicStep(
                    ctx,
                    musicState.gain,
                    musicState.nextStepTime,
                    musicState.step,
                    musicState.tempo
                );
                musicState.nextStepTime += stepDuration;
                musicState.step = (musicState.step + 1) % 32;
            }
        };

        scheduler();
        musicState.intervalId = window.setInterval(scheduler, 45);
    });
};

export const stopRetroMusic = (): void => {
    if (!musicState) return;

    const { gain, intervalId } = musicState;
    window.clearInterval(intervalId);

    const ctx = gain.context;
    const now = ctx.currentTime;
    const stopAt = now + 0.45;

    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, stopAt);

    window.setTimeout(() => {
        gain.disconnect();
    }, 520);

    musicState = null;
};
