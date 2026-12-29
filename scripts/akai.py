"""Build the Akai mobile skin and selection portrait in Blender 5.3.

blender -b --factory-startup --disable-autoexec --python-exit-code 1 \
    -P scripts/akai.py -- path/to/akai_e_espiritu.fbx
"""
import json
import math
from pathlib import Path
import shutil
import struct
import sys
import tempfile

import bpy
import numpy as np
from mathutils import Quaternion, Vector


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'assets'
BLEND = ROOT / 'assets-source' / 'Akai' / 'Akai-Mobile.blend'
SCALE = .886


def active(obj):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)


def joint(bone):
    return bone.name.split(':')[-1]


def components(mesh):
    adjacency = [[] for _ in mesh.vertices]
    for a, b in (e.vertices for e in mesh.edges):
        adjacency[a].append(b)
        adjacency[b].append(a)
    free = set(range(len(adjacency)))
    while free:
        group = [free.pop()]
        for i in group:
            for j in adjacency[i]:
                if j in free:
                    free.remove(j)
                    group.append(j)
        yield group


def optimize(body):
    active(body)
    mesh = body.data
    original = len(mesh.loop_triangles)
    world = [body.matrix_world @ v.co for v in mesh.vertices]
    spine = body.vertex_groups['mixamorig:Spine2']
    preserve = body.vertex_groups.new(name='Preserve')
    for part in components(mesh):
        # Keep the quiver, arrow shafts and fletching rigid when turning the head.
        if min(world[i].y for i in part) > .16:
            for i in part:
                for g in list(mesh.vertices[i].groups):
                    body.vertex_groups[g.group].remove([i])
            spine.add(part, 1, 'REPLACE')
            preserve.add(part, 1, 'REPLACE')
    for i, (x, y, z) in enumerate(world):
        if abs(x) > .74 or (z > 1.69 and y < -.035):
            preserve.add([i], 1, 'REPLACE')
        elif z < .07 or abs(z - .6) < .07 or abs(abs(x) - .46) < .06:
            preserve.add([i], .65, 'REPLACE')
    dec = body.modifiers.new('Mobile', 'DECIMATE')
    dec.ratio = .725
    dec.vertex_group = preserve.name
    dec.invert_vertex_group = True
    dec.vertex_group_factor = .82
    dec.use_collapse_triangulate = True
    bpy.ops.object.modifier_move_to_index(modifier=dec.name, index=0)
    bpy.ops.object.modifier_apply(modifier=dec.name)
    body.vertex_groups.remove(body.vertex_groups['Preserve'])
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
    bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    print('Triangles:', original, '->', len(body.data.loop_triangles))


def rebind(body, rig, joints):
    # The shared clips use absolute game-space transforms, including finger joints.
    old = {joint(b): rig.matrix_world @ b.head_local for b in rig.data.bones}
    target = {k: Vector((-x, z, y)) for k, (x, y, z) in joints.items()}
    names = [joint(g) for g in body.vertex_groups]
    assert set(names) == set(joints)
    delta = {k: p - old[k]*SCALE for k, p in target.items()}
    inv = body.matrix_world.inverted()
    for v in body.data.vertices:
        local = body.matrix_world @ v.co
        p = local*SCALE
        for group in v.groups:
            p += delta[names[group.group]] * group.weight
        # Keep the boot soles flat across the toe and heel weight transition.
        if local.z < .13:
            p.z += (max(0, local.z-.004)*SCALE - p.z)*min(1, (.13-local.z)/.09)
        v.co = inv @ p
    body.data.update()
    active(rig)
    bpy.ops.object.mode_set(mode='EDIT')
    inv = rig.matrix_world.inverted()
    bones = rig.data.edit_bones
    # The terminal bones have no weights or clip channels.
    for b in bones:
        b.use_connect = False
        if joint(b) not in target:
            target[joint(b)] = old[joint(b)]*SCALE + delta[joint(b.parent)]
    endpoints = {}
    for b in bones:
        tail = rig.matrix_world @ b.tail
        tip = min(b.children, key=lambda c: (old[joint(c)] - tail).length, default=None)
        end = (target[joint(tip)] if tip and (old[joint(tip)]-tail).length < .002
               else target[joint(b)] + (tail-old[joint(b)])*SCALE)
        endpoints[b.name] = inv @ target[joint(b)], inv @ end
    for name, (head, tail) in endpoints.items():
        bones[name].head, bones[name].tail = head, tail
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in rig.data.bones:
        assert (rig.matrix_world @ b.head_local - target[joint(b)]).length < 1e-5


