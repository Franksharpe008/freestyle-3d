import bpy
import math
import random
from pathlib import Path

OUTPUT = Path('/Users/franksharpe/clawd/projects/freestyle-3d/assets/freestyle-scene.glb')
SEED = 42
random.seed(SEED)


def set_input(node, name, value):
    socket = node.inputs.get(name)
    if socket is not None:
        socket.default_value = value


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_principled(name, *, color, rough=0.7, metal=0.0, subsurface=0.0, alpha=1.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new('ShaderNodeOutputMaterial')
    out.location = (280, 0)
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.location = (0, 0)

    set_input(bsdf, 'Base Color', color)
    set_input(bsdf, 'Roughness', rough)
    set_input(bsdf, 'Metallic', metal)
    set_input(bsdf, 'Alpha', alpha)
    set_input(bsdf, 'Subsurface Weight', subsurface)

    if emission is not None:
        set_input(bsdf, 'Emission Color', emission)
        set_input(bsdf, 'Emission Strength', emission_strength)

    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])

    if alpha < 0.999:
        mat.blend_method = 'BLEND'
        if hasattr(mat, 'shadow_method'):
            mat.shadow_method = 'HASHED'
        if hasattr(mat, 'surface_render_method'):
            mat.surface_render_method = 'DITHERED'

    return mat


def make_ground_material():
    mat = bpy.data.materials.new(name='GroundGradient')
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new('ShaderNodeOutputMaterial')
    out.location = (720, 20)
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.location = (500, 20)
    texcoord = nt.nodes.new('ShaderNodeTexCoord')
    texcoord.location = (-620, 140)
    mapping = nt.nodes.new('ShaderNodeMapping')
    mapping.location = (-420, 140)
    separate = nt.nodes.new('ShaderNodeSeparateXYZ')
    separate.location = (-240, 140)
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.location = (-40, 140)
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.location = (-240, -60)
    mix = nt.nodes.new('ShaderNodeMix')
    mix.location = (240, 30)

    mapping.inputs['Scale'].default_value = (0.06, 0.06, 0.06)
    ramp.color_ramp.elements[0].position = 0.28
    ramp.color_ramp.elements[0].color = (0.12, 0.25, 0.14, 1.0)
    ramp.color_ramp.elements[1].position = 0.83
    ramp.color_ramp.elements[1].color = (0.39, 0.28, 0.17, 1.0)
    noise.inputs['Scale'].default_value = 3.2
    noise.inputs['Detail'].default_value = 5.0
    noise.inputs['Roughness'].default_value = 0.55

    mix.data_type = 'RGBA'
    mix.blend_type = 'MIX'
    mix.inputs['Factor'].default_value = 0.2

    set_input(bsdf, 'Roughness', 0.92)
    set_input(bsdf, 'Subsurface Weight', 0.05)

    nt.links.new(texcoord.outputs['Object'], mapping.inputs['Vector'])
    nt.links.new(mapping.outputs['Vector'], separate.inputs['Vector'])
    nt.links.new(separate.outputs['Y'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], mix.inputs['A'])
    nt.links.new(noise.outputs['Color'], mix.inputs['B'])
    nt.links.new(mix.outputs['Result'], bsdf.inputs['Base Color'])
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])

    return mat


def apply_material(obj, mat):
    if len(obj.data.materials):
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def shade_smooth(obj):
    if obj.type == 'MESH':
        for poly in obj.data.polygons:
            poly.use_smooth = True


def add_cycles_rotation(obj, axis_index):
    if obj.animation_data is None or obj.animation_data.action is None:
        return
    for fc in obj.animation_data.action.fcurves:
        if fc.data_path == 'rotation_euler' and fc.array_index == axis_index:
            fc.modifiers.new(type='CYCLES')


def keyframe_rotation_loop(obj, base_rot, amp, phase, axis_index=1):
    obj.rotation_mode = 'XYZ'
    obj.rotation_euler = list(base_rot)
    points = [(1, 0.0), (60, 1.0), (120, 0.0), (180, -1.0), (240, 0.0)]
    for frame, wave in points:
        rot = list(base_rot)
        rot[axis_index] = base_rot[axis_index] + amp * math.sin(phase + wave * math.pi / 2.0)
        obj.rotation_euler = rot
        obj.keyframe_insert(data_path='rotation_euler', frame=frame)
    add_cycles_rotation(obj, axis_index)


