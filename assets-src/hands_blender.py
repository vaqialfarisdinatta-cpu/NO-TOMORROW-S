"""
NO TOMORROW'S - tangan first-person low-poly (Blender headless, bpy).

Dua lengan bawah berjaket + tangan berjari lengkap, rig tulang
lengan/tangan/jari, animasi Idle / Melee / Pistol / Swing / Recoil,
render preview sudut pandang first-person, ekspor GLB.

Koordinat Blender: karakter menghadap -Y, kamera di belakang (+Y)
melihat ke -Y. Setelah ekspor glTF: x kanan, y atas, -z depan,
jadi model langsung menempel kamera Three.js.
Titik genggam tangan kanan (grip) = GRIP_R di bawah.

Jalankan: blender -b --python hands_blender.py
"""
import bpy
import math
import os
from mathutils import Vector, Matrix

SKIN   = (0.76, 0.55, 0.40)   # kulit manusia
JACKET = (0.30, 0.34, 0.24)   # jaket olive kusam
CUFF   = (0.20, 0.22, 0.16)   # manset lebih gelap
CLOTH  = (0.72, 0.66, 0.52)   # balutan kain di pergelangan kiri
DIRT   = (0.16, 0.12, 0.08)
NAIL   = (0.82, 0.70, 0.62)

GRIP_R = Vector((0.155, -0.36, -0.10))          # pusat genggaman kanan
AXIS_R = Vector((-0.18, -0.42, 0.89)).normalized()  # arah gagang senjata

HOME = os.path.expanduser("~")
PREVIEW_DIR = os.path.join(HOME, "workspace/your_files")
GLB_PATH = os.path.join(HOME, "workspace/no-tomorrows/assets-src/hands.glb")

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()
for block in (bpy.data.meshes, bpy.data.armatures, bpy.data.cameras,
              bpy.data.lights, bpy.data.materials, bpy.data.actions):
    for item in list(block):
        if item.users == 0:
            block.remove(item)

# ---------------------------------------------------------------- material
def make_mat(name, rgb, rough=0.9):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = rough
    # Base Color polos: node Mix/VertexColor TIDAK diekspor glTF exporter
    # (itu sebabnya zombie v1.5 kehilangan warna dasarnya).
    bsdf.inputs["Base Color"].default_value = (*(c ** 2.2 for c in rgb), 1.0)
    return m

MATS = {
    'skin':   make_mat("Kulit", SKIN, 0.7),
    'jacket': make_mat("Jaket", JACKET),
    'cuff':   make_mat("Manset", CUFF),
    'cloth':  make_mat("Kain", CLOTH),
    'dirt':   make_mat("Kotor", DIRT, 1.0),
    'nail':   make_mat("Kuku", NAIL, 0.45),
}
MAT_INDEX = {k: i for i, k in enumerate(MATS)}

# ---------------------------------------------------------------- builder
verts, faces, face_mat, vert_bone, vert_col = [], [], [], [], []

def _add(vlist, flist, mat, bone, colors=None):
    base = len(verts)
    verts.extend(vlist)
    for f in flist:
        faces.append(tuple(base + i for i in f))
        face_mat.append(MAT_INDEX[mat])
    if isinstance(bone, (list, tuple)):
        vert_bone.extend(bone)
    else:
        vert_bone.extend([bone] * len(vlist))
    vert_col.extend(colors if colors else [(1, 1, 1)] * len(vlist))

def shade_noise(p, amt=0.12):
    n = math.sin(p[0] * 61.0 + p[1] * 83.0 + p[2] * 47.0) * 0.5 + 0.5
    n2 = math.sin(p[0] * 131.0 - p[2] * 97.0) * 0.5 + 0.5
    f = 1.0 - amt * n - amt * 0.7 * n2
    return (f, f * 0.99, f * 0.97)