def texture(body):
    source = bpy.data.images['akai_diffuse.png']
    assert source.packed_file
    source.scale(1024, 1024)
    source.file_format = 'WEBP'
    path = ASSETS / 'akai-diffuse.webp'
    source.save(filepath=str(path), quality=87, save_copy=True)
    img = bpy.data.images.load(str(path))
    img.pack()
    img.filepath = '//../../assets/' + path.name
    for packed in img.packed_files:
        packed.filepath = img.filepath
    # The FBX references a normal texture that is not embedded.
    material = bpy.data.materials.new('Akai')
    material.use_nodes = True
    tree = material.node_tree
    shader = tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = .65
    shader.inputs['Specular IOR Level'].default_value = .24
    node = tree.nodes.new('ShaderNodeTexImage')
    node.location = (-530, 330)
    node.image = img
    tree.links.new(node.outputs['Color'], shader.inputs['Base Color'])
    body.data.materials[0] = material
    bpy.data.orphans_purge(do_recursive=True)
    assert len(bpy.data.images) == 1 and img.packed_file


def xyz(v):
    return (-v.x, v.z, v.y)


def export(body, joints):
    mesh = body.data
    world = body.matrix_world
    rotation = world.to_3x3().normalized()
    mapping = [list(joints).index(joint(g)) for g in body.vertex_groups]
    skin = []
    points = [xyz(world @ v.co) for v in mesh.vertices]
    for v in mesh.vertices:
        pairs = sorted(((g.weight, mapping[g.group]) for g in v.groups if g.weight > 0), reverse=True)
        assert 0 < len(pairs) <= 4
        weights, ids = zip(*(pairs + [(0, 0)]*(4-len(pairs))))
        packed = [round(255*w/sum(weights)) for w in weights]
        packed[0] += 255 - sum(packed)
        skin.append((ids, packed))
    # Cull only the hood, head and arrows in the wall camera. Clip the arm
    # ranges below the shoulder seams for the standard first-person view.
    mesh.calc_loop_triangles()
    uv = mesh.uv_layers.active.data
    sections = {k: [] for k in ('left', 'right', 'lower', 'torso', 'upper')}
    lut = {}
    pos, tex, norm, index, weight = [], [], [], [], []
    for tri in mesh.loop_triangles:
        x, y, z = (sum(points[i][axis] for i in tri.vertices)/3 for axis in range(3))
        if y > 1.489 and abs(x) < .242:
            part = 'upper'
        elif y < 1.26:
            part = 'lower'
        elif abs(x) > .265:
            part = 'left' if x < 0 else 'right'
        else:
            part = 'torso'
        for corner in tri.loops:
            loop = mesh.loops[corner]
            i = loop.vertex_index
            n = tuple(round(c*127) for c in xyz(rotation @ loop.normal))
            st = tuple(round(c*65535) for c in uv[corner].uv)
            key = (i, n, st)
            if key not in lut:
                lut[key] = len(pos)
                pos.append(points[i])
                tex.append(st)
                norm.append(n)
                index.append(skin[i][0])
                weight.append(skin[i][1])
            sections[part].append(lut[key])
    assert len(pos) < 65536 and np.max(np.abs(pos)) < 2
    assert np.min(tex) >= 0 and np.max(tex) < 65536
    ranges = {k: len(v) for k, v in sections.items()}
    meta = json.dumps(dict(vertices=len(pos), joints=joints, ranges=ranges),
                      separators=(',', ':')).encode()
    meta += b' ' * (-len(meta) % 4)
    with (ASSETS / 'akai.bin').open('wb') as f:
        f.write(struct.pack('<4sI', b'AKAI', len(meta)))
        f.write(meta)
        np.rint(np.array(pos)*16384).astype('<i2').tofile(f)
        np.array(tex, '<u2').tofile(f)
        np.array(norm, 'i1').tofile(f)
        np.array(index, 'u1').tofile(f)
        np.array(weight, 'u1').tofile(f)
        if f.tell() % 2:
            f.write(bytes(1))
        for block in sections.values():
            np.array(block, '<u2').tofile(f)
    print('Vertices:', len(pos), 'indices:', ranges, 'bounds:', np.min(pos, 0), np.max(pos, 0))


