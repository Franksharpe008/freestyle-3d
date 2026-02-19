import bpy
import os
from math import radians

OUT_DIR = "/Users/franksharpe/clawd/projects/freestyle-3d/public/assets/runner"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for block in bpy.data.meshes:
        if block.users == 0:
            bpy.data.meshes.remove(block)
    for block in bpy.data.materials:
        if block.users == 0:
            bpy.data.materials.remove(block)


def emissive_mat(name, base=(0.3, 0.6, 1.0, 1.0), glow=(0.3, 0.9, 1.0, 1.0), strength=2.0, rough=0.25, metal=0.1):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    for n in list(nodes):
        nodes.remove(n)

    out = nodes.new(type='ShaderNodeOutputMaterial')
    bsdf = nodes.new(type='ShaderNodeBsdfPrincipled')
    add = nodes.new(type='ShaderNodeAddShader')
    emit = nodes.new(type='ShaderNodeEmission')

    bsdf.inputs['Base Color'].default_value = base
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    emit.inputs['Color'].default_value = glow
    emit.inputs['Strength'].default_value = strength

    links.new(bsdf.outputs['BSDF'], add.inputs[0])
    links.new(emit.outputs['Emission'], add.inputs[1])
    links.new(add.outputs['Shader'], out.inputs['Surface'])
    return mat


def export_selected(path):
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
    )


def build_player():
    clear_scene()

    body_mat = emissive_mat("PlayerBody", (0.22, 0.95, 1.0, 1.0), (0.16, 0.75, 0.85, 1.0), 1.8, 0.2)
    trim_mat = emissive_mat("PlayerTrim", (1.0, 0.34, 0.6, 1.0), (0.9, 0.2, 0.45, 1.0), 2.4, 0.15)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 1.3))
    torso = bpy.context.active_object
    torso.scale = (0.45, 0.32, 0.65)
    torso.data.materials.append(body_mat)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 2.15))
    head = bpy.context.active_object
    head.scale = (0.29, 0.29, 0.29)
    head.data.materials.append(trim_mat)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-0.18, 0, 0.55))
    leg_l = bpy.context.active_object
    leg_l.scale = (0.14, 0.14, 0.42)
    leg_l.data.materials.append(body_mat)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.18, 0, 0.55))
    leg_r = bpy.context.active_object
    leg_r.scale = (0.14, 0.14, 0.42)
    leg_r.data.materials.append(body_mat)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 1.72))
    visor = bpy.context.active_object
    visor.scale = (0.34, 0.08, 0.09)
    visor.data.materials.append(trim_mat)

    for obj in [torso, head, leg_l, leg_r, visor]:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = torso
    bpy.ops.object.join()

    combined = bpy.context.active_object
    combined.name = "RunnerPlayer"
    combined.rotation_euler = (0, radians(90), 0)

    export_selected(os.path.join(OUT_DIR, "runner_player.glb"))


def build_block_obstacle():
    clear_scene()
    mat = emissive_mat("ObstacleBlock", (1.0, 0.35, 0.5, 1.0), (0.85, 0.18, 0.34, 1.0), 1.9, 0.28)
    edge = emissive_mat("ObstacleEdge", (1.0, 0.84, 0.2, 1.0), (0.95, 0.78, 0.1, 1.0), 2.6, 0.1)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 1.4))
    block = bpy.context.active_object
    block.scale = (0.86, 0.86, 1.25)
    block.data.materials.append(mat)

    bpy.ops.mesh.primitive_torus_add(location=(0, 0, 1.4), major_radius=0.78, minor_radius=0.06)
    ring = bpy.context.active_object
    ring.rotation_euler = (radians(90), 0, 0)
    ring.data.materials.append(edge)

    for obj in [block, ring]:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = block
    bpy.ops.object.join()

    export_selected(os.path.join(OUT_DIR, "runner_obstacle_block.glb"))


def build_drone_obstacle():
    clear_scene()
    core = emissive_mat("DroneCore", (1.0, 0.88, 0.34, 1.0), (1.0, 0.75, 0.1, 1.0), 2.2, 0.2)
    wing = emissive_mat("DroneWing", (0.5, 0.75, 1.0, 1.0), (0.28, 0.55, 0.95, 1.0), 1.8, 0.25)

    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.45, location=(0, 0, 0.0))
    body = bpy.context.active_object
    body.data.materials.append(core)

    for x in (-0.65, 0.65):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(x, 0, 0))
        arm = bpy.context.active_object
        arm.scale = (0.34, 0.05, 0.05)
        arm.data.materials.append(wing)

    for y in (-0.65, 0.65):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, y, 0))
        arm = bpy.context.active_object
        arm.scale = (0.05, 0.34, 0.05)
        arm.data.materials.append(wing)

    for obj in bpy.context.scene.objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()

    combined = bpy.context.active_object
    combined.rotation_euler = (radians(90), 0, 0)

    export_selected(os.path.join(OUT_DIR, "runner_obstacle_drone.glb"))


def build_pickup():
    clear_scene()
    gem = emissive_mat("PickupGem", (0.56, 1.0, 0.44, 1.0), (0.32, 0.9, 0.32, 1.0), 2.7, 0.12)
    aura = emissive_mat("PickupAura", (0.5, 1.0, 0.9, 0.7), (0.4, 0.95, 0.82, 1.0), 2.0, 0.03)

    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.32, location=(0, 0, 0))
    token = bpy.context.active_object
    token.data.materials.append(gem)

    bpy.ops.mesh.primitive_torus_add(location=(0, 0, 0), major_radius=0.5, minor_radius=0.06)
    ring = bpy.context.active_object
    ring.rotation_euler = (radians(90), 0, 0)
    ring.data.materials.append(aura)

    for obj in [token, ring]:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = token
    bpy.ops.object.join()

    export_selected(os.path.join(OUT_DIR, "runner_pickup.glb"))


if __name__ == "__main__":
    build_player()
    build_block_obstacle()
    build_drone_obstacle()
    build_pickup()
    print(f"Exported runner GLBs to {OUT_DIR}")
