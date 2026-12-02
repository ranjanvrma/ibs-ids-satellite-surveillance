from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import shutil, os, tempfile, threading, uuid, glob, time
import cv2, imageio
from ultralytics import YOLO

from src.change_detection import SatelliteChangeDetector
from src.loitering import LoiteringEngine
from src.risk_scoring import RiskFusionEngine
from model_path import resolve_model_path

HERE        = os.path.dirname(os.path.abspath(__file__))
DATA_DIR    = os.path.abspath(os.path.join(HERE, "..", "data"))
SAT_IM1     = os.path.join(DATA_DIR, "satellite", "im1")
SAT_IM2     = os.path.join(DATA_DIR, "satellite", "im2")
OUTPUTS_DIR = os.path.join(HERE, "outputs")
CHANGE_DIR  = os.path.join(OUTPUTS_DIR, "change_maps")

FRAME_SIZE  = (640, 360)          # every frame is resized to this before detection
FRAME_SKIP  = 2
VIDEO_TTL_S = 60 * 60             # processed videos older than this are deleted

os.makedirs(CHANGE_DIR, exist_ok=True)
os.makedirs(DATA_DIR, exist_ok=True)

app = FastAPI(title="IBS IDS AI Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get(
        "IBS_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(","),
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

app.mount("/outputs", StaticFiles(directory=OUTPUTS_DIR), name="outputs")
app.mount("/data",    StaticFiles(directory=DATA_DIR),    name="data")

sat_detector = SatelliteChangeDetector(output_dir=CHANGE_DIR)
MODEL_PATH   = resolve_model_path()

# Latest satellite result. Each video analysis reads a snapshot of it to apply
# the strategic multiplier; nothing else is shared between requests.
_sat_lock    = threading.Lock()
_sat_context = {"ssim_score": 1.0, "changes": 0}


def _list_maps():
    if not os.path.isdir(SAT_IM1):
        return []
    return sorted(f for f in os.listdir(SAT_IM1) if f.lower().endswith(".png"))


def _cleanup_old_videos():
    cutoff = time.time() - VIDEO_TTL_S
    for path in glob.glob(os.path.join(OUTPUTS_DIR, "processed_tactical_*.mp4")):
        try:
            if os.path.getmtime(path) < cutoff:
                os.remove(path)
        except OSError:
            pass


@app.get("/")
def root():
    return {"message": "IBS IDS Backend Running"}


@app.get("/satellite-maps")
def get_maps():
    return {"maps": _list_maps()}


# Plain `def` endpoints run in FastAPI's thread pool, so CPU-heavy work does
# not block the event loop (and other requests) while it runs.
@app.post("/analyze-satellite")
def analyze_satellite(filename: str):
    # Only accept a bare filename that is actually one of the listed maps.
    if os.path.basename(filename) != filename or filename not in _list_maps():
        raise HTTPException(status_code=404, detail="Image pair not found")

    im1_path = os.path.join(SAT_IM1, filename)
    im2_path = os.path.join(SAT_IM2, filename)
    if not os.path.exists(im2_path):
        raise HTTPException(status_code=404, detail="Image pair not found")

    score, changes = sat_detector.analyze(im1_path, im2_path)
    with _sat_lock:
        _sat_context["ssim_score"] = score
        _sat_context["changes"]    = changes

    diff_url  = None
    diff_path = os.path.join(CHANGE_DIR, f"diff_{filename}")
    if changes > 0 and os.path.exists(diff_path):
        diff_url = f"/outputs/change_maps/diff_{filename}"

    return {
        "similarity_score": round(float(score), 4),
        "changes_detected": changes,
        "diff_image_url":   diff_url,
    }


@app.post("/analyze-video")
def analyze_video(file: UploadFile = File(...)):
    _cleanup_old_videos()

    suffix = os.path.splitext(file.filename or "")[1] or ".mp4"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        shutil.copyfileobj(file.file, tmp)
        tmp_path = tmp.name

    # Fresh model + engines per request: tracker IDs, loitering timers and the
    # escalation counter never leak from one video into the next, and
    # concurrent requests don't share a (non-thread-safe) tracker.
    model         = YOLO(MODEL_PATH)
    fusion_engine = RiskFusionEngine()
    with _sat_lock:
        fusion_engine.update_satellite_data(_sat_context["ssim_score"], _sat_context["changes"])

    cap = cv2.VideoCapture(tmp_path)
    if not cap.isOpened():
        cap.release()
        os.unlink(tmp_path)
        raise HTTPException(status_code=400, detail="Could not read video file")

    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0

    loiter_engine = LoiteringEngine(dist_thresh=50, time_thresh=10)
    loiter_engine.set_fps(fps)
    loiter_engine.set_intrusion_zone(*FRAME_SIZE)   # zone lives in resized-frame coords

    video_name = f"processed_tactical_{uuid.uuid4().hex[:12]}.mp4"
    out_path   = os.path.join(OUTPUTS_DIR, video_name)
    writer     = imageio.get_writer(out_path, fps=fps, codec="libx264", macro_block_size=None)

    total_frames      = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    max_risk_score    = 0
    final_level       = "NORMAL"
    final_reasons     = []
    final_counts      = {"people": 0, "vehicles": 0}
    incident_log      = []
    last_was_incident = False   # for distinct incident counting

    frame_idx      = 0
    last_annotated = None

    try:
        while True:
            ret, frame = cap.read()
            if not ret:
                break
            frame_idx += 1
            frame = cv2.resize(frame, FRAME_SIZE)

            if frame_idx % FRAME_SKIP == 0:
                results = model.track(
                    frame, persist=True, tracker=os.path.join(HERE, "bytetrack.yaml"),
                    conf=0.35, iou=0.5, classes=[0, 2, 3, 5, 7], verbose=False
                )

                loitering_data = []
                class_counts   = {"people": 0, "vehicles": 0}
                annotated      = frame.copy()

                if results and results[0].boxes is not None and len(results[0].boxes) > 0:
                    boxes = results[0].boxes
                    loitering_data, class_counts = loiter_engine.update(boxes, frame_idx)
                    annotated = results[0].plot()
                else:
                    loiter_engine.update(None, frame_idx)

                # Draw intrusion zone
                overlay = annotated.copy()
                cv2.fillPoly(overlay, [loiter_engine.intrusion_zone], (0, 0, 180))
                annotated = cv2.addWeighted(overlay, 0.2, annotated, 0.8, 0)
                cv2.polylines(annotated, [loiter_engine.intrusion_zone], True, (0, 0, 255), 2)

                level, score, reasons = fusion_engine.calculate_risk(loitering_data, class_counts)

                if score > max_risk_score:
                    max_risk_score = score
                    final_level    = level
                    final_reasons  = reasons
                    final_counts   = class_counts

                # Count distinct incidents — only when threat starts, not every frame
                if score >= 35:
                    if not last_was_incident:
                        incident_log.append({"frame": frame_idx, "score": score, "level": level})
                    last_was_incident = True
                else:
                    last_was_incident = False

                # HUD
                color = (0,200,0) if score < 35 else (0,165,255) if score < 60 else (0,0,255)
                cv2.rectangle(annotated, (0,0), (300,60), (0,0,0), -1)
                cv2.putText(annotated, f"RISK: {level}",      (8,22), cv2.FONT_HERSHEY_SIMPLEX, 0.55, color,         2)
                cv2.putText(annotated, f"Score: {score}/100", (8,46), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255,255,255), 1)

                last_annotated = annotated
            else:
                annotated = last_annotated if last_annotated is not None else frame

            writer.append_data(cv2.cvtColor(annotated, cv2.COLOR_BGR2RGB))
    finally:
        cap.release()
        writer.close()
        os.unlink(tmp_path)

    return {
        "risk_level":     final_level,
        "risk_score":     max_risk_score,
        "reasons":        final_reasons,
        "class_counts":   final_counts,
        "incident_count": len(incident_log),
        "total_frames":   total_frames,
        "video_url":      f"/outputs/{video_name}",
        "zone_log":       loiter_engine.get_zone_log(),
    }
