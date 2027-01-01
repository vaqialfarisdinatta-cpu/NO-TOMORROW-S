"""Model keluarga makanan NO TOMORROW'S v1.9 (Blender headless).

Satu GLB berisi ~28 keluarga bentuk (fam_*). Tiap item makanan di game
memakai satu keluarga + warna main/accent/label sendiri, jadi 57 item
terbaca beda tanpa 57 model unik. Material slot: main/accent/label/
dark/light — game menimpa warnanya per item.
Preview sheet dirender dari scene yang sama (label teks tidak diekspor).
"""
import bpy, math, os
from mathutils import Vector

OUT_GLB = os.path.expanduser("~/workspace/no-tomorrows/assets-src/food.glb")
PREV = os.path.expanduser("~/workspace/your_files/makanan-v19-preview-%d.png")

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def mat(name, rgb):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*rgb, 1)
    bsdf.inputs["Roughness"].default_value = 0.85
    return m

# palet contoh untuk preview (game menimpa per item)
PAL = {
 "fruit": ((0.72,0.12,0.10),(0.25,0.45,0.18)), "banana": ((0.92,0.78,0.22),(0.45,0.35,0.15)),
 "berry": ((0.75,0.15,0.25),(0.25,0.5,0.2)), "melon": ((0.2,0.5,0.25),(0.12,0.35,0.16)),
 "veg": ((0.62,0.5,0.35),(0.35,0.55,0.25)), "carrot": ((0.9,0.45,0.12),(0.25,0.55,0.2)),
 "corn": ((0.95,0.8,0.25),(0.35,0.6,0.25)), "pumpkin": ((0.85,0.45,0.1),(0.35,0.45,0.2)),
 "mushroom": ((0.75,0.6,0.45),(0.9,0.85,0.75)), "leafy": ((0.45,0.7,0.35),(0.3,0.55,0.25)),
 "sack": ((0.78,0.7,0.55),(0.55,0.35,0.2)), "box": ((0.75,0.55,0.3),(0.65,0.2,0.15)),
 "cereal": ((0.85,0.6,0.2),(0.7,0.2,0.15)), "can": ((0.75,0.72,0.68),(0.7,0.25,0.15)),
 "bottle": ((0.7,0.18,0.12),(0.9,0.85,0.7)), "jar": ((0.65,0.2,0.35),(0.85,0.8,0.65)),
 "oil": ((0.85,0.7,0.25),(0.9,0.85,0.7)), "butter": ((0.95,0.85,0.45),(0.9,0.9,0.88)),
 "cheese": ((0.95,0.75,0.25),(0.85,0.6,0.15)), "milk": ((0.92,0.92,0.9),(0.25,0.45,0.75)),
 "egg": ((0.93,0.88,0.78),(0.7,0.6,0.45)), "meat": ((0.72,0.3,0.28),(0.92,0.88,0.8)),
 "fish": ((0.55,0.65,0.72),(0.35,0.45,0.55)), "tray": ((0.6,0.62,0.65),(0.75,0.45,0.25)),
 "choco": ((0.35,0.2,0.12),(0.65,0.2,0.2)), "candy": ((0.85,0.3,0.45),(0.95,0.85,0.4)),
 "chips": ((0.85,0.55,0.15),(0.7,0.2,0.15)), "petfood": ((0.6,0.45,0.3),(0.3,0.45,0.65)),
 "bread": ((0.8,0.58,0.32),(0.65,0.42,0.22)),
}
DARK = (0.16,0.13,0.1); LIGHT = (0.93,0.9,0.82)

food_coll = bpy.data.collections.new("food")
scene.collection.children.link(food_coll)
prev_coll = bpy.data.collections.new("preview")
scene.collection.children.link(prev_coll)

def link(obj, coll=food_coll):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    coll.objects.link(obj)
    return obj