def tube(points, radii, mat, bone, segs=9, bone_per_ring=None):
    pts = [Vector(p) for p in points]
    rings = []
    for i, p in enumerate(pts):
        if i == 0:
            tan = (pts[1] - pts[0]).normalized()
        elif i == len(pts) - 1:
            tan = (pts[-1] - pts[-2]).normalized()
        else:
            tan = (pts[i + 1] - pts[i - 1]).normalized()
        ref = Vector((0, 0, 1)) if abs(tan.z) < 0.9 else Vector((0, 1, 0))
        side = tan.cross(ref).normalized()
        up = side.cross(tan).normalized()
        rx, ry = radii[i] if isinstance(radii[i], tuple) else (radii[i], radii[i])
        ring = []
        for s in range(segs):
            a = 2 * math.pi * s / segs
            ring.append(tuple(p + side * (math.cos(a) * rx)
                              + up * (math.sin(a) * ry)))
        rings.append(ring)
    vlist = [v for ring in rings for v in ring]
    flist = []
    for i in range(len(rings) - 1):
        for s in range(segs):
            a, b = i * segs + s, i * segs + (s + 1) % segs
            c, d = (i + 1) * segs + (s + 1) % segs, (i + 1) * segs + s
            flist.append((a, b, c, d))
    bones = []
    for i in range(len(rings)):
        bones.extend([(bone_per_ring[i] if bone_per_ring else bone)] * segs)
    c = len(vlist); vlist.append(tuple(pts[0])); bones.append(bones[0])
    for s in range(segs):
        flist.append((c, (s + 1) % segs, s))
    c = len(vlist); vlist.append(tuple(pts[-1])); bones.append(bones[-1])
    off = (len(rings) - 1) * segs
    for s in range(segs):
        flist.append((c, off + s, off + (s + 1) % segs))
    _add(vlist, flist, mat, bones, [shade_noise(v) for v in vlist])
    return pts

def ellipsoid(center, radii, mat, bone, segs=10, rings=8, rot=(0, 0, 0)):
    cx, cy, cz = center
    rx, ry, rz = radii
    R = Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') \
        @ Matrix.Rotation(rot[0], 4, 'X')
    vlist, flist = [], []
    for r in range(rings + 1):
        phi = math.pi * r / rings
        for s in range(segs):
            th = 2 * math.pi * s / segs
            v = R @ Vector((rx * math.sin(phi) * math.cos(th),
                            ry * math.sin(phi) * math.sin(th),
                            rz * math.cos(phi)))
            vlist.append((cx + v.x, cy + v.y, cz + v.z))
    for r in range(rings):
        for s in range(segs):
            a, b = r * segs + s, r * segs + (s + 1) % segs
            c, d = (r + 1) * segs + (s + 1) % segs, (r + 1) * segs + s
            flist.append((a, d, c, b))
    _add(vlist, flist, mat, bone, [shade_noise(v) for v in vlist])

BONES = {}   # nama: (head, tail, parent) — diisi saat membangun

def finger(name, points, radii, parent, mat='skin'):
    """Jari beruas: tulang pangkal (ruas 1-2) + ujung, bobot per ring."""
    pts = [Vector(p) for p in points]
    mid = pts[1] if len(pts) > 2 else pts[-1]
    BONES[name] = (tuple(pts[0]), tuple(mid), parent)
    BONES[name + ".tip"] = (tuple(mid), tuple(pts[-1]), name)
    per = [name, name] + [name + ".tip"] * (len(pts) - 2)
    tube(points, radii, mat, None, segs=8, bone_per_ring=per)

