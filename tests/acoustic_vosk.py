import json, os, sys, time, wave, audioop
from vosk import Model, KaldiRecognizer, SetLogLevel

SetLogLevel(-1)
MODEL = os.environ.get("VOSK_MODEL", r"F:/My_Projects/SEVT/speech-server/models/vosk-model-small-en-us-0.15")
model = Model(MODEL)

def load_16k(path):
    with wave.open(path, "rb") as w:
        rate, ch, width = w.getframerate(), w.getnchannels(), w.getsampwidth()
        data = w.readframes(w.getnframes())
    if width != 2:
        raise SystemExit("expected 16-bit PCM: " + path)
    if ch == 2:
        data = audioop.tomono(data, 2, 0.5, 0.5)
    if rate != 16000:
        data, _ = audioop.ratecv(data, 2, 1, rate, 16000, None)
    return data, rate

def recognize(path):
    data, src_rate = load_16k(path)
    rec = KaldiRecognizer(model, 16000)
    rec.SetWords(False)
    partials = []
    t0 = time.time()
    for i in range(0, len(data), 4000):
        chunk = data[i:i+4000]
        if rec.AcceptWaveform(chunk):
            j = json.loads(rec.Result())
            if j.get("text"):
                partials.append(j["text"])
        else:
            p = json.loads(rec.PartialResult()).get("partial", "")
            if p:
                partials.append(p)
    j = json.loads(rec.FinalResult())
    if j.get("text"):
        partials.append(j["text"])
    ms = int((time.time() - t0) * 1000)
    return {"file": os.path.basename(path), "src_rate": src_rate, "text": (j.get("text") or "").strip(), "partials": partials[-4:], "ms": ms}

if __name__ == "__main__":
    files = sys.argv[1:] or [os.path.join(os.path.dirname(__file__), "..", "DONE", "audio", f) for f in []]
    base = r"F:/My_Projects/SEVT/DONE/audio"
    if not files:
        files = [os.path.join(base, f) for f in sorted(os.listdir(base)) if f.endswith(".wav")]
    out = []
    for f in files:
        try:
            out.append(recognize(f))
            print(json.dumps(out[-1], ensure_ascii=False), flush=True)
        except Exception as e:
            print(json.dumps({"file": os.path.basename(f), "error": str(e)}), flush=True)
