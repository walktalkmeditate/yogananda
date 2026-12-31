"""Takes a photograph apart: masks of what is in it, how far off everything is, and what is behind what is taken away.

Points and boxes are in pixels of the photograph at 1500 wide. The pictures worked on are 3000 wide.
"""
import os
from pathlib import Path

import numpy as np
import onnxruntime
import torch
from PIL import Image
from scipy.ndimage import binary_dilation, binary_erosion, gaussian_filter, uniform_filter
from transformers import AutoImageProcessor, AutoModelForDepthEstimation, Sam2Model, Sam2Processor

HOME = Path(os.environ["LANDS"])
WIDE, SEEN = 3000, 1500
K = WIDE / SEEN
CHIP = "mps" if torch.backends.mps.is_available() else "cpu"


class Photograph:
    def __init__(self, number: str) -> None:
        im = Image.open(next(HOME.glob(f"{number}.[tj][ip][fg]"))).convert("RGB")
        self.image = im.resize((WIDE, round(WIDE * im.height / im.width)), Image.LANCZOS)
        self.color = np.asarray(self.image, "f4") / 255
        self.shape = self.color.shape[:2]
        self.number = number

    def distances(self) -> np.ndarray:
        """Nearness, which is one over the distance, but for its scale and where it begins."""
        kept = HOME / f"{self.number}.near.npy"
        if not kept.exists():
            name = "depth-anything/Depth-Anything-V2-Small-hf"
            small = self.image.copy()
            small.thumbnail((1800, 1800))
            given = AutoImageProcessor.from_pretrained(name)(images=small, return_tensors="pt", size={"height": 1036, "width": 1036})
            with torch.no_grad():
                near = AutoModelForDepthEstimation.from_pretrained(name).eval().to(CHIP)(given["pixel_values"].to(CHIP)).predicted_depth[0]
            np.save(kept, near.cpu().numpy().astype("f4"))
        return resized(np.load(kept), self.shape)


def resized(a: np.ndarray, shape: tuple[int, int], how: int = Image.BICUBIC) -> np.ndarray:
    return np.asarray(Image.fromarray(a.astype("f4")).resize((shape[1], shape[0]), how))


class Cutter:
    """SAM 2.1, which gives the mask of whatever is pointed at."""

    def __init__(self) -> None:
        name = "facebook/sam2.1-hiera-large"
        self.model = Sam2Model.from_pretrained(name).eval().to(CHIP)
        self.prepare = Sam2Processor.from_pretrained(name)

    def cut(self, photo: Photograph, crop: tuple, yes: list, no: list = ()) -> np.ndarray:
        high, wide = photo.shape
        left, top, right, bottom = (round(v * K) for v in crop)
        right, bottom = min(right, wide), min(bottom, high)
        points = [[x * K - left, y * K - top] for x, y in [*yes, *no]]
        given = self.prepare(images=photo.image.crop((left, top, right, bottom)), input_points=[[points]], input_labels=[[[1] * len(yes) + [0] * len(no)]], return_tensors="pt")
        sent = {k: v.to(CHIP, torch.float32) if v.dtype.is_floating_point else v.to(CHIP) for k, v in given.items() if k != "original_sizes"}
        with torch.no_grad():
            low = self.model(**sent, multimask_output=False).pred_masks[0].float()
        part = torch.nn.functional.interpolate(low, size=(bottom - top, right - left), mode="bilinear")[0, 0].cpu().numpy()
        whole = np.zeros(photo.shape, "f4")
        whole[top:bottom, left:right] = 1 / (1 + np.exp(-np.clip(part, -20, 20)))
        return whole


def to_edges(photo: Photograph, mask: np.ndarray, reach: int = 6, eps: float = 3e-4) -> np.ndarray:
    """Draws a mask's soft edge to the nearest edge in the photograph."""
    gray = photo.color.mean(2)
    mean = lambda a: uniform_filter(a, 2 * reach + 1)
    of_gray, of_mask = mean(gray), mean(mask)
    slope = (mean(gray * mask) - of_gray * of_mask) / (mean(gray * gray) - of_gray**2 + eps)
    return np.clip((mean(slope) * gray + mean(of_mask - slope * of_gray) - 0.22) / 0.56, 0, 1)