class Fam:
    def __init__(self, name):
        self.name = name
        main, accent = PAL[name]
        self.mats = {"main": mat("main", main), "accent": mat("accent", accent),
                     "label": mat("label", accent), "dark": mat("dark", DARK),
                     "light": mat("light", LIGHT)}
        self.root = bpy.data.objects.new("fam_" + name, None)
        food_coll.objects.link(self.root)
    def add(self, obj, slot="main"):
        link(obj)
        obj.data.materials.append(self.mats[slot])
        obj.parent = self.root
        for p in obj.data.polygons:
            p.use_smooth = False
        return obj
    def box(self, loc, scale, slot="main", rot=(0,0,0)):
        bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot)
        o = bpy.context.active_object; o.scale = scale
        bpy.ops.object.transform_apply(scale=True)
        return self.add(o, slot)
    def cyl(self, loc, r, depth, slot="main", rot=(0,0,0), verts=10, r2=None):
        if r2 is None:
            bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth,
                                                location=loc, rotation=rot)
        else:
            bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2,
                                            depth=depth, location=loc, rotation=rot)
        return self.add(bpy.context.active_object, slot)
    def sph(self, loc, scale, slot="main", seg=10):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=max(5,seg//2),
                                             location=loc)
        o = bpy.context.active_object; o.scale = scale
        bpy.ops.object.transform_apply(scale=True)
        return self.add(o, slot)
    def cone(self, loc, r, depth, slot="main", rot=(0,0,0), verts=9):
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=0.001,
                                        depth=depth, location=loc, rotation=rot)
        return self.add(bpy.context.active_object, slot)

R = math.radians
# --- buah ---
f = Fam("fruit"); f.sph((0,0,0.09),(0.095,0.095,0.09)); f.cyl((0,0,0.19),0.012,0.06,"dark",rot=(R(15),0,0),verts=6)
f.sph((0.045,0,0.2),(0.05,0.02,0.015),"accent")
f = Fam("banana")
# tabung melengkung: ruas silinder mengikuti busur, sumbu ruas = garis singgung
for i in range(6):
    a = R(-62 + i*25)
    px, pz = math.sin(a)*0.13, 0.02+math.cos(a)*0.10
    r = 0.020 + 0.016*math.sin(math.pi*(i+0.5)/6)
    f.cyl((px,0,pz),r,0.075,rot=(0,-a+R(90),0),verts=7,r2=r*0.92)
f.cyl((-0.125,0,0.085),0.013,0.05,"accent",rot=(0,R(55),0),verts=6)
f = Fam("berry")
for x,y in [(-0.05,-0.03),(0.05,-0.03),(0,0.05),(-0.03,0.02),(0.04,0.03)]:
    f.sph((x,y,0.045),(0.045,0.045,0.05))
f.cone((0,0,0.11),0.05,0.04,"accent",rot=(R(180),0,0))
f = Fam("melon"); f.sph((0,0,0.13),(0.17,0.13,0.13),seg=12)
for i in range(3):
    f.sph((0,0,0.132),(0.172,0.05+i*0.001,0.132),"accent",seg=12)
