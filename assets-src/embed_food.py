"""Tanam food.glb sebagai food-data.js (base64 offline untuk WebView)."""
import base64, os
SRC = os.path.expanduser("~/workspace/no-tomorrows/assets-src/food.glb")
DST = os.path.expanduser(
    "~/workspace/no-tomorrows/app/src/main/assets/www/food-data.js")
data = open(SRC, "rb").read()
with open(DST, "w") as f:
    f.write('window.FOOD_GLB_B64="%s";\n' % base64.b64encode(data).decode())
print("food.glb", len(data), "-> food-data.js", os.path.getsize(DST))
