<script setup lang="ts">
import { computed, useId } from 'vue';
import type { Pose } from './contracts.ts';

const props = defineProps<{ pose: Pose; elapsed: number; time: number }>();

// Each mounted cat has its own paint servers, including in multi-pose previews.
const id = useId();
const fill = (name: string) => `url(#${id}-${name})`;
const wave = (phase: number) => Math.sin(phase * 2 * Math.PI);
function ease(t: number) {
  const n = Math.max(0, Math.min(t, 1));
  return n * n * (3 - 2 * n);
}

// All motion is sampled from the host clock. Poses can be interrupted and
// rendered at different frame rates without carrying over queued animation.
const frame = computed(() => {
  const { pose, time: t, elapsed: ms } = props;
  const is = (p: Pose) => Number(pose === p);
  const at = (start: number, end: number) => ease((ms - start) / (end - start));
  const pulse = (p: Pose, start: number, peak: number, hold: number, end: number) =>
    is(p) * at(start, peak) * (1 - at(hold, end));
  const sleepy = is('sleep') * at(0, 780) + is('wake') * (1 - at(440, 1150));
  const peek = pulse('peek', 0, 250, 940, 1350);
  const guard = is('focus') * at(0, 530) + is('peek') * (1 - at(940, 1350));
  const stretch = pulse('stretch', 0, 560, 820, 1350);
  const groom = pulse('groom', 0, 420, 2350, 2800);
  const lick =
    pulse('groom', 410, 610, 2170, 2360) * (0.5 - 0.5 * Math.cos(((ms - 420) * Math.PI) / 320));
  const rub = pulse('rub', 0, 330, 800, 1250);
  const cuddle = rub * wave(ms / 800);
  const sulk = pulse('sulk', 0, 170, 780, 1100);
  const offer = pulse('offer', 0, 320, 1150, 1600);
  const jump = pulse('pounce', 180, 380, 510, 920);
  const brace = pulse('pounce', 0, 140, 180, 345) + pulse('pounce', 460, 610, 630, 905);
  const lift = is('lift') * at(0, 210) + is('land') * (1 - at(0, 110));
  const land = pulse('land', 0, 110, 128, 360) - 0.18 * pulse('land', 205, 340, 350, 550);
  const step = is('walk') * wave(ms / 650);
  const breath = wave(t / 3800);
  const nod = 35 * sleepy + 25 * guard - 18 * peek + 19 * stretch + 12 * brace;
  const lean = -9 * stretch - 12 * jump + 7 * groom - 7 * rub + 5 * cuddle;
  const turn =
    4 * sleepy +
    12 * groom -
    3 * lick -
    13 * rub -
    4 * cuddle +
    8 * sulk -
    5 * offer -
    5 * jump +
    2 * step +
    wave(t / 7300);
  const drop =
    2 +
    nod +
    2 * breath +
    6 * lick +
    3 * sulk +
    10 * rub +
    4 * jump +
    14 * land +
    7 * groom +
    4 * lift +
    2 * offer -
    4 * Math.abs(step);
  const squash = 1 - 0.32 * sleepy - 0.21 * guard - 0.1 * brace - 0.16 * land + 0.12 * lift;
  const swish = wave(t / 2460) * (1 - 0.8 * sleepy - 0.6 * guard) + wave(ms / 620) * sulk;
  const twitch = Math.max(0, wave(t / 5700)) ** 48;
  const blink = (1 - is('wake')) * Math.max(0, wave((t - 620) / 4280)) ** 83;
  const smile = Math.max(rub, stretch, groom);
  const eyes = (1 - blink) * (1 - smile) * (1 - 0.48 * sulk) * (1 - 0.58 * (guard - peek));
  const leftEye = is('wake') ? at(180, 570) : 1 - at(0, 550) * is('sleep');
  const rightEye = is('wake') ? at(615, 1050) : 1 - at(70, 560) * is('sleep');

  const paws = [-1, 1].map((side) => {
    const right = Number(side === 1);
    const swipe = right * (offer + groom);
    const shoulder = 107 + side * 21;
    const x =
      shoulder +
      side * (4 + 8 * lift + 3 * land) -
      18 * stretch -
      (right ? 18 : 46) * jump +
      6 * step * side +
      right * (36 * offer - 12 * groom);
    const y =
      178 +
      4 * lift -
      12 * Math.max(0, step * side) -
      (right ? 2 : 9) * jump -
      right * (66 * offer + 49 * groom - 6 * lick) +
      3 * (sleepy + guard);
    const elbow = shoulder + right * (22 * groom + 27 * offer) - 16 * jump;
    const origin = 123 + nod * 0.67 + land * 12;
    const bend = 154 + 18 * swipe;
    const wrist = y - 6 + swipe * 9;
    // Split the quadratic at its midpoint. During a wash or a wave, only
    // the half beyond the elbow comes in front of the muzzle.
    const midX = (shoulder + 2 * elbow + x) / 4;
    const midY = (origin + 2 * bend + wrist) / 4;
    const direction = (Math.atan2(shoulder - x, wrist - origin) * 180) / Math.PI;
    return {
      side,
      x,
      y,
      leg: `M${shoulder} ${origin} Q${elbow} ${bend} ${x} ${wrist}`,
      forearm:
        swipe > 0.6
          ? `M${midX} ${midY} Q${(elbow + x) / 2} ${(bend + wrist) / 2} ${x} ${wrist}`
          : '',
      stripe:
        swipe < 0.25 ? `translate(${midX} ${midY}) rotate(${direction}) scale(${side} 1)` : '',
      tilt:
        side * (9 * lift + 4) -
        9 * jump +
        right * (14 * offer + 15 * groom + 12 * offer * wave(ms / 620)),
      pads: offer * right > 0.55 || lift > 0.68,
    };
  });
  return {
    cat: `translate(${lift * wave(ms / 1120) * 2} ${-6 * lift - 5 * jump})`,
    head: `translate(${lean} ${drop}) rotate(${turn} 104 92)`,
    torso: `translate(0 183) scale(1 ${squash}) translate(0 -183)`,
    tail: `translate(173 165) rotate(${5 * swish + 8 * jump}) scale(1 ${1 - 0.35 * sleepy - 0.2 * guard}) translate(-173 -165)`,
    ears: [-4 * twitch - 19 * sulk - 10 * sleepy, 8 * twitch + 20 * sulk + 8 * sleepy],
    pupils: `translate(${1.4 * wave(t / 7100) - 3 * jump + 2 * sulk} ${3 * jump + guard - peek})`,
    eyes: [eyes * leftEye, eyes * rightEye].map((level, i) => {
      // The lids cover the iris rather than compress the eyeball.
      const top = 4 - level * 18;
      const bottom = 4 + level * 10;
      const angle = (i ? -5 : 5) * sulk;
      const edge = 4 - level * 4;
      const arc = 4.8 * level;
      return {
        closed: level < 0.2,
        brow: `scale(${i ? -1 : 1} 1) translate(0 ${8 * sulk - 3 * lift}) rotate(${sulk * 32} 0 -23)`,
        shape: `M-11.4 ${edge}C-11.4 ${top - arc - angle} 11.4 ${top - arc + angle} 11.4 ${edge}C11.4 ${bottom + arc} -11.4 ${bottom + arc} -11.4 ${edge}Z`,
      };
    }),
    surprise: lift > 0.5,
    grumpy: sulk > 0.4,
    happy: smile > 0.4,
    cheeks: 0.45 + rub * 0.5 + sulk * 0.25,
    lick,
    paws,
    heels: `translate(${step * 3} ${-6 * Math.max(0, -step)})`,
  };
});
</script>

