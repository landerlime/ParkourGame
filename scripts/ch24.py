"""Build the Ch24 mobile mesh, packed Blender file and selection portrait.

blender -b --factory-startup --disable-autoexec --python-exit-code 1 \
  -P scripts/ch24.py -- path/to/Ch24_nonPBR.fbx
The shared running clip uses the Ch36 joint order and bind coordinates.
"""
import json
import math
from pathlib import Path
import shutil
import struct
import sys
import tempfile

import bpy
from mathutils import Quaternion, Vector
import numpy as np


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'assets'
BLEND = ROOT / 'assets-source' / 'Ch24' / 'Ch24-Mobile.blend'


def activate(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def simplify(obj):
    activate(obj)
    mesh = obj.data
    before = len(mesh.loop_triangles)
    if mesh.has_custom_normals:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    # Prioritise the fingers (first-person views) and eye opening (portrait).
    keep = obj.vertex_groups.new(name='Preserve')
    for v in mesh.vertices:
        x, _, z = obj.matrix_world @ v.co
        if abs(x) > .695 or 1.627 < z < 1.69:
            keep.add([v.index], .7, 'REPLACE')
        elif .40 < z < .49 or .37 < abs(x) < .455:
            keep.add([v.index], .35, 'REPLACE')
    mod = obj.modifiers.new('Mobile', 'DECIMATE')
    mod.ratio = .36
    mod.use_collapse_triangulate = True
    mod.vertex_group = keep.name
    mod.invert_vertex_group = True
    mod.vertex_group_factor = .45
    bpy.ops.object.modifier_move_to_index(modifier=mod.name, index=0)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    mesh = obj.data
    obj.vertex_groups.remove(obj.vertex_groups['Preserve'])
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
    bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    bpy.ops.object.shade_smooth()
    print('Triangles:', before, '->', len(mesh.loop_triangles))


def fit(v):
    # Raise the relaxed arms into a T pose. Match the runner's wrist, elbow,
    # knee and ankle heights without scaling the head or squeezing the palms.
    x, y, z = v
    a, side = abs(x), math.copysign(1, x)
    height = np.interp(z, [-.001, .115, .461, .873, .934, 1.17, 1.41, 1.55, 1.8],
                       [0, .099, .518, .944, .998, 1.208, 1.425, 1.55, 1.8])
    if z > 1.16 and a > .13:
        span = [.13, .205, .409, .712, .814, .937]
        f = min(1, (a-.13)/.075, (z-1.16)/.105)
        x += side * f * np.interp(a, span, [0, -.018, .032, -.037, -.025, -.049])
        height += f * (z-height + np.interp(a, span, [0, .025, .057, .119, .116, .142]))
        y += f * np.interp(a, span, [0, .006, .016, .023, .019, .011])
    elif z < .86:
        x += side * np.interp(z, [0, .115, .461, .86], [.054, .051, .012, 0])
        y *= np.interp(z, [0, .11], [.8, 1])
    return Vector((x, y, height))


def fingertip(name):
    offset = Vector((.025 if 'Left' in name else -.025, 0, -.005))
    if 'Thumb' in name:
        offset.y, offset.z = -.012, -.013
    return offset


def fingers(obj, rig, joints):
    # Repose the curled and splayed fingers around the shared open hand.
    # Use the original per-finger influences so that webbing stays continuous.
    transforms = {}
    for group in obj.vertex_groups:
        name = group.name.split(':')[-1]
        if 'Hand' not in name or not name[-1].isdigit():
            continue
        b = rig.data.bones[group.name]
        origin = rig.matrix_world @ b.head_local
        along = rig.matrix_world @ b.children[0].head_local - origin
        x, y, z = joints[name]
        target = Vector((-x,z,y))
        if name.endswith('3'):
            direction = fingertip(name)
        else:
            x, y, z = joints[name[:-1]+str(int(name[-1])+1)]
            direction = Vector((-x,z,y))-target
        r = along.rotation_difference(direction)
        transforms[group.index] = (origin, target, r, max(.72, min(.87, direction.length/along.length)))

    def place(v):
        source = obj.matrix_world @ v.co
        p = fit(source)
        if abs(source.x) <= .64:
            return p
        width = min(1, (abs(source.x)-.64)/.16)
        p.y -= width*.23*(p.y-.015)
        p.z -= width*.17*(p.z-1.42)
        result = p.copy()
        for g in v.groups:
            if g.group not in transforms:
                continue
            origin, target, rot, scale = transforms[g.group]
            adjusted = target + rot @ (source-origin)*scale
            result += (adjusted-p)*g.weight
        return result
    return place


def retarget(obj, rig, joints):
    world = obj.matrix_world
    local = world.inverted()
    place = fingers(obj, rig, joints)
    for v in obj.data.vertices:
        v.co = local @ place(v)
    obj.data.update()
    activate(rig)
    bpy.ops.object.mode_set(mode='EDIT')
    world = rig.matrix_world
    local = world.inverted()
    bones = rig.data.edit_bones
    heads, tails = {}, {}
    for b in bones:
        name = b.name.split(':')[-1]
        if name in joints:
            x, y, z = joints[name]
            heads[b.name] = local @ Vector((-x, z, y))
        elif 'Hand' in name and name.endswith('4'):
            x, y, z = joints[name[:-1]+'3']
            tip = Vector((-x,z,y)) + fingertip(name)
            heads[b.name] = local @ tip
            tails[b.name] = local @ (tip + fingertip(name)*.4)
            continue
        else:
            heads[b.name] = local @ fit(world @ b.head)
        tails[b.name] = local @ fit(world @ b.tail)
    for b in bones:
        if len(b.children) == 1:
            tails[b.name] = heads[b.children[0].name]
    for b in bones:
        b.head, b.tail = heads[b.name], tails[b.name]
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.context.view_layer.update()
    for name, (x, y, z) in joints.items():
        bone = rig.data.bones['mixamorig:'+name]
        assert (world @ bone.head_local - Vector((-x, z, y))).length < .0001, name


def material(obj):
    src = next(img for img in bpy.data.images if 'Diffuse' in img.name)
    path = ASSETS / 'ch24-diffuse.webp'
    src.scale(1024, 1024)
    src.file_format = 'WEBP'
    src.save(filepath=str(path), quality=89, save_copy=True)
    image = bpy.data.images.load(str(path), check_existing=False)
    image.pack()
    image.filepath = '//../../assets/' + path.name
    mat = bpy.data.materials.new('Ch24 Indigo')
    mat.use_nodes = True
    tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
    tex.location = (-550, 280)
    tex.image = image
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = .7
    bsdf.inputs['Specular IOR Level'].default_value = .25
    mat.node_tree.links.new(tex.outputs[0], bsdf.inputs['Base Color'])
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    bpy.data.orphans_purge(do_recursive=True)


def skinning(vertex, z, groups, joints):
    influences = {groups[g.group]: g.weight for g in vertex.groups if g.weight > 0}
    # Keep soles rigid on the same contact plane as Ch36.
    if z < .13:
        t = min(1, max(0, (z-.067)/.063))
        for side in ('Right', 'Left'):
            shin, foot = joints[side+'Leg'], joints[side+'Foot']
            if shin in influences:
                moved = influences[shin]*(1-t*t*(3-2*t))
                influences[shin] -= moved
                influences[foot] = influences.get(foot, 0)+moved
    best = sorted(influences, key=influences.get, reverse=True)[:4]
    total = sum(influences[i] for i in best)
    weights = [round(255*influences[i]/total) for i in best]
    weights[0] += 255-sum(weights)
    return best + [0]*(4-len(best)), weights + [0]*(4-len(weights))


def xyz(v):
    return (-v.x, v.z, v.y)


def export(obj, joints):
    mesh = obj.data
    world = obj.matrix_world
    rotation = world.to_3x3().normalized()
    ids = {name: i for i, name in enumerate(joints)}
    groups = [ids[g.name.split(':')[-1]] for g in obj.vertex_groups]
    points = [xyz(world @ v.co) for v in mesh.vertices]
    skin = [skinning(v, points[v.index][1], groups, ids) for v in mesh.vertices]
    normals = [tuple(round(c*127) for c in xyz(rotation @ v.normal)) for v in mesh.vertices]
    uv = mesh.uv_layers.active.data
    # One stream without tangents. The wall pass draws everything up to
    # 'upper' to retain the connected shoulders and hide only the head.
    ranges = {name: [] for name in ('left', 'right', 'lower', 'torso', 'upper')}
    lut = {}
    pos, uvs, norm, indices, weights = [], [], [], [], []
    for face in mesh.loop_triangles:
        x, y = (sum(points[i][axis] for i in face.vertices)/3 for axis in (0, 1))
        section = ('lower' if y < 1.30 else 'left' if x < -.265 else 'right' if x > .265
                   else 'upper' if y > 1.504 and abs(x) < .125 else 'torso')
        for corner in face.loops:
            i = mesh.loops[corner].vertex_index
            st = tuple(round(c*65535) for c in uv[corner].uv)
            key = i, st
            if key not in lut:
                lut[key] = len(pos)
                pos.append(points[i])
                uvs.append(st)
                norm.append(normals[i])
                indices.append(skin[i][0])
                weights.append(skin[i][1])
            ranges[section].append(lut[key])
    assert len(pos) < 65536 and max(abs(c) for p in pos for c in p) < 2
    assert all(0 <= c <= 65535 for st in uvs for c in st)
    counts = {k: len(v) for k, v in ranges.items()}
    header = json.dumps(dict(vertices=len(pos), joints=joints, ranges=counts),
                        separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    dest = ASSETS / 'ch24.bin'
    with dest.open('wb') as f:
        f.write(struct.pack('<4sI', b'CH24', len(header)))
        f.write(header)
        np.rint(np.array(pos)*16384).astype('<i2').tofile(f)
        np.array(uvs, '<u2').tofile(f)
        np.array(norm, 'i1').tofile(f)
        np.array(indices, 'u1').tofile(f)
        np.array(weights, 'u1').tofile(f)
        if f.tell() % 2:
            f.write(b'\0')
        for block in ranges.values():
            np.array(block, '<u2').tofile(f)
    print('CH24:', len(pos), 'vertices, triangles', {k: n//3 for k,n in counts.items()},
          dest.stat().st_size, 'bytes')


def portrait(rig):
    scene = bpy.context.scene
    bones = {b.name.split(':')[-1]: b for b in rig.pose.bones}

    def turn(name, axis, angle):
        b = bones[name]
        b.rotation_mode = 'QUATERNION'
        q = (rig.matrix_world @ b.bone.matrix_local).to_quaternion()
        rotation = Quaternion(Vector(axis), math.radians(angle))
        b.rotation_quaternion = b.rotation_quaternion @ (q.inverted() @ rotation @ q)

    for side, s in [('Left', 1), ('Right', -1)]:
        turn(side+'Arm', (0,1,0), s*72)
        turn(side+'Arm', (1,0,0), 11 if s == 1 else 7)
        turn(side+'ForeArm', (0,0,1), -s*28)
        turn(side+'Hand', (1,0,0), s*34)
        turn(side+'Hand', (0,1,0), s*10)
        for n, finger in enumerate(['Index','Middle','Ring','Pinky']):
            for j in range(1,4):
                turn(side+'Hand'+finger+str(j), (0,1,0), s*(17+j*3+n*1.6))
    turn('Head', (0,0,1), 12)
    turn('Head', (1,0,0), -3)
    turn('Spine2', (0,0,1), -4)
    bpy.context.view_layer.update()
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 22
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 1
    scene.cycles.glossy_bounces = 2
    scene.render.film_transparent = True
    scene.world = bpy.data.worlds.new('Studio')
    scene.world.use_nodes = True
    back = scene.world.node_tree.nodes.get('Background')
    back.inputs[0].default_value = (.39,.43,.5,1)
    back.inputs[1].default_value = .33
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'

    def place(data, loc, focus):
        obj = bpy.data.objects.new(data.name, data)
        scene.collection.objects.link(obj)
        obj.location = loc
        obj.rotation_euler = (Vector(focus)-obj.location).to_track_quat('-Z','Y').to_euler()
        return obj

    def light(name, pos, power, size, color):
        area = bpy.data.lights.new(name,'AREA')
        area.energy = power
        area.shape = 'DISK'
        area.size = size
        area.color = color
        place(area, pos, (0,0,1))

    light('Key', (.5,-2,3.5), 130, 1.9, (1,.93,.84))
    light('Rim', (1.25,1.8,2.7), 260, 1.25, (.69,.86,1))
    light('Gold', (-1.35,.6,2.), 100, 1.3, (1,.78,.55))
    light('Fill', (2.,-1.45,1.37), 48, 1.5, (.63,.8,1))
    cam = bpy.data.cameras.new('Portrait')
    cam.type = 'ORTHO'
    cam.ortho_scale = 1.125
    scene.camera = place(cam, (2.04,-5.5,1.17), (0,0,1.275))
    scene.render.resolution_x = 560
    scene.render.resolution_y = 672
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.quality = 91
    scene.render.filepath = str(ASSETS / 'portrait-ch24.webp')
    bpy.ops.render.render(write_still=True)


def build(fbx):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.wm.fbx_import(filepath=str(fbx), use_anim=False, use_custom_props=False)
    obj = bpy.data.objects['Ch24']
    rig = obj.find_armature()
    with (ASSETS / 'ch36.bin').open('rb') as f:
        magic, length = struct.unpack('<4sI', f.read(8))
        assert magic == b'CH36'
        joints = json.loads(f.read(length))['joints']
    simplify(obj)
    retarget(obj, rig, joints)
    material(obj)
    export(obj, joints)
    activate(obj)
    rig.hide_set(True)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                view = area.spaces.active
                view.shading.color_type = 'TEXTURE'
                view.region_3d.view_location = (0,0,.9)
                view.region_3d.view_distance = 3.3
                view.region_3d.view_rotation = Quaternion((1,0,0),math.pi/2)
                view.region_3d.view_perspective = 'ORTHO'
    bpy.context.preferences.filepaths.save_version = 0
    bpy.context.preferences.filepaths.file_preview_type = 'NONE'
    BLEND.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True, relative_remap=False)
    rig.hide_set(False)
    portrait(rig)


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as directory:
        src = Path(sys.argv[sys.argv.index('--')+1]).resolve()
        build(shutil.copy2(src, Path(directory) / src.name))