def sky_behind(color: np.ndarray, sure: np.ndarray) -> np.ndarray:
    """These skies were printed as one smooth wash, so what lies behind a branch can be worked out from the sky around it."""
    high, wide = sure.shape
    rows, columns = np.nonzero(sure[::16, ::16])
    x, y = columns * 16 / wide, rows * 16 / high
    terms = lambda x, y: np.stack([np.ones_like(x), x, y, x * y, x * x, y * y, y**3, x * y * y], -1)
    fit, *_ = np.linalg.lstsq(terms(x, y), color[::16, ::16][rows, columns], rcond=None)
    across, down = np.meshgrid(np.arange(wide) / wide, np.arange(high) / high)
    return (terms(across, down) @ fit).astype("f4")


def without_sky(color: np.ndarray, sky: np.ndarray, part: np.ndarray, dark: float, sure: int = 14) -> tuple[np.ndarray, np.ndarray]:
    """How much of each point isn't sky, and its color without the sky's. `dark` is how far from the sky a solid thing is, and `sure` how far in from its edge a thing is solid whatever its color."""
    away = np.abs(color - sky).max(2)
    small = part[::4, ::4] > 0.5
    inside = resized(binary_erosion(small, iterations=max(1, sure // 4), border_value=1).astype("f4"), part.shape, Image.BILINEAR)
    near = resized(binary_dilation(small, iterations=2).astype("f4"), part.shape, Image.BILINEAR)
    solid = np.maximum(np.clip((away - 0.035) / dark, 0, 1) * near, np.clip(inside, 0, 1))
    clean = np.clip((color - sky * (1 - solid[..., None])) / np.maximum(solid[..., None], 0.12), 0, 1)
    return solid, np.where(solid[..., None] > 0.97, color, clean)


def filled(color: np.ndarray, gone: np.ndarray, crop: tuple) -> np.ndarray:
    """What was behind something, as LaMa thinks of it. The crop is a square."""
    left, top, right, bottom = (round(v * K) for v in crop)
    part, hole = color[top:bottom, left:right], gone[top:bottom, left:right] > 0.02
    hole = binary_dilation(hole, iterations=9)
    size = part.shape[:2]
    small = np.asarray(Image.fromarray((part * 255).astype("u1")).resize((512, 512), Image.LANCZOS), "f4") / 255
    mask = (np.asarray(Image.fromarray((hole * 255).astype("u1")).resize((512, 512), Image.BILINEAR)) > 8).astype("f4")
    model = onnxruntime.InferenceSession(str(HOME / "lama_fp32.onnx"), providers=["CPUExecutionProvider"])
    out = model.run(None, {"image": small.transpose(2, 0, 1)[None], "mask": mask[None, None]})[0][0].transpose(1, 2, 0)
    out = out / 255 if out.max() > 2 else out
    large = np.asarray(Image.fromarray((np.clip(out, 0, 1) * 255).astype("u1")).resize((size[1], size[0]), Image.BICUBIC), "f4") / 255
    grain = part - gaussian_filter(part, (2.5, 2.5, 0))
    large = np.clip(large + np.roll(grain, (97, 61), (0, 1)) * 0.7, 0, 1)
    soft = gaussian_filter(hole.astype("f4"), 3)[..., None]
    done = color.copy()
    done[top:bottom, left:right] = part * (1 - soft) + large * soft
    return done


def bled(color: np.ndarray, solid: np.ndarray) -> np.ndarray:
    """Spreads the color of what is solid out under its edge, so that no other color shows there."""
    high, wide = solid.shape
    small = (high // 6, wide // 6)
    sure = (solid > 0.9).astype("f4")
    seen = resized(sure, small, Image.BOX)
    known = np.dstack([resized(color[..., i] * sure, small, Image.BOX) for i in range(3)])
    out, weight = np.zeros_like(known), np.zeros(small, "f4")
    for reach in (0.6, 2, 6, 16):
        near, by = gaussian_filter(known, (reach, reach, 0)), gaussian_filter(seen, reach)
        fresh = (weight == 0) & (by > 2e-3)
        out[fresh] = near[fresh] / by[fresh][..., None]
        weight[fresh] = 1
    spread = np.dstack([resized(out[..., i], solid.shape, Image.BILINEAR) for i in range(3)])
    own = np.clip((solid - 0.35) / 0.4, 0, 1)[..., None]
    return color * own + spread * (1 - own)


__all__ = ["K", "Cutter", "Photograph", "bled", "filled", "resized", "sky_behind", "to_edges", "without_sky"]