def palm_loft(centers, widths, thicks, width_axis, thick_axis, mat, bone):
    """Telapak pipih meruncing: penampang rounded-rectangle (superellipse),
    bukan bola. width_axis = arah lebar telapak, thick_axis = arah tebal."""
    wa = Vector(width_axis).normalized()
    ta = Vector(thick_axis).normalized()
    segs = 14
    rings = []
    for c, w, t in zip(centers, widths, thicks):
        c = Vector(c)
        ring = []
        for s in range(segs):
            a = 2 * math.pi * s / segs
            ca, sa = math.cos(a), math.sin(a)
            # eksponen <1 membuat sisi lebih datar seperti telapak manusia
            px = math.copysign(abs(ca) ** 0.55, ca) * w / 2
            py = math.copysign(abs(sa) ** 0.55, sa) * t / 2
            ring.append(tuple(c + wa * px + ta * py))
        rings.append(ring)
    vlist = [v for ring in rings for v in ring]
    flist = []
    for i in range(len(rings) - 1):
        for s in range(segs):
            a, b = i * segs + s, i * segs + (s + 1) % segs
            c, d = (i + 1) * segs + (s + 1) % segs, (i + 1) * segs + s
            flist.append((a, b, c, d))
    c0 = len(vlist); vlist.append(tuple(centers[0]))
    for s in range(segs):
        flist.append((c0, (s + 1) % segs, s))
    c1 = len(vlist); vlist.append(tuple(centers[-1]))
    off = (len(rings) - 1) * segs
    for s in range(segs):
        flist.append((c1, off + s, off + (s + 1) % segs))
    _add(vlist, flist, mat, bone, [shade_noise(v) for v in vlist])

# ---------------------------------------------------------------- lengan kanan
# jaket menutup lengan bawah sampai dekat pergelangan; kulit hanya tangan
tube([(0.38, 0.20, -0.46), (0.33, -0.02, -0.34), (0.288, -0.175, -0.205),
      (0.260, -0.282, -0.118)],
     [0.080, 0.070, 0.061, 0.055], 'jacket', 'forearm.R', segs=10)
tube([(0.268, -0.252, -0.138), (0.258, -0.288, -0.114)],
     [0.058, 0.056], 'cuff', 'forearm.R', segs=10)          # manset
tube([(0.260, -0.282, -0.118), (0.251, -0.310, -0.094),
      (0.244, -0.334, -0.072)],
     [(0.041, 0.037), (0.038, 0.034), (0.036, 0.032)], 'skin', 'hand.R',
     segs=9)                                                  # pergelangan pendek
U = AXIS_R.cross(Vector((1, 0, 0))).normalized()   # arah KE KAMERA dari gagang
V = AXIS_R.cross(U).normalized()                   # sisi kiri gagang (-X)
# v1.8: telapak di BELAKANG-KANAN gagang (jauh dari kamera), punggung tangan
# menghadap kamera. v1.7 telapaknya di sisi kamera (+U) sehingga telapak
# menghadap kamera, jari melingkar dari sisi keliru, pergelangan memuntir.
# Sudut lingkaran gagang: 0=depan(kamera) 90=kiri 180=belakang 270=kanan.
palm_loft([tuple(Vector((0.244, -0.334, -0.072))),
           tuple(GRIP_R - U * 0.020 - V * 0.034 - AXIS_R * 0.030),
           tuple(GRIP_R - U * 0.034 - V * 0.026),
           tuple(GRIP_R - U * 0.036 - V * 0.020 + AXIS_R * 0.028)],
          [0.066, 0.090, 0.096, 0.092],
          [0.032, 0.038, 0.037, 0.032],
          tuple(AXIS_R), tuple(U), 'skin', 'hand.R')
# pangkal ibu jari (thenar) di sisi kanan-bawah telapak, belakang gagang
ellipsoid(tuple(GRIP_R - U * 0.026 - V * 0.034 + AXIS_R * 0.048),
          (0.016, 0.026, 0.020), 'skin', 'hand.R', segs=9, rings=7,
          rot=(0.3, 0, -0.4))
