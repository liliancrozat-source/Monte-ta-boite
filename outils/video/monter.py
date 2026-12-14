# Monte la vidéo : l'intro animée puis les passages de la partie, en 1080 x 1920 à 30 i/s, une scène par fichier, puis collage.
import os, subprocess, shutil
from img_a import a
FPS = 30
# (nom, début, fin, vitesse) dans la partie filmée
SCENES = [("commerce", 11.3, 13.3, 1), ("plan", 174.8, 176.6, 1), ("boutique", 179.3, 181.3, 1), ("affaires", 188.0, 190.2, 1),
          ("revelation", 192.2, 193.9, 1), ("annee", 196.0, 203.0, 2), ("bilan", 204.0, 206.6, 1), ("fin", 337.8, 341.8, 1)]
os.makedirs("sc", exist_ok=True)
def encoder(dossier, sortie, fondu_fin=False):
    n = len(os.listdir(dossier)); vf = "format=yuv420p"
    if fondu_fin: vf += f",fade=t=out:st={n / FPS - 0.4:.2f}:d=0.4"
    tmp = sortie[:-4] + ".tmp.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", str(FPS), "-i", dossier + "/%05d.jpg", "-vf", vf, "-c:v", "libx264", "-crf", "18", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-r", str(FPS), tmp], check=True)
    os.rename(tmp, sortie)
fichiers = []
# l'intro
d = "sc/intro"; shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
for k, f in enumerate(sorted(x for x in os.listdir("intro") if x.endswith(".jpg"))): os.symlink(os.path.abspath("intro/" + f), f"{d}/{k:05d}.jpg")
encoder(d, "sc/00-intro.mp4"); fichiers.append("sc/00-intro.mp4")
for i, (nom, t0, t1, v) in enumerate(SCENES, 1):
    d = "sc/" + nom; shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    n = round((t1 - t0) / v * FPS)
    for k in range(n): os.symlink(os.path.abspath(a(t0 + k / FPS * v)), f"{d}/{k:05d}.jpg")
    out = f"sc/{i:02d}-{nom}.mp4"; encoder(d, out, fondu_fin=(i == len(SCENES))); fichiers.append(out)
open("sc/liste.txt", "w").write("".join(f"file '{os.path.abspath(f)}'\n" for f in fichiers))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", "sc/liste.txt", "-c", "copy", "-movflags", "+faststart", "Monte-ta-boite-test.tmp.mp4"], check=True)
os.rename("Monte-ta-boite-test.tmp.mp4", "Monte-ta-boite-test.mp4")
