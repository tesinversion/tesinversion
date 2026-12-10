"""Generate image candidates from originals without altering source assets."""
from pathlib import Path
from PIL import Image, ImageOps, ImageChops, ImageStat
import json, math, hashlib
root=Path(__file__).resolve().parents[1]
assets=root/'assets'
output=root/'image-audit'
output.mkdir(exist_ok=True)
names=['john-bogle','warren-buffett','michael-burry','peter-lynch','benjamin-graham','john-rockefeller']
report=[]
def digest(path): return hashlib.sha256(path.read_bytes()).hexdigest()
def record(original,dest,source,reference):
    with Image.open(dest) as decoded:
        decoded.load()
        assert decoded.size==reference.size
        assert dest.stat().st_size < original.stat().st_size
        diff=ImageChops.difference(reference.convert('RGB'),decoded.convert('RGB'))
        mse=sum(x*x for x in ImageStat.Stat(diff).rms)/3
        psnr=round(20*math.log10(255/math.sqrt(mse)),2) if mse else None
        report.append(dict(source=original.name,candidate=dest.name,original_bytes=original.stat().st_size,optimized_bytes=dest.stat().st_size,original_dimensions=list(source.size),optimized_dimensions=list(decoded.size),psnr_db=psnr,original_sha256=digest(original)))
for name in names:
    original=assets/(name+'.png')
    with Image.open(original) as opened:
        source=ImageOps.exif_transpose(opened).convert('RGBA' if 'A' in opened.getbands() or 'transparency' in opened.info else 'RGB')
        ref=source.copy()
        # Canvas portrait is 350 px, with 1.32x crop. Retain at least 700px on short side if available.
        scale=min(1,700/min(ref.size),1400/max(ref.size))
        ref.thumbnail((max(1,round(ref.width*scale)),max(1,round(ref.height*scale))),Image.Resampling.LANCZOS)
        dest=output/(name+'.webp')
        ref.save(dest,'WEBP',quality=88,method=6,exact=True)
        record(original,dest,source,ref)
for name,size in [('logo-ai',152),('favicon',64)]:
    original=assets/(name+'.png')
    with Image.open(original) as opened:
        source=ImageOps.exif_transpose(opened).convert('RGBA')
        ref=source.copy()
        ref.thumbnail((size,size),Image.Resampling.LANCZOS)
        dest=output/(name+'.png')
        ref.save(dest,'PNG',optimize=True)
        record(original,dest,source,ref)
total_original=sum(x['original_bytes'] for x in report)
total_optimized=sum(x['optimized_bytes'] for x in report)
summary={'files':report,'original_bytes':total_original,'optimized_bytes':total_optimized,'reduction_pct':round(100*(1-total_optimized/total_original),2)}
(output/'report.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2))
print(json.dumps(summary,ensure_ascii=False))
# Keep QR code, originals, production references and approved assets unchanged.