# 4 jari: pangkal di kanan-belakang (sisi telapak), melingkar melewati
# DEPAN gagang ke kiri, ujung menutup di sisi kiri mengarah ke telapak
for i in range(4):
    c = GRIP_R + AXIS_R * ((i - 1.5) * 0.0245)
    pts = []
    for deg, rad in ((248, 0.037), (308, 0.0335), (358, 0.0325), (52, 0.0315)):
        a = math.radians(deg)
        pts.append(tuple(c + (U * math.cos(a) + V * math.sin(a)) * rad))
    # buku jari di pangkal tiap jari (sisi kanan, terlihat dari kamera)
    ellipsoid(pts[1], (0.0125, 0.0125, 0.0115), 'skin', 'hand.R',
              segs=8, rings=6)
    finger(f"finger{i}.R", pts, [0.0118, 0.0112, 0.0102, 0.0084], 'hand.R')
# ibu jari berlawanan arah jari: dari kanan-belakang menyilang depan gagang
# di atas jari telunjuk, ujung ke kiri-depan
c = GRIP_R + AXIS_R * 0.056
pts = [tuple(c + (U * math.cos(math.radians(d)) + V * math.sin(math.radians(d))) * r)
       for d, r in ((238, 0.040), (305, 0.036), (8, 0.0345))]
finger("thumb.R", pts, [0.0132, 0.0122, 0.0102], 'hand.R')

# ---------------------------------------------------------------- lengan kiri
tube([(-0.40, 0.20, -0.50), (-0.33, -0.02, -0.41), (-0.270, -0.18, -0.325),
      (-0.236, -0.272, -0.260)],
     [0.080, 0.070, 0.061, 0.055], 'jacket', 'forearm.L', segs=10)
tube([(-0.248, -0.244, -0.280), (-0.238, -0.276, -0.258)],
     [0.058, 0.056], 'cuff', 'forearm.L', segs=10)
# balutan kain tepat di pergelangan kiri (ciri survival)
tube([(-0.236, -0.272, -0.260), (-0.228, -0.294, -0.244)],
     [0.046, 0.043], 'cloth', 'hand.L', segs=9)
tube([(-0.228, -0.294, -0.244), (-0.216, -0.314, -0.228),
      (-0.207, -0.330, -0.214)],
     [(0.039, 0.035), (0.037, 0.033), (0.035, 0.031)], 'skin', 'hand.L',
     segs=9)
# telapak kiri pipih meruncing, punggung tangan menghadap kamera-atas,
# menyambung mulus dari pergelangan ke buku jari
palm_loft([(-0.207, -0.330, -0.214), (-0.200, -0.368, -0.200),
           (-0.194, -0.402, -0.188), (-0.190, -0.428, -0.180)],
          [0.064, 0.086, 0.091, 0.084],
          [0.031, 0.035, 0.033, 0.028],
          (1, 0, 0.10), (0, -0.28, 1), 'skin', 'hand.L')
for i, dx in enumerate((-0.0315, -0.0105, 0.0105, 0.0315)):
    ln = (0.082, 0.095, 0.090, 0.070)[i]
    base = Vector((-0.190 + dx, -0.426, -0.177))
    ellipsoid(tuple(base + Vector((0, -0.004, 0.006))),
              (0.0125, 0.0135, 0.0105), 'skin', 'hand.L', segs=8, rings=6)
    # jari santai: ruas menekuk bertahap ke bawah, tidak cakar, tidak lurus
    pts = [tuple(base),
           tuple(base + Vector((dx * 0.18, -ln * 0.40, -0.006))),
           tuple(base + Vector((dx * 0.34, -ln * 0.74, -0.020))),
           tuple(base + Vector((dx * 0.46, -ln * 0.98, -0.028)))]
    finger(f"finger{i}.L", pts, [0.0118, 0.0110, 0.0098, 0.0080], 'hand.L')
finger("thumb.L", [(-0.154, -0.382, -0.190), (-0.134, -0.414, -0.198),
                   (-0.124, -0.442, -0.210), (-0.120, -0.462, -0.224)],
       [0.0128, 0.0118, 0.0104, 0.0086], 'hand.L')

# noda kotor di jaket & tangan
for center, r, bone in [((0.30, -0.02, -0.30), 0.026, 'forearm.R'),
                        ((-0.32, -0.04, -0.34), 0.030, 'forearm.L')]:
    ellipsoid(center, (r, r * 0.8, r * 0.35), 'dirt', bone, segs=8, rings=5)

