// The private recording stays local. Fresh checkouts use an 11-second
// synthesized guide track, including the same duration for trim tests.
import { execFileSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';

const audio = new URL('../assets/song-excerpt.m4a', import.meta.url);
if (!existsSync(audio)) {
  const pcm = Buffer.alloc(44100 * 11 * 2);
  const notes = [220, 329.63, 440, 493.88, 293.66, 440, 554.37, 440, 196, 293.66, 392, 493.88];
  for (let i = 0; i < pcm.length / 2; i++) {
    const t = i / 44100;
    const age = t % 0.5;
    const phase = 2 * Math.PI * notes[Math.floor(t * 2) % notes.length] * age;
    const envelope = Math.min(1, age * 125, (0.5 - age) * 45) * Math.exp(-5 * age);
    pcm.writeInt16LE(Math.round(6200 * envelope * (Math.sin(phase) + 0.2 * Math.sin(phase * 2))), i * 2);
  }
  const data = execFileSync('ffmpeg', [
    '-v', 'error', '-f', 's16le', '-ar', '44100', '-ac', '1', '-i', 'pipe:0',
    '-c:a', 'aac', '-movflags', 'frag_keyframe+empty_moov', '-f', 'mp4', 'pipe:1',
  ], {input: pcm});
  writeFileSync(audio, data, {flag: 'wx'});
}