f.cyl((0,0,0.27),0.015,0.05,"dark",rot=(R(20),0,0),verts=6)
# --- sayur ---
f = Fam("veg"); f.sph((0,0,0.07),(0.09,0.085,0.07)); f.cone((0,0,0.16),0.035,0.07,"accent")
f = Fam("carrot"); f.cone((0,0,0.11),0.045,0.24,rot=(R(180),0,0))
for a in (-25,0,25): f.cone((math.sin(R(a))*0.03,0,0.28),0.02,0.11,"accent",rot=(0,R(a),0))
f = Fam("corn"); f.cyl((0,0,0.13),0.05,0.24,verts=9)
for a in (-30,30): f.cone((math.sin(R(a))*0.05,0,0.08),0.045,0.18,"accent",rot=(0,R(a),0))
f = Fam("pumpkin"); f.sph((0,0,0.1),(0.14,0.14,0.1),seg=12); f.cyl((0,0,0.21),0.02,0.06,"accent",rot=(R(15),0,0),verts=7)
f = Fam("mushroom"); f.cyl((0,0,0.05),0.035,0.1,"accent",verts=8,r2=0.028)
f.sph((0,0,0.11),(0.09,0.09,0.055))
f = Fam("leafy")
for s,z in [(0.11,0.05),(0.085,0.1),(0.055,0.14)]: f.sph((0,0,z),(s,s*0.9,s*0.55),"main" if z<0.1 else "accent",seg=8)
# --- bahan / kemasan ---
f = Fam("sack"); f.box((0,0,0.13),(0.11,0.08,0.13)); f.cyl((0,0,0.28),0.045,0.06,"accent",verts=8,r2=0.03)
f.box((0,-0.082,0.14),(0.07,0.004,0.07),"label")
f = Fam("box"); f.box((0,0,0.09),(0.1,0.045,0.09)); f.box((0,-0.047,0.1),(0.075,0.004,0.055),"label")
f = Fam("cereal"); f.box((0,0,0.15),(0.11,0.04,0.15)); f.box((0,-0.042,0.16),(0.085,0.004,0.1),"label")
f.box((0,0,0.305),(0.11,0.04,0.008),"accent")
f = Fam("can"); f.cyl((0,0,0.075),0.055,0.15,"light",verts=12)
f.cyl((0,0,0.075),0.057,0.09,"label",verts=12); f.cyl((0,0,0.152),0.05,0.006,"dark",verts=12)
f = Fam("bottle"); f.cyl((0,0,0.09),0.05,0.18,verts=10); f.cyl((0,0,0.2),0.05,0.05,verts=10,r2=0.02)
f.cyl((0,0,0.24),0.022,0.035,"dark",verts=8); f.cyl((0,0,0.09),0.052,0.08,"label",verts=10)
f = Fam("jar"); f.cyl((0,0,0.065),0.055,0.13,verts=10); f.cyl((0,0,0.14),0.057,0.025,"dark",verts=10)
f.cyl((0,0,0.065),0.057,0.06,"label",verts=10)
f = Fam("oil"); f.cyl((0,0,0.12),0.045,0.24,verts=10); f.cyl((0,0,0.26),0.045,0.05,verts=10,r2=0.018)
f.cyl((0,0,0.3),0.02,0.03,"dark",verts=8); f.cyl((0,0,0.12),0.047,0.1,"label",verts=10)
f = Fam("butter"); f.box((0,0,0.012),(0.11,0.07,0.012),"light"); f.box((0,0,0.055),(0.085,0.05,0.035))
f = Fam("cheese")
bpy.ops.mesh.primitive_cylinder_add(vertices=3, radius=0.13, depth=0.07, location=(0,0,0.045),
                                    rotation=(R(90),0,R(30)))
f.add(bpy.context.active_object)
for x,z in [(-0.03,0.05),(0.035,0.035)]: f.sph((x,-0.037,z),(0.018,0.006,0.018),"accent",seg=7)
f = Fam("milk"); f.box((0,0,0.1),(0.06,0.06,0.1)); f.box((0,-0.062,0.1),(0.045,0.004,0.07),"label")
bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.085, radius2=0.001, depth=0.06,
                                location=(0,0,0.23), rotation=(0,0,R(45)))
o = bpy.context.active_object; o.scale = (1,0.35,1); bpy.ops.object.transform_apply(scale=True)
f.add(o,"accent")
f = Fam("egg")
for x in (-0.055,0,0.055): f.sph((x,0,0.05),(0.04,0.04,0.052))
f.box((0,0,0.012),(0.11,0.06,0.012),"accent")
# --- daging / ikan / siap saji ---
f = Fam("meat"); f.sph((0,0,0.06),(0.13,0.08,0.055),seg=10)
f.cyl((0.14,0,0.05),0.018,0.1,"accent",rot=(0,R(90),0),verts=7)
f.sph((0.19,0,0.05),(0.03,0.03,0.03),"accent",seg=7)
f = Fam("fish"); f.sph((0,0,0.06),(0.15,0.045,0.06),seg=10)
f.cone((0.18,0,0.06),0.06,0.1,"accent",rot=(0,R(-90),0),verts=4)
f.sph((-0.1,-0.04,0.08),(0.014,0.008,0.014),"dark",seg=6)
f = Fam("tray"); f.box((0,0,0.025),(0.13,0.09,0.025),"main"); f.box((0,0,0.055),(0.115,0.075,0.012),"accent")
f.box((0,0,0.068),(0.13,0.09,0.004),"label")
f = Fam("choco"); f.box((0,0,0.02),(0.07,0.11,0.02))
for i in range(3): f.box((0,-0.07+i*0.07,0.043),(0.06,0.028,0.006),"accent")
f.box((0,0.085,0.025),(0.072,0.03,0.026),"label")
f = Fam("candy"); f.sph((0,0,0.05),(0.05,0.05,0.045))
for s in (-1,1): f.cone((s*0.09,0,0.05),0.04,0.07,"accent",rot=(0,R(s*90),0),verts=6)
f = Fam("chips"); f.box((0,0,0.11),(0.1,0.035,0.11)); f.box((0,-0.037,0.12),(0.07,0.004,0.06),"label")
f.box((0,0,0.225),(0.1,0.035,0.008),"accent"); f.box((0,0,0.004),(0.1,0.035,0.008),"accent")
f = Fam("petfood"); f.box((0,0,0.14),(0.12,0.07,0.14)); f.box((0,-0.072,0.15),(0.085,0.004,0.08),"label")
f.cyl((0,0,0.3),0.05,0.05,"accent",verts=8,r2=0.035)
f = Fam("bread"); f.sph((0,0,0.07),(0.14,0.075,0.07),seg=10)
for i in range(3): f.box((-0.06+i*0.06,0,0.135),(0.012,0.05,0.008),"accent",rot=(0,R(20),0))