# ---------------------------------------------------------------- mesh
mesh = bpy.data.meshes.new("Hands")
mesh.from_pydata(verts, [], faces)
mesh.update()
for m in MATS.values():
    mesh.materials.append(m)
for poly, mi in zip(mesh.polygons, face_mat):
    poly.material_index = mi
    poly.use_smooth = False
col = mesh.color_attributes.new(name="Col", type='FLOAT_COLOR', domain='POINT')
for i, c in enumerate(vert_col):
    col.data[i].color = (*c, 1.0)
hands = bpy.data.objects.new("Hands", mesh)
bpy.context.collection.objects.link(hands)

# ---------------------------------------------------------------- rig
BONES.update({
    'forearm.R': ((0.33, -0.02, -0.34), (0.244, -0.334, -0.072), None),
    'hand.R':    ((0.244, -0.334, -0.072), tuple(GRIP_R + AXIS_R * 0.10), 'forearm.R'),
    'forearm.L': ((-0.34, 0.0, -0.42), (-0.207, -0.330, -0.214), None),
    'hand.L':    ((-0.207, -0.330, -0.214), (-0.188, -0.50, -0.23), 'forearm.L'),
})
arm_data = bpy.data.armatures.new("HandsRig")
rig = bpy.data.objects.new("HandsRig", arm_data)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
for name, (head, tail, parent) in BONES.items():
    b = arm_data.edit_bones.new(name)
    b.head, b.tail = head, tail
for name, (head, tail, parent) in BONES.items():
    if parent:
        b = arm_data.edit_bones[name]
        b.parent = arm_data.edit_bones[parent]
        b.use_connect = False
bpy.ops.object.mode_set(mode='OBJECT')
groups = {}
for i, bone in enumerate(vert_bone):
    groups.setdefault(bone, []).append(i)
for bone, idxs in groups.items():
    vg = hands.vertex_groups.new(name=bone)
    vg.add(idxs, 1.0, 'REPLACE')
mod = hands.modifiers.new("Armature", 'ARMATURE')
mod.object = rig
hands.parent = rig
tris = sum(len(f) - 2 for f in faces)
print(f"HANDS tris={tris} verts={len(verts)} bones={len(BONES)}")

# ---------------------------------------------------------------- pose & animasi
D = math.radians
def set_pose(pose):
    for pb in rig.pose.bones:
        pb.rotation_mode = 'XYZ'
        pb.rotation_euler = (0, 0, 0)
        pb.location = (0, 0, 0)
    for name, rot in pose.items():
        rig.pose.bones[name].rotation_euler = rot
    bpy.context.view_layer.update()

# Pose istirahat model = menggenggam senjata melee (Melee).
POSE_MELEE = {'forearm.R': (0, 0, 0), 'hand.R': (0, 0, 0),
              'forearm.L': (0, 0, 0), 'hand.L': (0, 0, 0)}  # keyframe nol agar klip tidak dibuang exporter
POSE_IDLE = {  # tangan kosong santai rendah: turun, jari kanan membuka rileks
    'forearm.R': (D(20), 0, D(-10)), 'hand.R': (D(12), D(-10), D(-8)),
    'forearm.L': (D(8), 0, D(6)), 'hand.L': (D(5), 0, D(5)),
}
_fr = [float(v) for v in os.environ.get('FINGER_ROT', '40,0,-10').split(',')]
for i in range(4):
    POSE_IDLE[f"finger{i}.R"] = (D(_fr[0]), D(_fr[1]), D(_fr[2]))
    POSE_IDLE[f"finger{i}.R.tip"] = (D(_fr[0] * 0.8), D(_fr[1] * 0.8), D(_fr[2] * 0.8))
