// synthEngine.ts
// Turns the right hand into a chord controller:
//   pinch (thumb tip touches index tip) = sound on      fist (or hand gone) = sound off
//   hand height = which chord of the scale (7 zones, highest hand = highest chord)
//
// Pure logic, no audio and no camera, so it is easy to test.

import { SYNTH } from "./config";

export interface SynthSample {
  side: string;
  gesture: string;
  confidence: number;
  /** Height of the palm in the picture: 0 = top edge, 1 = bottom edge. */
  y: number;
  /** How open the pinch is: thumb-to-index distance divided by the size of the hand (see pinchRatio). */
  pinch: number;
}

interface Point {
  x: number;
  y: number;
}

/**
 * Thumb tip to index tip distance, measured in "palm lengths" (wrist to middle knuckle), so it does
 * not depend on how far the hand is from the camera. About 0.1 or less is a firm pinch; an open hand is 0.8+.
 * `aspect` is video width / height, because picture coordinates are squeezed differently in x and y.
 */
export function pinchRatio(landmarks: Point[], aspect = 4 / 3): number {
  const [wrist, thumbTip, indexTip, middleKnuckle] = [landmarks[0], landmarks[4], landmarks[8], landmarks[9]];
  if (!wrist || !thumbTip || !indexTip || !middleKnuckle) return Infinity;
  const dist = (a: Point, b: Point) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
  const palm = dist(wrist, middleKnuckle);
  return palm > 0 ? dist(thumbTip, indexTip) / palm : Infinity;
}

export class SynthEngine {
  private degree: number | null = null;
  /** Frames in a row with the pinch held (used to start the sound). */
  private palmFrames = 0;
  /** Pinch state with its own hysteresis: closes below pinchOn, opens again above pinchOff. */
  private pinched = false;
  private missing = 0;

  /** `onChange` gets the chord degree (0..6) when it starts or changes, or null when the sound stops. */
  constructor(private onChange: (degree: number | null) => void) {}

  get current(): number | null {
    return this.degree;
  }

  /** Stops the sound (used when switching instrument). */
  reset(): void {
    this.pinched = false;
    this.palmFrames = 0;
    this.missing = 0;
    this.set(null);
  }

  private set(degree: number | null): void {
    if (degree === this.degree) return;
    this.degree = degree;
    this.onChange(degree);
  }

  /** Where the hand is, from 0 (lowest) to 1 (highest). */
  private height(y: number): number {
    const span = SYNTH.yBottom - SYNTH.yTop;
    return Math.min(1, Math.max(0, (SYNTH.yBottom - y) / span));
  }

  update(samples: SynthSample[]): void {
    const hand = samples.find((s) => s.side === SYNTH.hand);
    const usable = hand && hand.confidence >= SYNTH.minConfidence;

    if (usable && hand.gesture === SYNTH.offGesture) {
      // A fist is a deliberate "stop", so it acts at once.
      this.pinched = false;
      this.palmFrames = 0;
      this.missing = 0;
      this.set(null);
      return;
    }

    if (usable) {
      if (!this.pinched && hand.pinch < SYNTH.pinchOn) this.pinched = true;
      else if (this.pinched && hand.pinch > SYNTH.pinchOff) this.pinched = false;
    } else {
      this.pinched = false;
    }

    if (!usable || !this.pinched) {
      this.palmFrames = 0;
      // Allow a frame or two of misreading before the sound stops.
      if (++this.missing >= SYNTH.releaseFrames) this.set(null);
      return;
    }
    this.missing = 0;
    this.palmFrames++;

    const h = this.height(hand.y);
    const zones = SYNTH.zones;
    const zone = Math.min(zones - 1, Math.floor(h * zones));

    if (this.degree !== null) {
      // Already sounding: only move to another chord once the hand is clearly inside its zone.
      const low = this.degree / zones - SYNTH.hysteresis / zones;
      const high = (this.degree + 1) / zones + SYNTH.hysteresis / zones;
      if (h >= low && h <= high) return;
    }

    // Starting the sound needs a short run of pinch frames (the chord is the one under the latest frame).
    // Changing chord while sounding happens at once, but only after crossing the hysteresis margin above.
    if (this.degree === null && this.palmFrames < SYNTH.confirmFrames) return;
    this.set(zone);
  }
}
