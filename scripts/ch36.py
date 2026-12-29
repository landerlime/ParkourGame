"""Blender 5.3 offline conversion for the Ch36 runner.
blender -b --factory-startup --disable-autoexec --python-exit-code 1 \
  --python scripts/ch36.py -- path/to/Ch36_nonPBR.fbx path/to/Running.fbx assets
Only temporary copies are imported. No source files, external paths or FBX
reader are needed by the game. Blender's bind space is Z up and -Y forward.
"""
import json
from pathlib import Path
import shutil
import struct
import sys
import tempfile

import bpy
import numpy as np
from mathutils import Matrix


GAME = Matrix(((-1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


def xyz(v):
    return (-v.x, v.z, v.y)


def quantize_influences(vertex, height, groups):
    influences = {g.group: g.weight for g in vertex.groups if g.weight > 0}
    # Keep the contact patch rigid as the ankle bends on slopes. Only the
    # lower part of the heel needs correcting, the calf retains its weights.
    if height < .13:
        t = min(1., max(0., (height-.067)/.063))
        for name in ('Right', 'Left'):
            shin, foot = groups[name+'Leg'], groups[name+'Foot']
            if shin in influences:
                moved = influences[shin]*(1-t*t*(3-2*t))
                influences[shin] -= moved
                influences[foot] = influences.get(foot, 0)+moved
    best = sorted(influences, key=influences.get, reverse=True)[:4]
    total = sum(influences[j] for j in best)
    weights = [round(255*influences[j]/total) for j in best]
    weights[0] += 255-sum(weights)
    return best+[0]*(4-len(best)), weights+[0]*(4-len(weights))


def export_mesh(obj, arm, dest):
    mesh = obj.data
    mesh.calc_tangents()
    world = obj.matrix_world
    rotation = world.to_3x3().normalized()
    groups = {g.name.split(':')[-1]: g.index for g in obj.vertex_groups}
    joints = {name: [round(v, 6) for v in xyz(arm.matrix_world @
              arm.data.bones[obj.vertex_groups[idx].name].head_local)]
              for name, idx in groups.items()}
    assert len(groups) < 256 and 'RightHandIndex3' in joints and 'LeftFoot' in joints
    points = [xyz(world @ v.co) for v in mesh.vertices]
    skin = [quantize_influences(v, points[v.index][1], groups) for v in mesh.vertices]
    uv = mesh.uv_layers.active.data
    # One vertex stream for the entire body, shared by three first-person
    # ranges and the full third-person silhouette. Retain split UV seams.
    ranges = {key: [] for key in ('left', 'right', 'lower', 'upper')}
    lut = {}
    positions, normals, tangents, uvs, indices, weights = [], [], [], [], [], []
    for face in mesh.loop_triangles:
        x, y = (sum(points[i][axis] for i in face.vertices)/3 for axis in (0, 1))
        section = 'lower' if y < 1.30 else 'left' if x < -.265 else 'right' if x > .265 else 'upper'
        for corner in face.loops:
            loop = mesh.loops[corner]
            i = loop.vertex_index
            normal = tuple(round(c*127) for c in xyz(rotation @ loop.normal))
            tangent = tuple(round(c*127) for c in xyz(rotation @ loop.tangent))+(int(loop.bitangent_sign)*127,)
            st = tuple(round(c*65535) for c in uv[corner].uv)
            key = (i, st, normal, tangent)
            if key not in lut:
                lut[key] = len(positions)
                positions.append(points[i])
                normals.append(normal)
                tangents.append(tangent)
                uvs.append(st)
                indices.append(skin[i][0])
                weights.append(skin[i][1])
            ranges[section].append(lut[key])

    count = len(positions)
    assert count < 65536 and max(abs(c) for p in positions for c in p) < 2
    metadata = json.dumps(dict(vertices=count, joints=joints,
                          ranges={k: len(v) for k,v in ranges.items()}),
                          separators=(',', ':')).encode()
    metadata += b' ' * (-len(metadata) % 4)
    with dest.open('wb') as f:
        f.write(struct.pack('<4sI', b'CH36', len(metadata)))
        f.write(metadata)
        np.rint(np.array(positions)*16384).astype('<i2').tofile(f)
        np.array(uvs, '<u2').tofile(f)
        np.array(normals, 'i1').tofile(f)
        np.array(tangents, 'i1').tofile(f)
        np.array(indices, 'u1').tofile(f)
        np.array(weights, 'u1').tofile(f)
        if f.tell() % 2:
            f.write(b'\0')
        for block in ranges.values():
            np.array(block, '<u2').tofile(f)
    print(count, 'vertices,', len(joints), 'weighted joints, triangles by view',
          {k: len(v)//3 for k, v in ranges.items()}, dest.stat().st_size, 'bytes')
    return {name: (GAME @ arm.matrix_world @ arm.data.bones[
            obj.vertex_groups[i].name].matrix_local).to_quaternion().inverted()
            for name, i in groups.items()}


def export_run(path, bind, dest):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.wm.fbx_import(filepath=str(path), use_anim=True, use_custom_props=False)
    scene = bpy.context.scene
    rig = next(o for o in scene.objects if o.type == 'ARMATURE')
    bones = {b.name.split(':')[-1]: b for b in rig.pose.bones}
    first, last = map(round, rig.animation_data.action.frame_range)
    count = last-first
    seconds = count * scene.render.fps_base / scene.render.fps
    assert count > 1 and not bind.keys()-bones.keys()
    # Running.fbx and Ch36 share the same Mixamo joint axes, but the
    # mesh's bind pose is not the animation file's straight T stance.
    # Store world-space joint rotations relative to the actual skin bind.
    frames = []
    for frame in range(first, last+1):
        scene.frame_set(frame)
        matrices = []
        for key, inverse in bind.items():
            m = GAME @ rig.matrix_world @ bones[key].matrix
            q = m.to_quaternion() @ inverse
            q.normalize()
            matrices.append([*m.translation, q.x, q.y, q.z, q.w])
        frames.append(matrices)
    samples = np.asarray(frames)
    root = list(bind).index('Hips')
    drift = samples[-1, root, :3]-samples[0, root, :3]
    # Horizontal translation belongs to the controller. Preserve hip sway,
    # vertical bounce and the source timing. Frame 'last' repeats the first.
    drift[1] = 0
    samples[:, :, :3] -= np.linspace(0, 1, count+1)[:,None,None]*drift
    assert np.max(np.abs(samples[-1,:,:3]-samples[0,:,:3])) < .03
    samples = samples[:-1]
    assert np.max(np.abs(samples[:,:,:3])) < 2
    samples[:,:,:3] *= 16384
    samples[:,:,3:] *= 32767
    with dest.open('wb') as f:
        f.write(struct.pack('<4sHHf', b'RUN1', count, len(bind), seconds))
        np.rint(samples).astype('<i2').tofile(f)
    print('Running:', count, 'loop frames,', seconds, 'seconds,', dest.stat().st_size, 'bytes')


def convert(src, run, out):
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as work:
        local = Path(work)/'source.fbx'
        shutil.copyfile(src, local)
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.wm.fbx_import(filepath=str(local), use_anim=False, use_custom_props=False)
        obj = bpy.data.objects['Ch36']
        bind = export_mesh(obj, obj.find_armature(), out/'ch36.bin')
        # The skin specular map is constant. Bake that coefficient into
        # the shader and ship only the color and tangent-space detail.
        for name, size, quality in [('Diffuse', 2048, 88), ('Normal', 1536, 89)]:
            image = bpy.data.images['Ch36_1001_'+name+'.png']
            assert image.packed_file and image.size[0] >= size
            image.scale(size, size)
            image.file_format = 'WEBP'
            target = out/('ch36-'+name.lower()+'.webp')
            image.save(filepath=str(target), quality=quality, save_copy=True)
            print(target.name, target.stat().st_size, 'bytes')
        motion = Path(work)/'running.fbx'
        shutil.copyfile(run, motion)
        export_run(motion, bind, out/'running.bin')


if __name__ == '__main__':
    convert(*(Path(p).resolve() for p in sys.argv[sys.argv.index('--')+1:]))