POSE_IDLE["thumb.R"] = (D(18), 0, D(8))
POSE_PISTOL = {  # tangan kiri naik menyangga genggaman kanan
    'forearm.L': (D(-8), D(14), D(-21)), 'hand.L': (D(4), D(8), D(-12)),
    'forearm.R': (D(-4), 0, D(4)),
}
for i in range(4):
    POSE_PISTOL[f"finger{i}.L"] = (D(30), 0, 0)
    POSE_PISTOL[f"finger{i}.L.tip"] = (D(24), 0, 0)
POSE_PISTOL["thumb.L"] = (D(12), 0, D(-12))
POSE_SWING_HIT = {  # ayunan melee: lengan kanan menyapu ke kiri-bawah
    'forearm.R': (D(-34), D(18), D(38)), 'hand.R': (D(-26), 0, D(20)),
    'forearm.L': (D(6), 0, D(10)),
}
POSE_RECOIL = {  # hentakan pistol: dua tangan naik & mundur sedikit
    'forearm.R': (D(-13), 0, D(3)), 'hand.R': (D(-16), 0, 0),
    'forearm.L': (D(-18), D(14), D(-21)), 'hand.L': (D(-6), D(8), D(-12)),
}
for i in range(4):
    POSE_RECOIL[f"finger{i}.L"] = (D(30), 0, 0)
    POSE_RECOIL[f"finger{i}.L.tip"] = (D(24), 0, 0)
POSE_RECOIL["thumb.L"] = (D(12), 0, D(-12))

def keyframe_action(name, frames):
    act = bpy.data.actions.new(name)
    rig.animation_data_create()
    rig.animation_data.action = act
    for frame, pose in frames:
        bpy.context.scene.frame_set(frame)
        set_pose(pose)
        for bn in pose:
            rig.pose.bones[bn].keyframe_insert("rotation_euler", frame=frame)
    act.use_fake_user = True
    return act

# pose diam dibuat 2 keyframe identik agar mixer bisa crossfade
keyframe_action("Idle", [(1, POSE_IDLE), (3, POSE_IDLE)])
keyframe_action("Melee", [(1, POSE_MELEE), (3, POSE_MELEE)])
keyframe_action("Pistol", [(1, POSE_PISTOL), (3, POSE_PISTOL)])
keyframe_action("Swing", [(1, POSE_MELEE),
                          (5, {'forearm.R': (D(14), D(-8), D(-16)),
                               'hand.R': (D(12), 0, D(-8))}),
                          (10, POSE_SWING_HIT), (18, POSE_MELEE)])
keyframe_action("Recoil", [(1, POSE_PISTOL), (3, POSE_RECOIL),
                           (12, POSE_PISTOL)])
rig.animation_data.action = None
bpy.context.scene.frame_set(1)

# ---------------------------------------------------------------- panggung preview
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = int(os.environ.get('SAMPLES', '10'))
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.03
scene.cycles.use_denoising = True
scene.cycles.device = 'CPU'
scene.render.resolution_x = int(os.environ.get('RESX', '1152'))
scene.render.resolution_y = int(os.environ.get('RESY', '648'))
scene.view_settings.view_transform = 'Standard'
world = bpy.data.worlds.new("World")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.16, 0.20, 0.26, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.95

# latar jalan kota senja sederhana: bidang tanah + dinding jauh
def plane(name, loc, rot, scale, rgb):
    bpy.ops.mesh.primitive_plane_add(location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    m = bpy.data.materials.new(name + "Mat"); m.use_nodes = True
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*rgb, 1)
    m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1.0
    o.data.materials.append(m)
    return o
plane("Tanah", (0, -14, -1.62), (0, 0, 0), (16, 16, 1), (0.10, 0.095, 0.085))
plane("Dinding", (0, -22, 3.0), (D(90), 0, 0), (26, 7, 1), (0.20, 0.19, 0.17))

def add_light(name, typ, loc, energy, color, rot=(0, 0, 0), size=3.0):
    ld = bpy.data.lights.new(name, typ)
    ld.energy = energy
    ld.color = color
    if typ == 'AREA':
        ld.size = size
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    lo.rotation_euler = rot
    bpy.context.collection.objects.link(lo)
    return lo
