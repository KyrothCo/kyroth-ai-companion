import { Quaternion, type AnimationClip } from "three";

type Beat = [number, number];
const ease = (t:number) => t*t*(3-2*t);
const performances: Record<string, Beat[]> = {
  wink: [[.16,1],[.39,1],[.72,0]],
  air_kiss: [[.32,.42],[.75,1],[1.02,.96],[1.48,0]],
  laugh: [[.32,.96],[.54,.58],[.78,1],[1,.65],[1.26,.87],[1.88,0]],
  startled: [[.18,1],[.49,.8],[1.24,0]],
  flirty: [[.55,.8],[.92,.61],[1.45,1],[2.4,0]],
  dreamy: [[.85,.94],[1.55,.81],[2.15,.96],[3.25,0]],
  default: [[.44,.98],[1.05,.86],[1.82,0]],
};

export function faceBeat(name:string, time:number) {
  const profile = name === "wink_left" ? "wink" : name === "kiss" ? "air_kiss"
    : /^(giggle|cat_nya|cheeky_fang)$/.test(name) ? "laugh"
    : /^(shocked|fierce)$/.test(name) ? "startled"
    : /^(shy|bashful|teasing|smug|seductive)$/.test(name) ? "flirty"
    : /^(sleepy|yawn|melancholy|relaxed|crying|uwu_bliss)$/.test(name) ? "dreamy" : name;
  let start = 0, value = 0;
  for (const [end, peak] of performances[profile] ?? performances.default) {
    if (time < end) return value + (peak-value)*ease(Math.max(0,time-start)/(end-start));
    start = end;
    value = peak;
  }
  return 0;
}

// Diffuse sharp IK changes over adjacent samples, leaving slow motion untouched.
export function smoothMotion(clip:AnimationClip) {
  const a = new Quaternion(), b = new Quaternion(), mid = new Quaternion();
  for (const {name, times, values} of clip.tracks) {
    if (!name.endsWith(".quaternion") || values.length !== times.length*4) continue;
    for (let pass=0; pass<120; pass++) {
      let changed = false;
      for (let j=1; j<times.length-1; j++) {
        const i = pass%2 ? times.length-1-j : j;
        const dt = times[i+1]-times[i-1];
        if (dt<=0 || dt>.16) continue;
        a.fromArray(values,4*i-4);
        b.fromArray(values,4*i+4);
        mid.fromArray(values,4*i);
        if (Math.max(mid.angleTo(a),mid.angleTo(b)) < dt*2.5) continue;
        mid.slerp(a.slerp(b,(times[i]-times[i-1])/dt),.58).normalize().toArray(values,4*i);
        changed = true;
      }
      if (!changed) break;
    }
  }
}

// Extend only discontinuous loops. Preserve the final pose for one-shot playback.
export function closeLoop(clip:AnimationClip) {
  const a = new Quaternion(), b = new Quaternion();
  let gap = 0;
  for (const t of clip.tracks) {
    if (t.name.endsWith(".quaternion")) gap = Math.max(gap,
      a.fromArray(t.values).angleTo(b.fromArray(t.values,t.values.length-4)));
  }
  if (gap < .06) return;
  const duration = Math.max(.32,gap/3);
  const steps = Math.ceil(duration*30);
  for (const t of clip.tracks) {
    const n = t.getValueSize(), last = t.values.length-n;
    const times = Array.from(t.times), values = Array.from(t.values);
    if (times.at(-1)! < clip.duration) {
      times.push(clip.duration);
      values.push(...t.values.slice(last));
    }
    for (let i=1;i<=steps;i++) {
      const u = ease(i/steps);
      times.push(clip.duration+duration*i/steps);
      if (n===4) values.push(...a.fromArray(t.values,last).slerp(b.fromArray(t.values),u).toArray());
      else for (let k=0;k<n;k++) values.push((1-u)*t.values[last+k]+u*t.values[k]);
    }
    t.times = new Float32Array(times);
    t.values = new Float32Array(values);
  }
  clip.resetDuration();
}

