"""Packs the PyTorch checkpoint for the browser: 8-bit weights, one scale per row.

python export.py <checkpoint.pt> <words, most common first.txt> <output folder>

core.bin   the LSTM, the output layer and the most common words
rare-*.bin every other word, 304 bytes each, fetched one at a time when a passage needs it
words.txt  the vocabulary (it can be passed back in as the word list), one word a line, in the same order as the rows
"""
import sys
from pathlib import Path
import numpy as np, torch

CORE, FILES = 12000, 2
ck = torch.load(sys.argv[1], map_location="cpu", weights_only=False)
sd = {k: v.numpy().astype("<f4") for k, v in ck["model_state_dict"].items()}
out = Path(sys.argv[3]); out.mkdir(parents=True, exist_ok=True)


def pack(m):
    s = np.abs(m).max(1) / 127
    s[s == 0] = 1
    return np.rint(m / s[:, None]).astype("i1"), s.astype("<f4")


blob = b""
for n in range(ck["num_layers"]):
    # Input and state weights side by side, so a gate is one row times one vector
    q, s = pack(np.hstack([sd[f"lstm.weight_ih_l{n}"], sd[f"lstm.weight_hh_l{n}"]]))
    blob += s.tobytes() + (sd[f"lstm.bias_ih_l{n}"] + sd[f"lstm.bias_hh_l{n}"]).tobytes() + q.tobytes()
q, s = pack(sd["fc.weight"])
blob += s.tobytes() + sd["fc.bias"].tobytes() + q.tobytes()

w2 = ck["word2idx"]
first = ["<PAD>", "<UNK>"]
common = [w for w in Path(sys.argv[2]).read_text(encoding="utf-8").split("\n") if w in w2 and w not in first]
words = first + common + sorted(set(w2) - set(common) - set(first))
assert len(words) == ck["vocab_size"] == len(set(words)) and not any("\n" in w for w in words)
q, s = pack(sd["embedding.weight"][[w2[w] for w in words]])
rows = np.hstack([s[:, None].view("i1"), q]).tobytes()
size = 4 + ck["embedding_dim"]
(out / "core.bin").write_bytes(blob + rows[:CORE * size])
rare = len(words) - CORE
per = -(-rare // FILES)
for f in range(FILES):
    (out / f"rare-{f}.bin").write_bytes(rows[(CORE + f * per) * size:(CORE + (f + 1) * per) * size])
(out / "words.txt").write_text("\n".join(words), encoding="utf-8", newline="\n")
print(dict(core=CORE, per=per, vocab=len(words)), {p.name: p.stat().st_size for p in out.iterdir()})