add_light("Senja", 'SUN', (-4, -3, 3), 3.0, (1.0, 0.66, 0.42),
          rot=(D(55), D(15), D(-35)))
add_light("Isi", 'AREA', (1.2, 1.6, 1.4), 60, (0.85, 0.88, 0.95), size=2.0)

cam_data = bpy.data.cameras.new("Cam")
cam_data.angle = D(102)  # ~72 vertikal di 16:9, sama seperti game
cam = bpy.data.objects.new("Cam", cam_data)
cam.location = (0, 0.12, 0.03)
# melihat ke -Y dengan atas +Z (track quat, bukan euler tebakan)
cam.rotation_euler = (Vector((0, -1, -0.03)) - cam.location) \
    .to_track_quat('-Z', 'Y').to_euler()
bpy.context.collection.objects.link(cam)
scene.camera = cam

# properti preview saja (tidak diekspor): kapak & pistol sederhana
def prop_box(name, loc, scale, rgb, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    m = bpy.data.materials.new(name + "Mat"); m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*rgb, 1)
    bsdf.inputs["Roughness"].default_value = 0.55
    o.data.materials.append(m)
    return o
axe_parts = []
hc = GRIP_R + AXIS_R * 0.14
q = Vector((0, 0, 1)).rotation_difference(AXIS_R)
axe_parts.append(prop_box("KapakGagang", tuple(hc), (0.024, 0.024, 0.40),
                          (0.16, 0.10, 0.05), rot=q.to_euler()))
head_c = GRIP_R + AXIS_R * 0.46 + Vector((0, -0.05, 0))
axe_parts.append(prop_box("KapakKepala", tuple(head_c), (0.028, 0.15, 0.11),
                          (0.30, 0.32, 0.34), rot=q.to_euler()))
pistol_parts = [
    prop_box("PistolGrip", tuple(GRIP_R + Vector((0, 0.01, 0.03))),
             (0.026, 0.038, 0.085), (0.05, 0.055, 0.06), rot=(D(-18), 0, 0)),
    prop_box("PistolSlide", (0.155, -0.53, 0.045), (0.028, 0.19, 0.042),
             (0.07, 0.075, 0.08)),
    prop_box("PistolSight", (0.155, -0.68, 0.095), (0.008, 0.012, 0.018),
             (0.03, 0.03, 0.03)),
]
def show(parts, on):
    for o in parts:
        o.hide_render = not on
def render(path):
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("RENDER", path)

os.makedirs(PREVIEW_DIR, exist_ok=True)
SKIP_RENDER = os.environ.get("SKIP_RENDER") == "1"
if not SKIP_RENDER:
    show(axe_parts, False); show(pistol_parts, False)
    set_pose(POSE_IDLE)
    render(os.path.join(PREVIEW_DIR, "tangan-v18-preview-1-kosong.png"))
    if os.environ.get('ONLY_IDLE') == '1':
        raise SystemExit
    show(axe_parts, True)
    set_pose(POSE_MELEE)
    render(os.path.join(PREVIEW_DIR, "tangan-v18-preview-2-kapak.png"))
    show(axe_parts, False); show(pistol_parts, True)
    set_pose(POSE_PISTOL)
    render(os.path.join(PREVIEW_DIR, "tangan-v18-preview-3-pistol.png"))

# ---------------------------------------------------------------- ekspor GLB
set_pose({})
bpy.ops.object.select_all(action='DESELECT')
hands.select_set(True)
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.export_scene.gltf(filepath=GLB_PATH, export_format='GLB',
                          use_selection=True, export_apply=False,
                          export_animations=True, export_skins=True,
                          export_frame_step=3,
                          export_optimize_animation_size=True)
print("GLB", GLB_PATH, os.path.getsize(GLB_PATH), "bytes, tris", tris)
