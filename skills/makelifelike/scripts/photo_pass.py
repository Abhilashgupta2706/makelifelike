"""AI photo pass over a finished still render: FLUX.2 klein 4B (Apache 2.0) through FastSD CPU (MIT), run locally.
Run with FastSD CPU's own Python:  <fastsdcpu>/env/Scripts/python.exe photo_pass.py --fastsd <fastsdcpu> IN.png OUT.png [IN2 OUT2 ...]
(Linux/macOS: env/bin/python.)  DEVICE=GPU (default, Intel) or CPU.  First use downloads the model, 4.6 GB.
The render's own exposure and colour are put back afterwards: the model tends to turn dusk into daylight."""
import argparse, os, sys, time

MODEL = "rupeshs/flux2-klein-4b-int4-ov"
PROMPT = ("Make this 3D render look like a real photograph taken with a camera. Keep exactly the same composition, "
          "objects, positions, shapes, colours, signs and lighting, with the same exposure, brightness, contrast and "
          "time of day. Give people natural skin, hair and clothing, and surfaces real texture.")


def relight(render, photo):
    """photo - blur(photo) + blur(render): the photo's detail, the render's light."""
    import numpy as np
    from PIL import Image, ImageFilter
    render = render.resize(photo.size, Image.LANCZOS)
    arr = lambda im: np.asarray(im, dtype=np.float32)
    blur = lambda im: arr(im.filter(ImageFilter.GaussianBlur(photo.width * 0.055)))
    return Image.fromarray(np.clip(arr(photo) - blur(photo) + blur(render), 0, 255).astype(np.uint8))


def keep_text(render, photo, mask):
    """Put the render's own pixels back where mask is white (plates, signs), grown a little and feathered."""
    from PIL import Image, ImageFilter
    px = max(1, round(photo.width / 500))
    mask = mask.convert("L").resize(photo.size, Image.LANCZOS)
    mask = mask.filter(ImageFilter.MaxFilter(2 * px + 1)).filter(ImageFilter.GaussianBlur(px / 2))
    return Image.composite(render.resize(photo.size, Image.LANCZOS), photo, mask)


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--fastsd", default=os.environ.get("FASTSDCPU_DIR"), help="FastSD CPU folder")
    ap.add_argument("--keep", metavar="MASK", help="white = keep the render's pixels (plates, signs); see keep_mask.py")
    ap.add_argument("files", nargs="+", metavar="IN OUT")
    a = ap.parse_args()
    src = os.path.join(a.fastsd or "", "src")
    if not a.fastsd or not os.path.isdir(src):
        ap.error("give --fastsd <FastSD CPU folder> (github.com/rupeshs/fastsdcpu, installed)")
    if len(a.files) % 2 or any(not os.path.isfile(p) for p in a.files[::2]):
        ap.error("files come as existing input, output pairs")
    if a.keep and (len(a.files) != 2 or not os.path.isfile(a.keep)):
        ap.error("--keep needs an existing mask and exactly one input, output pair")
    keep = os.path.abspath(a.keep) if a.keep else None
    paths = [os.path.abspath(p) for p in a.files]
    os.environ.setdefault("DEVICE", "GPU")
    sys.path.insert(0, os.path.abspath(src))
    os.chdir(src)   # FastSD reads its configs relative to src

    from PIL import Image
    from backend.models.lcmdiffusion_setting import DiffusionTask
    from constants import DEVICE
    from models.interface_types import InterfaceType
    from state import get_context, get_settings

    settings = get_settings(skip_file=True).settings
    s = settings.lcm_diffusion_setting
    s.use_openvino, s.openvino_lcm_model_id = True, MODEL
    s.diffusion_task, s.prompt, s.negative_prompt = DiffusionTask.edit_image.value, PROMPT, ""
    s.inference_steps, s.guidance_scale, s.use_seed, s.seed = 4, 1.0, True, 7
    s.image_width = s.image_height = 1024   # longest side of the output
    context = get_context(InterfaceType.CLI)
    for inp, out in zip(paths[::2], paths[1::2]):
        render = Image.open(inp).convert("RGB")
        s.init_image = [render]
        t = time.time()
        images = context.generate_text_to_image(settings, False, DEVICE)
        if not images:
            sys.exit(f"photo pass failed: {context.error}")
        photo = relight(render, images[0].convert("RGB"))
        if keep:
            photo = keep_text(render, photo, Image.open(keep))
        photo.save(out)
        print(out, round(time.time() - t), "s", flush=True)


if __name__ == "__main__":
    main()
