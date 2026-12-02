"""
Offline evaluation for the tactical (video) pipeline.

Usage (from anywhere):
    python backend/evaluate.py <input_video> [ground_truth.csv]

<input_video> must be the RAW footage, not outputs/processed_tactical_*.mp4
(the processed video already has boxes and the HUD burned into it).

Ground truth
------------
Accuracy / precision / recall / FPR and the confusion matrix are only
computed when a hand-labelled ground-truth CSV is supplied:

    frame,loitering
    2,0
    4,1
    ...

`frame` is the 1-based frame index in the input video, `loitering` is 1 if a
human annotator judged that a subject is loitering in the restricted zone in
that frame. Frames not listed in the CSV are ignored.

Without ground truth the script only reports quantities it can actually
measure (detection counts, track statistics, throughput). It never prints
classification metrics it cannot compute.

MOTA is not reported: it needs box-level ground truth (e.g. MOTChallenge
format), which this project does not have.
"""
import csv
import os
import sys
import time

import cv2
import numpy as np
from ultralytics import YOLO

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from src.loitering import LoiteringEngine  # noqa: E402
from model_path import resolve_model_path  # noqa: E402

FRAME_SKIP = 2
FRAME_SIZE = (640, 360)          # must match main.py
OUT_DIR    = os.path.join(HERE, "outputs")


def load_ground_truth(path):
    gt = {}
    with open(path, newline="") as f:
        for row in csv.DictReader(f):
            gt[int(row["frame"])] = int(row["loitering"]) > 0
    return gt


def save_confusion_matrix(tp, fn, fp, tn, path):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    cm = np.array([[tp, fn], [fp, tn]], dtype=int)
    fig, ax = plt.subplots()
    im = ax.imshow(cm, cmap="Blues")
    plt.colorbar(im, ax=ax)
    ax.set_title("Loitering detection — confusion matrix")
    ax.set_xlabel("Predicted")
    ax.set_ylabel("Actual")
    ax.set_xticks([0, 1]); ax.set_xticklabels(["Pos", "Neg"])
    ax.set_yticks([0, 1]); ax.set_yticklabels(["Pos", "Neg"])
    for i in range(2):
        for j in range(2):
            ax.text(j, i, cm[i, j], ha="center", va="center",
                    color="white" if cm[i, j] > cm.max() / 2 else "black")
    plt.tight_layout()
    plt.savefig(path)
    plt.close(fig)


def main(argv):
    if len(argv) < 2:
        print(__doc__)
        return 1

    video_path = argv[1]
    gt_path    = argv[2] if len(argv) > 2 else None

    if "processed_tactical" in os.path.basename(video_path):
        print("Refusing to evaluate on a processed output video; pass the raw input footage.")
        return 1

    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        print(f"Cannot open video: {video_path}")
        return 1

    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    w   = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    h   = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))

    model  = YOLO(resolve_model_path())
    engine = LoiteringEngine(dist_thresh=50, time_thresh=10)
    engine.set_fps(fps)
    engine.set_intrusion_zone(*FRAME_SIZE)

    predictions      = {}   # frame_idx -> bool (any loiterer)
    detection_counts = []
    all_ids          = set()
    prev_ids         = set()
    fragment_events  = 0    # heuristic: a track vanishes while a brand-new ID appears

    frame_idx      = 0
    processed      = 0
    infer_seconds  = 0.0

    while True:
        ret, frame = cap.read()
        if not ret:
            break
        frame_idx += 1
        if frame_idx % FRAME_SKIP != 0:
            continue

        frame = cv2.resize(frame, FRAME_SIZE)
        t0 = time.perf_counter()
        results = model.track(
            frame, persist=True, tracker=os.path.join(HERE, "bytetrack.yaml"),
            conf=0.35, iou=0.5, classes=[0, 2, 3, 5, 7], verbose=False,
        )
        infer_seconds += time.perf_counter() - t0
        processed += 1

        loitering_data = []
        current_ids    = set()
        boxes = results[0].boxes if results else None
        if boxes is not None and len(boxes) > 0:
            loitering_data, _ = engine.update(boxes, frame_idx)
            if boxes.id is not None:
                current_ids = {int(t.item()) for t in boxes.id}
        detection_counts.append(0 if boxes is None else len(boxes))

        new_ids = current_ids - all_ids
        vanished = prev_ids - current_ids
        fragment_events += min(len(vanished), len(new_ids))
        all_ids |= current_ids
        prev_ids = current_ids

        predictions[frame_idx] = len(loitering_data) > 0

    cap.release()

    if processed == 0:
        print("No frames processed.")
        return 1

    det = np.array(detection_counts, dtype=float)
    print("\n===== MEASURED (no ground truth needed) =====")
    print(f"Input video:            {video_path} ({w}x{h} @ {fps:.2f} fps)")
    print(f"Frames processed:       {processed} (every {FRAME_SKIP}nd of {frame_idx})")
    print(f"Detections / frame:     mean {det.mean():.2f}, max {int(det.max())}")
    print(f"Unique track IDs:       {len(all_ids)}")
    print(f"Track fragmentation*:   {fragment_events}")
    print(f"Frames with loitering:  {sum(predictions.values())}")
    print(f"Inference time:         {infer_seconds / processed * 1000:.1f} ms/frame")
    print("* heuristic count of a track disappearing while a new ID appears; "
          "not a true ID-switch count.")

    if not gt_path:
        print("\nNo ground-truth CSV given: accuracy / precision / recall / confusion "
              "matrix not computed.")
        return 0

    gt = load_ground_truth(gt_path)
    tp = fp = fn = tn = 0
    matched = 0
    for f, actual in gt.items():
        if f not in predictions:
            continue   # skipped frame or out of range
        matched += 1
        pred = predictions[f]
        if pred and actual:       tp += 1
        elif pred and not actual: fp += 1
        elif actual:              fn += 1
        else:                     tn += 1

    if matched == 0:
        print("\nGround truth has no frames that overlap processed frames "
              f"(only every {FRAME_SKIP}nd frame is processed).")
        return 1

    def ratio(a, b):
        return a / b if b else float("nan")

    print(f"\n===== AGAINST GROUND TRUTH ({matched} labelled frames) =====")
    print(f"TP {tp}  FN {fn}  FP {fp}  TN {tn}")
    print(f"Accuracy:   {ratio(tp + tn, matched):.4f}")
    print(f"Precision:  {ratio(tp, tp + fp):.4f}")
    print(f"Recall/TPR: {ratio(tp, tp + fn):.4f}")
    print(f"FPR:        {ratio(fp, fp + tn):.4f}")
    if min(tp + fn, fp + tn) < 10:
        print("Warning: fewer than 10 positive or negative labelled frames; "
              "these numbers have very high variance.")

    os.makedirs(OUT_DIR, exist_ok=True)
    cm_path = os.path.join(OUT_DIR, "confusion_matrix.png")
    save_confusion_matrix(tp, fn, fp, tn, cm_path)
    print(f"Confusion matrix saved to {cm_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