def save(body, rig):
    active(body)
    body.select_set(False)
    rig.data.display_type = 'STICK'
    rig.hide_set(True)
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.overlay.show_overlays = False
            space.shading.type = 'MATERIAL'
            space.shading.studio_light = 'studio.exr'
            view = space.region_3d
            view.view_rotation = Quaternion((1, 0, 0), math.pi/2)
            view.view_location = (0, 0, .90)
            view.view_distance = 3.02
            view.view_perspective = 'ORTHO'
    BLEND.parent.mkdir(parents=True, exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True, relative_remap=False)


def build(src):
    ref = (ASSETS / 'ch36.bin').read_bytes()
    joints = json.loads(ref[8:8+struct.unpack_from('<I', ref, 4)[0]])['joints']
    with tempfile.TemporaryDirectory() as temp:
        fbx = Path(temp) / 'Akai.fbx'
        shutil.copyfile(src, fbx)
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.wm.fbx_import(filepath=str(fbx), use_anim=False, use_custom_props=False)
        body = bpy.data.objects['Akai']
        rig = body.find_armature()
        optimize(body)
        rebind(body, rig, joints)
        texture(body)
        export(body, joints)
        save(body, rig)
        portrait(rig)


def portrait(rig):
    rig.hide_set(False)
    bones = {joint(b): b for b in rig.pose.bones}

    def rotate(name, axis, degrees):
        b = bones[name]
        q = (rig.matrix_world @ b.bone.matrix_local).to_quaternion()
        b.rotation_mode = 'QUATERNION'
        b.rotation_quaternion @= q.inverted() @ Quaternion(axis, math.radians(degrees)) @ q

    for side, sign in [('Left', 1), ('Right', -1)]:
        rotate(side+'Arm', (0, 1, 0), sign*71)
        rotate(side+'Arm', (1, 0, 0), 10)
        rotate(side+'ForeArm', (0, 0, 1), -sign*30)
        rotate(side+'Hand', (1, 0, 0), sign*30)
        for finger in ['Index', 'Middle', 'Ring', 'Pinky']:
            for i in range(1, 4):
                rotate(side+'Hand'+finger+str(i), (0, 1, 0), sign*(19+3*i))
    rotate('Head', (0, 0, 1), -15)
    rotate('Head', (1, 0, 0), -5)
    rotate('Spine2', (0, 0, 1), 6)
    bpy.context.view_layer.update()
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 1
    scene.cycles.glossy_bounces = 2
    scene.render.film_transparent = True
    scene.world = bpy.data.worlds.new('Grey')
    scene.world.use_nodes = True
    back = scene.world.node_tree.nodes.get('Background')
    back.inputs[0].default_value = (.39, .43, .5, 1)
    back.inputs[1].default_value = .43
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'

    def place(data, pos, target):
        o = bpy.data.objects.new(data.name, data)
        scene.collection.objects.link(o)
        o.location = pos
        o.rotation_euler = (Vector(target)-o.location).to_track_quat('-Z', 'Y').to_euler()
        return o

    def light(name, pos, power, size, color):
        data = bpy.data.lights.new(name, 'AREA')
        data.energy, data.size, data.color = power, size, color
        data.shape = 'DISK'
        place(data, pos, (0, 0, 1.35))

    light('Key', (.5, -2, 3.5), 165, 1.9, (1, .93, .84))
    light('Rim', (1.25, 1.8, 2.7), 300, 1.25, (.69, .86, 1))
    light('Gold', (-1.35, .6, 2.), 135, 1.3, (1, .78, .55))
    light('Fill', (.7, -1.65, 1.33), 48, 1.5, (.69, .82, 1))
    cam = bpy.data.cameras.new('Portrait')
    cam.type, cam.ortho_scale = 'ORTHO', 1.085
    scene.camera = place(cam, (-1.95, -5.5, 1.17), (0, 0, 1.25))
    scene.render.resolution_x = 560
    scene.render.resolution_y = 672
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.quality = 91
    scene.render.filepath = str(ASSETS / 'portrait-akai.webp')
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    build(Path(sys.argv[sys.argv.index('--')+1]).resolve())