fams = [o for o in food_coll.objects if o.name.startswith("fam_")]
print("families", len(fams), [o.name for o in fams])

# --- preview sheet: grid 7 kolom, label teks di bawah tiap keluarga ---
NAMES_ID = {"fruit":"Buah","banana":"Pisang","berry":"Beri","melon":"Semangka","veg":"Sayur",
 "carrot":"Wortel","corn":"Jagung","pumpkin":"Labu","mushroom":"Jamur","leafy":"Sayur Daun",
 "sack":"Karung Bahan","box":"Kotak","cereal":"Sereal","can":"Kaleng","bottle":"Botol Saus",
 "jar":"Toples","oil":"Minyak","butter":"Mentega","cheese":"Keju","milk":"Susu","egg":"Telur",
 "meat":"Daging","fish":"Ikan","tray":"Siap Saji","choco":"Cokelat","candy":"Permen",
 "chips":"Keripik","petfood":"Mkn Hewan","bread":"Roti"}
COLS = 7
for i, root in enumerate(fams):
    root.location = ((i % COLS) * 0.55, (i // COLS) * 0.62, 0)
    key = root.name[4:]
    bpy.ops.object.text_add(location=(root.location.x, root.location.y - 0.24, 0.01),
                            rotation=(R(55), 0, 0))
    t = bpy.context.active_object
    t.data.body = NAMES_ID.get(key, key); t.data.size = 0.075
    t.data.align_x = "CENTER"
    link(t, prev_coll)
    t.data.materials.append(mat("labeltext", (0.92,0.9,0.82)))

# alas + cahaya + kamera
bpy.ops.mesh.primitive_plane_add(size=12, location=(1.65, 1.0, -0.001))
link(bpy.context.active_object, prev_coll)
bpy.context.active_object.data.materials.append(mat("floor", (0.23,0.24,0.2)))
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy = 3.2; sun.rotation_euler = (R(50), R(10), R(-30))
prev_coll.objects.link(sun)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
cam.location = (1.65, -3.4, 3.1); cam.rotation_euler = (R(52), 0, 0)
cam.data.lens = 42
prev_coll.objects.link(cam); scene.camera = cam
scene.render.engine = "CYCLES"; scene.cycles.samples = 8
scene.cycles.device = "CPU"
scene.render.resolution_x = 1400; scene.render.resolution_y = 950
world = bpy.data.worlds.new("w"); scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.32,0.36,0.38,1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.7
scene.render.filepath = PREV % 1
bpy.ops.render.render(write_still=True)
print("preview", scene.render.filepath)

# --- ekspor GLB: hanya koleksi food, posisi dinolkan ---
for root in fams:
    root.location = (0, 0, 0)
bpy.ops.object.select_all(action="DESELECT")
for o in food_coll.all_objects:
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format="GLB",
                          use_selection=True, export_apply=True)
print("glb", OUT_GLB, os.path.getsize(OUT_GLB))
tris = 0
for o in food_coll.all_objects:
    if o.type == "MESH":
        tris += sum(len(p.vertices) - 2 for p in o.data.polygons)
print("triangles total", tris)
