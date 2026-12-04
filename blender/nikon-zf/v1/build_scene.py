"""Rebuild the studio scene from Forma's metre-scaled GLB export."""
import bpy
import bmesh
import math
from mathutils import Vector
from pathlib import Path

folder = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(folder / "nikon-zf.glb"))
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.length_unit = "MILLIMETERS"
parts = [obj for obj in scene.objects if obj.type == "MESH"]
assert len(parts) >= 140
for obj in parts:
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0000001)
    bm.to_mesh(mesh)
    bm.free()
    # Keep sharp mechanical edges, smooth cylinders and soften die-cast corners.
    mesh.set_sharp_from_angle(angle=math.radians(35))
    for face in mesh.polygons:
        face.use_smooth = True
    if obj.name in {"upper_deck","bottom_casting","wrapped_chassis","finder_casting","eyecup","monitor_frame","badge_face","front_grip","outer_bayonet"}:
        bevel = obj.modifiers.new("Edge highlights", "BEVEL")
        bevel.width = .0005
        bevel.segments = 3
    normal = obj.modifiers.new("Face normals", "WEIGHTED_NORMAL")
    normal.keep_sharp = True
    normal.weight = 45
for mat in bpy.data.materials:
    if not mat.use_nodes:
        continue
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    shader = next((n for n in nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not shader:
        continue
    if mat.name == "hide":
        coords = nodes.new("ShaderNodeTexCoord")
        # World-aligned millimetre-scale cells with a fine irregular grain.
        tex = nodes.new("ShaderNodeTexVoronoi")
        tex.feature = "DISTANCE_TO_EDGE"
        tex.inputs["Scale"].default_value = 1250
        links.new(coords.outputs["Object"], tex.inputs["Vector"])
        noise = nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 3400
        links.new(coords.outputs["Object"], noise.inputs["Vector"])
        mix = nodes.new("ShaderNodeMixRGB")
        mix.blend_type = "ADD"
        mix.inputs[0].default_value = .24
        links.new(tex.outputs["Distance"], mix.inputs[1])
        links.new(noise.outputs["Fac"], mix.inputs[2])
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = .62
        bump.inputs["Distance"].default_value = .00036
        links.new(mix.outputs[0], bump.inputs["Height"])
        links.new(bump.outputs[0], shader.inputs["Normal"])
    if mat.name == "optical":
        shader.inputs["Coat Weight"].default_value = .65
        shader.inputs["Coat Roughness"].default_value = .12
        coords = nodes.new("ShaderNodeTexCoord")
        noise = nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 1.4
        noise.inputs["Detail"].default_value = 0
        links.new(coords.outputs["Generated"], noise.inputs["Vector"])
        ramp = nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].color = (.016,.07,.095,1)
        ramp.color_ramp.elements[1].color = (.085,.085,.27,1)
        ramp.color_ramp.elements.new(.46).color = (.016,.16,.16,1)
        links.new(noise.outputs["Fac"], ramp.inputs[0])
        links.new(ramp.outputs[0], shader.inputs["Base Color"])
bpy.ops.mesh.primitive_plane_add(size=200, location=(0,0,-.0004))
floor = bpy.context.object
floor.name = "Studio sweep"
mat = bpy.data.materials.new("Warm grey backdrop")
mat.diffuse_color = (.23,.218,.198,1)
floor.data.materials.append(mat)
def aim(obj, point):
    obj.rotation_euler = (Vector(point)-obj.location).to_track_quat("-Z","Y").to_euler()
def light(name, pos, power, size, sy, color):
    data = bpy.data.lights.new(name, "AREA")
    data.energy, data.shape, data.size, data.size_y, data.color = power, "RECTANGLE", size, sy, color
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = pos
    aim(obj,(0,0,.045))
light("Large key",(-.13,-.17,.23),1.75,.18,.12,(1,.96,.90))
light("Cool fill",(.17,-.1,.115),1.1,.095,.19,(.82,.90,1))
light("Shoulder strip",(.05,.12,.20),2.2,.17,.06,(1,.94,.84))
scene.world = bpy.data.worlds.new("Ambient studio")
scene.world.use_nodes = True
scene.world.node_tree.nodes.get("Background").inputs[1].default_value = .32
bpy.ops.object.camera_add(location=(-.105,-.34,.169))
scene.camera = bpy.context.object
aim(scene.camera,(0,0,.047))
scene.camera.data.type = 'ORTHO'
scene.camera.data.ortho_scale = .194
scene.camera.data.clip_start = .001
scene.render.engine = "CYCLES"
scene.cycles.samples = 36
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1280, 960
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.filepath = '//preview.png'
scene.render.film_transparent = False
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(folder / "nikon-zf.blend"))
bpy.ops.render.render(write_still=True)
