/**
 * js/sound.js
 * 별도의 mp3 파일 없이 Web Audio API로 부드러운 효과음을 만들고,
 * 한국어 음성 읽기(TTS)로 찾은 그림의 이름을 읽어주는 모듈입니다.
 */

class SoundManager {
  constructor() {
    this.ctx = null;
    this.soundEnabled = true; // 효과음 켜짐/꺼짐
    this.ttsEnabled = true;   // 음성 읽기 켜짐/꺼짐
  }

  /**
   * 오디오 컨텍스트를 안전하게 열고 재개합니다.
   */
  ensureContext() {
    if (!this.soundEnabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * 지정한 주파수(Hz)와 길이(초)로 부드러운 음을 하나 재생합니다.
   */
  playTone({ freq, endFreq = null, duration = 0.14, delay = 0, type = 'sine', volume = 0.18 }) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** 버튼 터치 시 가벼운 "톡!" 소리 */
  playClick() {
    this.playTone({ freq: 520, endFreq: 700, duration: 0.08, type: 'triangle', volume: 0.14 });
  }

  /** 도블 정답을 찾았을 때 맑은 "딩동댕~" (연속 성공 시 음정이 조금씩 올라갑니다) */
  playMatch(combo = 1) {
    const boost = Math.min(combo - 1, 5) * 30;
    this.playTone({ freq: 523.25 + boost, duration: 0.13, delay: 0, type: 'triangle', volume: 0.2 });
    this.playTone({ freq: 659.25 + boost, duration: 0.14, delay: 0.08, type: 'triangle', volume: 0.2 });
    this.playTone({ freq: 783.99 + boost, duration: 0.25, delay: 0.16, type: 'sine', volume: 0.22 });
  }

  /** 다른 그림을 눌렀을 때 놀라지 않는 부드러운 "통~ 통~" */
  playWrong() {
    this.playTone({ freq: 300, endFreq: 240, duration: 0.12, delay: 0, type: 'sine', volume: 0.12 });
    this.playTone({ freq: 240, endFreq: 190, duration: 0.14, delay: 0.1, type: 'sine', volume: 0.11 });
  }

  /** 힌트 버튼을 눌렀을 때 반짝이는 소리 */
  playHint() {
    [523, 659, 784, 1046].forEach((freq, idx) => {
      this.playTone({ freq, duration: 0.12, delay: idx * 0.05, type: 'sine', volume: 0.14 });
    });
  }

  /** 모든 판을 끝냈을 때 축하 팡파르! */
  playWin() {
    const notes = [
      { freq: 523.25, delay: 0, duration: 0.14 },
      { freq: 659.25, delay: 0.11, duration: 0.14 },
      { freq: 783.99, delay: 0.22, duration: 0.14 },
      { freq: 1046.5, delay: 0.34, duration: 0.42 },
      { freq: 783.99, delay: 0.52, duration: 0.14 },
      { freq: 1046.5, delay: 0.66, duration: 0.55 }
    ];
    notes.forEach((n) => {
      this.playTone({ freq: n.freq, duration: n.duration, delay: n.delay, type: 'triangle', volume: 0.22 });
    });
  }

  /**
   * 한국어 음성으로 찾은 그림 이름을 또박또박 읽어줍니다.
   */
  speakKorean(text) {
    if (!this.ttsEnabled || !('speechSynthesis' in window) || !text) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'ko-KR';
      utter.rate = 0.98;
      utter.pitch = 1.08;
      utter.volume = 1;

      const voices = window.speechSynthesis.getVoices();
      const koVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('ko'));
      if (koVoice) {
        utter.voice = koVoice;
      }
      window.speechSynthesis.speak(utter);
    } catch {
      // 음성 합성이 지원되지 않는 환경에서도 게임이 멈추지 않도록 무시합니다.
    }
  }

  /** 진행 중인 음성을 멈춥니다. */
  stopSpeech() {
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // 무시
      }
    }
  }
}

export const soundManager = new SoundManager();
