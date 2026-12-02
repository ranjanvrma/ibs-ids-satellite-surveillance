import os

_HERE = os.path.dirname(os.path.abspath(__file__))

_CANDIDATES = [
    os.path.join(_HERE, "..", "models", "yolov8n.pt"),
    os.path.join(_HERE, "yolov8n.pt"),
]


def resolve_model_path():
    """Return the local YOLOv8n weights if present; otherwise the bare name,
    which makes Ultralytics download the weights on first use."""
    for path in _CANDIDATES:
        if os.path.exists(path):
            return os.path.abspath(path)
    return "yolov8n.pt"