def keyframe_location_linear(obj, start, end):
    obj.location = start
    obj.keyframe_insert(data_path='location', frame=1)
    obj.location = end
    obj.keyframe_insert(data_path='location', frame=240)
    if obj.animation_data and obj.animation_data.action:
        for fc in obj.animation_data.action.fcurves:
            if fc.data_path == 'location':
                for kp in fc.keyframe_points:
                    kp.interpolation = 'LINEAR'
                fc.modifiers.new(type='CYCLES')


def build_scene():
    clear_scene()
    scene = bpy.context.scene
    scene.frame_start = 1
    scene.frame_end = 240
    scene.render.fps = 30

    far_layer = bpy.data.objects.new('Layer_Far', None)
    mid_layer = bpy.data.objects.new('Layer_Mid', None)
    fore_layer = bpy.data.objects.new('Layer_Fore', None)
    cloud_layer = bpy.data.objects.new('Layer_Clouds', None)
    for layer in (far_layer, mid_layer, fore_layer, cloud_layer):
        bpy.context.scene.collection.objects.link(layer)

    ground_mat = make_ground_material()
    mountain_far_mat = make_principled('MountainFar', color=(0.28, 0.35, 0.56, 1), rough=0.95)
    mountain_mid_mat = make_principled('MountainMid', color=(0.23, 0.30, 0.42, 1), rough=0.92)
    hill_mat = make_principled('HillMat', color=(0.18, 0.34, 0.16, 1), rough=0.88, subsurface=0.05)
    bark_mat = make_principled('Bark', color=(0.30, 0.20, 0.11, 1), rough=0.9)
    pine_mat = make_principled('Pine', color=(0.10, 0.30, 0.13, 1), rough=0.82, subsurface=0.12)
    oak_leaf_mat = make_principled('OakLeaf', color=(0.29, 0.41, 0.14, 1), rough=0.8, subsurface=0.18)
    stylized_leaf_mat = make_principled('StylizedLeaf', color=(0.42, 0.46, 0.18, 1), rough=0.78, subsurface=0.16)
    cloud_mat = make_principled('CloudSoft', color=(0.88, 0.93, 0.99, 1), rough=0.38, subsurface=0.22, alpha=0.66)
    haze_mat = make_principled('AtmosHaze', color=(0.45, 0.58, 0.72, 1), rough=0.55, alpha=0.26)

    # Ground base
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=58, y_subdivisions=58, size=22, location=(0, 0, -0.55))
    ground = bpy.context.active_object
    ground.name = 'Ground'
    apply_material(ground, ground_mat)
    shade_smooth(ground)
    ground.parent = fore_layer

    disp = ground.modifiers.new('GroundUndulation', 'DISPLACE')
    tex = bpy.data.textures.new('GroundClouds', type='CLOUDS')
    tex.noise_scale = 1.9
    tex.noise_depth = 2
    disp.texture = tex
    disp.strength = 0.32
    disp.mid_level = 0.45

    # Atmospheric haze planes (fake volumetric depth)
    for idx, y in enumerate((-10.5, -13.2, -16.0)):
        bpy.ops.mesh.primitive_plane_add(size=20, location=(0, y, 2.5 + idx * 0.4), rotation=(math.radians(90), 0, 0))
        haze = bpy.context.active_object
        haze.name = f'Haze_{idx:02d}'
        apply_material(haze, haze_mat)
        haze.parent = far_layer

    # Distant mountains
    far_positions = [(-13, -18, 3.2, 5.0), (-8, -16, 2.8, 4.4), (-2, -19, 3.4, 5.6), (5, -17, 3.0, 4.6), (11, -18, 3.2, 5.1)]
    for i, (x, y, z, s) in enumerate(far_positions):
        bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=1.0, radius2=0.03, depth=3.4, location=(x, y, z))
        m = bpy.context.active_object
        m.scale = (s * 0.8, s * 0.8, s)
        m.name = f'Mountain_Far_{i:02d}'
        apply_material(m, mountain_far_mat)
        shade_smooth(m)
        m.parent = far_layer

    mid_positions = [(-12, -10.5, 2.1, 3.6), (-6, -9.4, 1.8, 3.0), (0, -11.0, 2.3, 3.8), (6, -9.5, 2.0, 3.1), (12, -10.4, 2.2, 3.5)]
    for i, (x, y, z, s) in enumerate(mid_positions):
        bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=1.0, radius2=0.02, depth=2.6, location=(x, y, z))
        m = bpy.context.active_object
        m.scale = (s * 0.7, s * 0.7, s)
        m.name = f'Mountain_Mid_{i:02d}'
        apply_material(m, mountain_mid_mat)
        shade_smooth(m)
        m.parent = mid_layer

    # Rolling hills
    for i in range(7):
        x = -13 + i * 4.2
        y = -6.6 - (i % 2) * 0.7
        z = -0.1
        bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=10, radius=1.55, location=(x, y, z))
        hill = bpy.context.active_object
        hill.scale = (1.8, 1.5, 0.85)
        hill.name = f'Hill_{i:02d}'
        apply_material(hill, hill_mat)
        shade_smooth(hill)
        hill.parent = mid_layer

    tree_rigs = []

    def add_pine(location, scale=1.0):
        rig = bpy.data.objects.new(f'TreeRig_Pine_{len(tree_rigs):02d}', None)
        bpy.context.scene.collection.objects.link(rig)
        rig.location = location
        rig.parent = mid_layer

        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.14 * scale, depth=1.1 * scale, location=location)
        trunk = bpy.context.active_object
        trunk.location.z += 0.55 * scale
        apply_material(trunk, bark_mat)
        trunk.parent = rig

        for i, radius in enumerate((0.65, 0.52, 0.38)):
            bpy.ops.mesh.primitive_cone_add(vertices=9, radius1=radius * scale, radius2=0.04, depth=(1.1 - i * 0.12) * scale, location=location)
            leaves = bpy.context.active_object
            leaves.location.z += (1.0 + i * 0.45) * scale
            apply_material(leaves, pine_mat)
            shade_smooth(leaves)
            leaves.parent = rig

        tree_rigs.append(rig)

    def add_oak(location, scale=1.0):
        rig = bpy.data.objects.new(f'TreeRig_Oak_{len(tree_rigs):02d}', None)
        bpy.context.scene.collection.objects.link(rig)
        rig.location = location
        rig.parent = fore_layer

        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.16 * scale, depth=1.2 * scale, location=location)
        trunk = bpy.context.active_object
        trunk.location.z += 0.6 * scale
        apply_material(trunk, bark_mat)
        trunk.parent = rig

        for dx, dy, dz, r in ((0, 0, 1.45, 0.72), (0.38, 0.12, 1.3, 0.56), (-0.34, -0.14, 1.32, 0.54)):
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=r * scale, location=location)
            leaf = bpy.context.active_object
            leaf.location.x += dx * scale
            leaf.location.y += dy * scale
            leaf.location.z += dz * scale
            apply_material(leaf, oak_leaf_mat)
            shade_smooth(leaf)
            leaf.parent = rig

        tree_rigs.append(rig)

    def add_stylized(location, scale=1.0):
        rig = bpy.data.objects.new(f'TreeRig_Stylized_{len(tree_rigs):02d}', None)
        bpy.context.scene.collection.objects.link(rig)
        rig.location = location
        rig.parent = fore_layer

        bpy.ops.mesh.primitive_cylinder_add(vertices=7, radius=0.12 * scale, depth=1.0 * scale, location=location)
        trunk = bpy.context.active_object
        trunk.location.z += 0.5 * scale
        apply_material(trunk, bark_mat)
        trunk.parent = rig

        for i, r in enumerate((0.50, 0.38, 0.28)):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=9, radius=r * scale, location=location)
            blob = bpy.context.active_object
            blob.location.z += (1.12 + i * 0.36) * scale
            blob.location.x += (0.09 if i % 2 else -0.06) * scale
            apply_material(blob, stylized_leaf_mat)
            shade_smooth(blob)
            blob.parent = rig

        tree_rigs.append(rig)

    # Midground pines
    for i in range(12):
        x = -13 + i * 2.3 + random.uniform(-0.25, 0.25)
        y = -4.4 + random.uniform(-0.8, 0.8)
        scale = random.uniform(0.88, 1.22)
        add_pine((x, y, -0.2), scale)

    # Foreground hero trees (rule-of-thirds anchors)
    add_oak((-6.3, -0.9, -0.2), 1.4)
    add_oak((5.4, -1.0, -0.2), 1.3)
    add_stylized((-2.7, 1.2, -0.2), 1.45)
    add_stylized((2.9, 1.0, -0.2), 1.3)
    add_pine((8.6, 0.5, -0.2), 1.25)
    add_pine((-8.8, 0.3, -0.2), 1.15)

    # Cloud rigs
    cloud_rigs = []
    for idx in range(7):
        rig = bpy.data.objects.new(f'CloudRig_{idx:02d}', None)
        bpy.context.scene.collection.objects.link(rig)
        rig.parent = cloud_layer
        x = -14 + idx * 4.6 + random.uniform(-1.0, 1.0)
        y = -9.5 + random.uniform(-3.8, 2.2)
        z = 8.2 + random.uniform(-0.8, 1.2)
        rig.location = (x, y, z)
        rig.scale = (random.uniform(1.1, 1.9), random.uniform(0.8, 1.4), random.uniform(0.55, 0.9))

        puff_count = random.randint(3, 5)
        for j in range(puff_count):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=random.uniform(0.55, 1.0), location=rig.location)
            puff = bpy.context.active_object
            puff.location.x += random.uniform(-1.2, 1.2)
            puff.location.y += random.uniform(-0.6, 0.6)
            puff.location.z += random.uniform(-0.24, 0.24)
            apply_material(puff, cloud_mat)
            shade_smooth(puff)
            puff.parent = rig

        cloud_rigs.append(rig)

    # Layered parallax and cloud drift
    keyframe_location_linear(far_layer, (0.0, 0.0, 0.0), (0.9, 0.0, 0.0))
    keyframe_location_linear(mid_layer, (0.0, 0.0, 0.0), (-0.55, 0.0, 0.0))
    keyframe_location_linear(fore_layer, (0.0, 0.0, 0.0), (0.32, 0.0, 0.0))

    for idx, rig in enumerate(cloud_rigs):
        delta = 6.5 + idx * 0.7
        start = rig.location.copy()
        end = (start.x + delta, start.y + 0.15 * ((idx % 3) - 1), start.z)
        keyframe_location_linear(rig, start, end)

    for i, rig in enumerate(tree_rigs):
        amp = math.radians(random.uniform(1.0, 2.8))
        phase = i * 0.47
        keyframe_rotation_loop(rig, (0.0, 0.0, 0.0), amp=amp, phase=phase, axis_index=1)

    # Lighting for authored look (baked into vertex/material feel for preview and blender validation)
    bpy.ops.object.light_add(type='SUN', location=(8, -2, 11))
    sun = bpy.context.active_object
    sun.data.energy = 2.2
    sun.data.color = (1.0, 0.95, 0.84)

    bpy.ops.object.light_add(type='AREA', location=(-8, 4, 4))
    area_cool = bpy.context.active_object
    area_cool.data.energy = 170
    area_cool.data.color = (0.50, 0.66, 1.0)

    bpy.ops.object.light_add(type='AREA', location=(6, 5, 3.5))
    area_warm = bpy.context.active_object
    area_warm.data.energy = 140
    area_warm.data.color = (1.0, 0.72, 0.48)

    bpy.ops.object.camera_add(location=(0, 7.8, 4.0), rotation=(math.radians(73), 0.0, math.pi))
    cam = bpy.context.active_object
    cam.name = 'AuthorCamera'
    scene.camera = cam

    scene.world = bpy.data.worlds.new('World')
    world = scene.world
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value = (0.04, 0.07, 0.14, 1.0)
    bg.inputs[1].default_value = 0.9


def export_glb(path: Path):
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format='GLB',
        use_visible=True,
        export_apply=True,
        export_cameras=False,
        export_lights=False,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
        export_vertex_color='NONE',
        export_materials='EXPORT',
        export_animations=True,
        export_frame_range=True,
        export_frame_step=1,
        export_force_sampling=True,
        export_optimize_animation_size=True,
        export_anim_slide_to_zero=True,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=10,
        export_keep_originals=False,
    )


if __name__ == '__main__':
    build_scene()
    export_glb(OUTPUT)
    print(f'Exported: {OUTPUT}')
    print(f'Objects: {len(bpy.data.objects)}')
    print(f'Actions: {len(bpy.data.actions)}')
