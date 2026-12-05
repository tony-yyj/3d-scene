"""Refine the v4 GLB in Blender. Arguments after -- are input, output, and review directory."""
import bpy
import bmesh
import math
import sys
from pathlib import Path
from mathutils import Vector

source, output, review = map(Path, sys.argv[sys.argv.index("--") + 1:])
review.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
objects = bpy.data.objects
scene = bpy.context.scene
# The imported body is in metres, looking toward -Y, with Z up.
def preview(label):
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.color_type = 'SINGLE'
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = 'WORLD'
    scene.display.shading.show_shadows = True
    scene.render.resolution_x, scene.render.resolution_y = 700, 500
    scene.render.resolution_percentage = 100
    target = Vector((0, 0, .049))
    bpy.ops.object.camera_add(location=target + Vector((-.085,.26,.105)))
    cam = bpy.context.object
    cam.rotation_euler = (target-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = .194
    cam.data.clip_start = .001
    scene.camera = cam
    scene.render.filepath = str(review / (label + '.png'))
    bpy.ops.render.render(write_still=True)
    objects.remove(cam, do_unlink=True)

def round_edges(obj, width):
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.0000001)
    bmesh.ops.dissolve_limit(bm, angle_limit=.001, verts=bm.verts[:], edges=bm.edges[:])
    # Round only the silhouette transitions, preserving machined flat faces.
    edges = [e for e in bm.edges if e.is_manifold and e.calc_face_angle() > .22]
    bmesh.ops.bevel(bm, geom=edges, offset=width, segments=4, affect='EDGES', clamp_overlap=True)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    for face in mesh.polygons:
        face.use_smooth = True
    normal = obj.modifiers.new("Area weighted normals", 'WEIGHTED_NORMAL')
    normal.keep_sharp = True

def solid(name, front, back, material, radius):
    pts = front + back
    n = len(front)
    faces = [list(range(n)), list(reversed(range(n,2*n)))]
    faces += [(i, (i+1)%n, (i+1)%n+n, i+n) for i in range(n)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([[v*.001 for v in p] for p in pts], [], faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    mesh.materials.append(material)
    round_edges(obj, radius*.001)

preview("before")
# The Forma lofts already carry their rim radii. Smooth adjacent sections in Blender
# while preserving the planar seat and the hard edges of the dial cut-out.
for name in ('upper_deck', 'finder_casting'):
    mesh = objects[name].data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-8)
    for face in bm.faces:
        face.smooth = True
    for edge in bm.edges:
        edge.smooth = edge.is_manifold and edge.calc_face_angle() < math.radians(36)
    bm.to_mesh(mesh)
    bm.free()
    if mesh.has_custom_normals:
        bpy.context.view_layer.objects.active = objects[name]
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
for name, radius in {'bottom_casting':.54,'badge_face':.32,
                     'rear_casting':.24,'monitor_frame':.36,'front_grip':.45,'thumb_pad':.58}.items():
    round_edges(objects[name], radius*.001)
rubber = objects['eyecup_roll'].data.materials[0]
hide = objects['thumb_pad'].data.materials[0]
# Continuous curved rear cover spans both casting shoulders and seats the eyecup.
def layered_shell(name, rings, material):
    count = len(rings[0])
    faces = [tuple(reversed(range(count)))]
    for row in range(len(rings)-1):
        for i in range(count):
            j=(i+1)%count
            faces.append((row*count+i,row*count+j,(row+1)*count+j,(row+1)*count+i))
    faces.append(tuple(range((len(rings)-1)*count,len(rings)*count)))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(v*.001 for v in point) for ring in rings for point in ring],[],faces)
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    for face in bm.faces:
        face.smooth=len(face.verts)==4
    bm.to_mesh(mesh)
    bm.free()
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    mesh.materials.append(material)
    return obj

rings=[]
for z,w,back in [(61.35,24.9,20.8),(61.8,26.2,21.8),(63.0,26.6,22.1),
                 (78,25.3,22.0),(84,23.3,21.6),(88,21.1,20.9),
                 (94,15.9,19.45),(97,11.4,18.1),(98.0,9.9,17.55)]:
    rings.append([(7.4+x,y,z) for x,y in [(-w,14),(w,14),(w,back-1.2),
        (w-.4,back-.48),(w-1.25,back),(-w+1.25,back),(-w+.4,back-.48),(-w,back-1.2)]])
layered_shell('ocular_shroud',rings,rubber)

# Conform the leather along its entire length so the roof never breaks through it.
roof=objects['finder_casting']
for sign in (-1,1):
    verts=[]
    faces=[]
    for row in range(13):
        u=row/12
        x=10.7+7.35*u
        for column in range(9):
            v=column/8
            y=(-4.8-7*u)*(1-v)+12*v
            world=Vector(((7.4+sign*x)*.001,y*.001,.12))
            hit,point,normal,_=roof.ray_cast(roof.matrix_world.inverted() @ world,
                roof.matrix_world.to_3x3().inverted() @ Vector((0,0,-1)))
            if not hit:
                raise ValueError("Top inlay misses roof")
            pos=roof.matrix_world @ point
            pos.z+=.00018
            verts.append(pos)
            if row and column:
                k=row*9+column
                quad=(k-10,k-1,k,k-9)
                faces.append(quad if sign==1 else quad[::-1])
    name='crown_inlay_'+str(sign)
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    mesh.materials.append(hide)
    for poly in mesh.polygons:
        poly.use_smooth=True
# The thumb rest curves around the selector, leaving its lower button column exposed.
objects.remove(objects['thumb_pad'], do_unlink=True)
perimeter = [(548,272),(661,272),(661,478),(656,482),(588,482),(583,477),
             (583,376),(581,357),(574,342),(561,329),(545,321),(542,316),(542,278)]
thumb = [((359-u)/4.32,(526-v)/4.32) for u,v in perimeter]
solid('thumb_pad',[(x,19.2,z) for x,z in thumb],[(x,17.4,z) for x,z in thumb],hide,.58)
metal = objects['upper_deck'].data.materials[0]
for name, x in [('play',55.5),('delete',44.4),('ael',-28.8)]:
    rings=[]
    for depth,r in [(16.6,4.96),(17.55,4.94),(18.08,4.70),(18.44,4.32),(18.55,4.04)]:
        contour=[(-r,-5.2),(r,-5.2),(r,0)]
        contour += [(r*math.cos(a*math.pi/48),r*math.sin(a*math.pi/48)) for a in range(1,49)]
        rings.append([(x+u,depth,69.15+v) for u,v in contour])
    layered_shell('housing_'+name,rings,metal)
# Smooth the circular lip while preserving the crisp shoulder of each metal rail.
for poly in objects['eyecup_roll'].data.polygons:
    poly.use_smooth=True
preview("after")
bpy.ops.export_scene.gltf(filepath=str(output), export_format='GLB', export_apply=True, export_animations=False)
