#!/usr/bin/env python3
"""Align known lyrics locally in two audio windows; report stability, not accuracy.

Qwen's monotonic timestamp repair is audited separately. Repaired, zero-length,
edge-clipped or unstable units remain review items instead of fabricated times.
"""
import argparse
import json
import os
from pathlib import Path
import subprocess
import time


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--audio', required=True)
    parser.add_argument('--input', required=True)
    parser.add_argument('--output', required=True)
    parser.add_argument('--model', default='Qwen/Qwen3-ForcedAligner-0.6B')
    parser.add_argument('--device', default='auto')
    parser.add_argument('--refine', action='store_true')
    args = parser.parse_args()
    os.environ.setdefault('TOKENIZERS_PARALLELISM', 'false')
    import numpy as np
    import torch
    from qwen_asr import Qwen3ForcedAligner

    request = json.loads(Path(args.input).read_text())
    audio = request.get('audio', {})
    audio_start = audio.get('start', 0)
    source_start = audio.get('sourceStart', 0)
    audio_end = min(request['duration'], audio_start + audio.get('duration', request['duration']))
    pcm = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', args.audio,
                                  '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'])
    signal = np.frombuffer(pcm, dtype=np.float32)
    device = args.device
    if device == 'auto':
        device = 'mps' if torch.backends.mps.is_available() else 'cpu'
    torch.set_num_threads(min(6, os.cpu_count() or 1))
    print(json.dumps({'message': '加载本地歌词对齐模型', 'device': device}, ensure_ascii=False), flush=True)
    model = Qwen3ForcedAligner.from_pretrained(args.model, dtype=torch.float32,
        device_map=device, attn_implementation='eager', local_files_only=True)
    repairs = []
    original_parse = model.aligner_processor.parse_timestamp

    def audited_parse(words, timestamps):
        raw = timestamps.tolist()
        parsed = original_parse(words, timestamps)
        repairs.append([raw[i*2] != p['start_time'] or raw[i*2+1] != p['end_time']
                        for i, p in enumerate(parsed)])
        return parsed

    model.aligner_processor.parse_timestamp = audited_parse
    result = {'version': 1, 'model': args.model, 'device': device, 'lines': []}
    started = time.monotonic()
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    for index, line in enumerate(request['lines']):
        passes = []
        jobs = [(line, lead, tail, 'window') for lead, tail in
                ([(.3, .28), (.42, .32)] if args.refine else [(.65, .45), (.15, .12)])]
        if args.refine and line.get('context'):
            jobs += [(line['context'], lead, tail, 'context') for lead, tail in [(.3, .3), (.05, .1), (.65, .45)]]
        for scope, lead, tail, kind in jobs:
            begin = max(audio_start, scope['start'] - lead)
            end = min(audio_end, scope['end'] + tail)
            left = round((begin - audio_start + source_start) * 16000)
            right = round((end - audio_start + source_start) * 16000)
            if left < 0 or right > len(signal) + 1 or right <= left:
                raise ValueError(f"{line['id']} 超出音频范围，无法对齐")
            repairs.clear()
            aligned = model.align(audio=(signal[left:right], 16000),
                                  text=scope['text'], language='Chinese')[0]
            units = [{'text': word.text, 'start': round(begin + word.start_time, 3),
                      'end': round(begin + word.end_time, 3), 'repaired': repairs[0][i]}
                     for i, word in enumerate(aligned)]
            if kind == 'context':
                # Match characters, not word indexes (Latin words can contain
                # several characters); refuse unexpected tokenisation.
                cursor = 0
                selected = []
                target_text = ''.join(c for c in line['text'] if c.isalnum())
                for unit in units:
                    stop = cursor + len(unit['text'])
                    if cursor >= scope['offset'] and stop <= scope['offset'] + len(target_text):
                        selected.append(unit)
                    cursor = stop
                if ''.join(w['text'] for w in selected) != target_text:
                    raise ValueError(f"{line['id']} 上下文字符范围不一致")
                units = selected
            passes.append({'start': begin, 'end': end, 'kind': kind, 'words': units})
        result['lines'].append({'id': line['id'], 'text': line['text'], 'passes': passes})
        # Partial output is useful after an interruption; the caller accepts only
        # complete, validated reports and keeps the original preview on failure.
        output.with_suffix('.partial.json').write_text(json.dumps(result, ensure_ascii=False, indent=2))
        print(json.dumps({'message': f"逐词对齐 {index+1}/{len(request['lines'])} 句", 'id': line['id']}, ensure_ascii=False), flush=True)
    result['elapsedSeconds'] = round(time.monotonic() - started, 2)
    temporary = output.with_suffix('.tmp')
    temporary.write_text(json.dumps(result, ensure_ascii=False, indent=2))
    temporary.replace(output)
    output.with_suffix('.partial.json').unlink(missing_ok=True)


if __name__ == '__main__':
    main()