<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 240 200"
    width="100%"
    height="100%"
    stroke="#65351f"
    stroke-width="4"
    stroke-linejoin="round"
    stroke-linecap="round"
  >
    <defs>
      <radialGradient :id="id + '-coat'" cx="40%" cy="31%" r="71%">
        <stop stop-color="#ffca69" />
        <stop offset=".67" stop-color="#ffae48" />
        <stop offset="1" stop-color="#eb752a" />
      </radialGradient>
      <linearGradient :id="id + '-body'" x1="0%" y1="0%" x2="32%" y2="100%">
        <stop stop-color="#ea6b25" />
        <stop offset=".52" stop-color="#ffb04a" />
        <stop offset="1" stop-color="#f78932" />
      </linearGradient>
      <linearGradient
        :id="id + '-arm'"
        gradientUnits="userSpaceOnUse"
        x1="0"
        x2="0"
        y1="127"
        y2="176"
      >
        <stop stop-color="#ed8735" />
        <stop offset=".55" stop-color="#ffae49" />
        <stop offset="1" stop-color="#ffc568" />
      </linearGradient>
      <linearGradient :id="id + '-milk'" x1="0%" y1="0%" x2="18%" y2="100%">
        <stop stop-color="#fffdf0" />
        <stop offset=".75" stop-color="#fff5d7" />
        <stop offset="1" stop-color="#ffdfac" />
      </linearGradient>
      <linearGradient :id="id + '-eye'" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop stop-color="#281b22" />
        <stop offset=".62" stop-color="#422521" />
        <stop offset="1" stop-color="#a65220" />
      </linearGradient>
      <linearGradient :id="id + '-ear'" x1="0%" y1="0%" x2="90%" y2="100%">
        <stop stop-color="#f07663" />
        <stop offset="1" stop-color="#ffb29a" />
      </linearGradient>
    </defs>
    <g :transform="frame.cat">
      <!-- Curled brush, with markings painted along its bend. -->
      <g :transform="frame.tail">
        <path
          data-edge
          :fill="fill('body')"
          d="M150 154C185 164 205 153 194 130C182 106 211 91 222 113C245 162 208 198 147 182Z"
        />
        <path
          fill="#ce5f26"
          stroke="none"
          d="M193 155Q207 151 224 158L219 166Q212 158 189 161ZM199 140Q211 133 226 137L226 146Q213 141 198 146Z"
        />
        <path
          :fill="fill('milk')"
          stroke="none"
          d="M196 129C183 106 209 94 220 114L222 119Q216 117 210 122L211 118Q202 119 196 129Z"
        />
      </g>
      <!-- Haunch, bib and back feet -->
      <g :transform="frame.torso">
        <path
          data-edge
          :fill="fill('body')"
          d="M77 92Q53 119 55 158C56 182 89 187 123 184C159 187 191 182 191 156C191 128 168 106 148 93Z"
        />
        <path
          fill="#d96727"
          stroke="none"
          d="M159 144Q173 132 181 131L185 138Q175 136 159 144ZM167 157Q181 146 188 147L189 157Q180 153 167 157Z"
        />
        <path
          :fill="fill('milk')"
          stroke="none"
          d="M75 118Q65 142 82 162L79 153Q92 187 124 182Q143 165 139 132Z"
        />
        <path fill="none" stroke="#b95523" stroke-width="3.5" d="M145 157Q155 139 171 148" />
      </g>
      <g :transform="frame.heels" :fill="fill('milk')">
        <path data-edge d="M148 183C144 165 173 158 178 176Q182 187 163 188Q149 188 148 183Z" />
        <path data-edge d="M55 160C40 162 41 181 56 182Q74 184 76 176Q73 164 55 160Z" />
        <path
          fill="none"
          stroke="#c28a5b"
          stroke-width="2.5"
          d="M168 186Q169 181 166 179M54 180Q51 175 54 172"
        />
      </g>
      <!-- Curves join the shoulders to the moving paws, behind the chin. -->
      <g v-for="paw in frame.paws" :key="paw.side" fill="none">
        <path data-edge :d="paw.leg" stroke-width="32" />
        <path :d="paw.leg" :stroke="fill('arm')" stroke-width="25" />
        <path
          v-if="paw.stripe"
          :transform="paw.stripe"
          fill="#df6e29"
          stroke="none"
          d="M12 -1Q6 -2 -1 2Q6 2 12 6Z"
        />
      </g>
      <g :transform="frame.head">
        <!-- Ear bases sit behind the head and pivot separately. -->
        <g
          v-for="(angle, i) in frame.ears"
          :key="i"
          :transform="`${i ? 'translate(209 0) scale(-1 1)' : ''} rotate(${i ? -angle : angle} 59 59)`"
        >
          <path data-edge :fill="fill('coat')" d="M43 79Q30 51 38 17C43 1 69 21 88 40L77 79Z" />
          <path fill="none" stroke="#ffe5a2" stroke-width="2.4" d="M41 22Q43 11 53 16" />
          <path
            :fill="fill('ear')"
            stroke="#ad4d29"
            stroke-width="2.6"
            d="M47 62Q40 36 46 22Q53 19 77 43Z"
          />
          <path fill="none" stroke="#ffd7b8" stroke-width="2.5" d="M49 26L48 30" />
          <path fill="#fff0c8" stroke="none" d="M47 65L43 42L51 46L48 35L60 44L62 37L70 50Z" />
        </g>
        <!-- Head contour, temple markings and soft cheek fringe -->
        <path
          data-edge
          :fill="fill('coat')"
          d="M36 80Q39 43 91 36L86 29Q95 28 103 33L102 26Q112 28 117 35Q165 39 173 80L179 78L175 90L182 92L175 103L179 107Q165 138 104 138Q48 138 31 109L35 106L26 96L33 92L28 82Z"
        />
        <path fill="none" stroke="#ffe192" stroke-width="2.8" d="M49 59Q53 53 62 49" />
        <g fill="#d96226" stroke="none">
          <path d="M90 38C98 52 93 64 102 66C112 63 106 49 116 37Q101 34 90 38Z" />
          <path d="M67 45Q79 47 84 60Q88 47 80 40ZM123 38Q115 45 120 59Q126 47 139 42Z" />
          <path
            d="M38 78Q48 73 58 73Q47 67 41 69ZM36 92Q48 93 57 88L37 85ZM169 74Q158 69 146 72L171 81ZM171 85L149 90Q162 94 172 93Z"
          />
        </g>
        <path
          :fill="fill('milk')"
          stroke="none"
          d="M34 109Q47 95 67 104C81 111 84 89 100 89C116 89 120 109 134 105Q158 98 174 109Q157 136 104 136Q52 136 34 109Z"
        />
        <g :opacity="frame.cheeks" stroke="none" fill="#ff8078">
          <ellipse cx="55" cy="103" rx="12" ry="6" />
          <ellipse cx="148" cy="103" rx="12" ry="6" />
        </g>
        <!-- Readable eyes with independent lids for the half-awake beat -->
        <g v-for="(eye, i) in frame.eyes" :key="i" :transform="`translate(${i ? 132 : 70} 85)`">
          <path
            fill="#ffecad"
            stroke="none"
            d="M-9 -21C-14 -26 1 -30 4 -26C7 -22 -5 -20 -9 -21Z"
            :transform="eye.brow"
          />
          <g v-if="!eye.closed">
            <clipPath :id="id + '-lid' + i"><path :d="eye.shape" /></clipPath>
            <path :fill="fill('eye')" stroke="#372020" stroke-width="2.8" :d="eye.shape" />
            <g stroke="none" :clip-path="fill('lid' + i)">
              <g :transform="frame.pupils">
                <ellipse rx="8" ry="11.7" cy="-1" fill="#271a1d" />
                <ellipse cx="-4.1" cy="-6.5" rx="4.3" ry="4.6" fill="white" />
                <circle cx="4.1" cy="1.5" r="2.1" fill="#fffbe8" />
                <path d="M-5 9Q1 12 7 7Q4 15 -5 9" fill="#ffc66f" />
              </g>
            </g>
          </g>
          <path
            v-else
            fill="none"
            stroke="#49251d"
            stroke-width="4.7"
            :d="frame.happy ? 'M-11 5Q0 -9 11 5' : 'M-11 1Q0 10 11 1'"
          />
        </g>
        <path
          v-if="frame.lick > 0.1"
          fill="#f48583"
          stroke-width="2.5"
          :d="`M96 108C95 ${109 + 17 * frame.lick} 112 ${112 + 14 * frame.lick} 110 107Z`"
        />
        <path v-else-if="frame.grumpy" d="M93 109Q101 104 109 109" stroke-width="3" fill="none" />
        <ellipse
          v-else-if="frame.surprise"
          cx="101"
          cy="110"
          rx="4.3"
          ry="5"
          fill="#904032"
          stroke-width="2.5"
        />
        <path
          v-else
          fill="none"
          stroke-width="3.2"
          d="M101 101V105M91 106Q96 112 101 105Q106 112 111 106"
        />
        <path
          fill="#f08576"
          stroke="#783722"
          stroke-width="2.8"
          d="M95 96C96 93 106 93 107 96Q107 99 101 102Q95 99 95 96Z"
        />
        <ellipse cx="99" cy="96.5" rx="1.8" ry="1" fill="#ffcab2" stroke="none" />
        <g
          v-for="side in [-1, 1]"
          :key="side"
          :transform="side === 1 ? 'translate(204 0) scale(-1 1)' : undefined"
        >
          <g stroke="none" fill="#cc8452">
            <circle cx="73" cy="111" r="1.5" />
            <circle cx="80" cy="114" r="1.4" />
            <circle cx="72" cy="117" r="1.3" />
          </g>
          <path
            data-edge
            stroke="#7c4326"
            stroke-width="2.8"
            fill="none"
            d="M53 109Q32 104 15 107M54 116Q37 116 22 123"
          />
        </g>
      </g>
      <template v-for="paw in frame.paws" :key="paw.side">
        <g v-if="paw.forearm" fill="none">
          <path data-edge :d="paw.forearm" stroke-width="32" />
          <path :d="paw.forearm" :stroke="fill('arm')" stroke-width="25" />
        </g>
      </template>
      <g
        v-for="paw in frame.paws"
        :key="paw.side"
        :transform="`translate(${paw.x} ${paw.y}) rotate(${paw.tilt})`"
      >
        <g v-if="paw.pads">
          <path
            data-edge
            :fill="fill('milk')"
            d="M-16 0C-20 -10 -12 -15 -7 -13Q0 -22 7 -13C15 -15 21 -6 16 3C14 18 -12 19 -16 0Z"
          />
          <g fill="#f48978" stroke="none">
            <path d="M-8 6C-9 2 -5 2 -4 -1Q0 -7 4 -1C6 2 10 3 8 6Q5 9 0 7Q-6 10 -8 6Z" />
            <ellipse cx="-9.5" cy="-5" rx="3.1" ry="3.8" transform="rotate(-16 -9 -5)" />
            <ellipse cy="-9" rx="3.2" ry="4" />
            <ellipse cx="9.5" cy="-5" rx="3.1" ry="3.8" transform="rotate(16 9 -5)" />
          </g>
        </g>
        <g v-else>
          <path
            data-edge
            :fill="fill('milk')"
            d="M-16 2C-17 -14 14 -15 16 0Q20 13 0 12Q-18 13 -16 2Z"
          />
          <path stroke="#b57b53" stroke-width="2.4" fill="none" d="M-6 10Q-7 6 -5 4M5 10Q4 6 6 4" />
        </g>
      </g>
    </g>
  </svg>
</template>
