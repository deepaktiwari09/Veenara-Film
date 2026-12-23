import bpy, json, sys
from pathlib import Path

root = Path(sys.argv[-1])
data = json.loads((root / "shot.json").read_text(encoding="utf8"))
scene = bpy.context.scene
frames = data["frames"]
if data["new"]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    def ball(name, color, scale):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16)
        obj = bpy.context.object
        obj.name = name
        obj.scale = scale
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        shader = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        shader.inputs[0].default_value = [pow(int(color[i:i+2],16)/255,2.2) for i in (1,3,5)]+[1]
        obj.data.materials.append(mat)
        return obj
    body = ball("Actor torso", data["coat"], (.5,.72,.37))
    head = ball("Actor head", data["skin"], (.51,.53,.48))
    prop = ball("Story prop", data["glow"], (.28,.28,.28)) if data["prop"] else None
    bpy.ops.object.camera_add(location=(0,0,10))
    cam = scene.camera = bpy.context.object
    cam.data.type = "ORTHO"
    bpy.ops.object.light_add(type="AREA",location=(-2,2,5))
    bpy.context.object.data.energy = 700
    bpy.context.object.data.size = 5
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 4
    scene.cycles.use_denoising = False
    for i,p in enumerate(frames,1):
        x,y,z=p["actor"]
        body.location=(x,y-.68,z)
        head.location=(x,y+.22,z+.12)
        if prop:
            prop.location=p["prop"]
            prop.keyframe_insert(data_path="location",frame=i)
        cam.location=(p["x"],p["y"],10)
        cam.rotation_euler[2]=p["roll"]
        cam.data.ortho_scale=p["span"]*max(1,data["height"]/data["width"])
        for obj in [body,head,cam]:
            obj.keyframe_insert(data_path="location",frame=i)
        cam.keyframe_insert(data_path="rotation_euler",frame=i)
        cam.data.keyframe_insert(data_path="ortho_scale",frame=i)
scene.render.fps=30
scene.render.fps_base=1
scene.render.resolution_percentage=100
scene.render.resolution_x=data["width"]
scene.render.resolution_y=data["height"]
scene.frame_end=scene.frame_start+len(frames)-1
scene.frame_set(scene.frame_start)
cam=scene.camera
camera=None
if cam and cam.data.type=="ORTHO":
    camera=dict(x=cam.matrix_world.translation.x,y=cam.matrix_world.translation.y,roll=cam.matrix_world.to_euler().z,span=cam.data.ortho_scale/max(1,data["height"]/data["width"]))
(root/"camera.json").write_text(json.dumps(camera),encoding="utf8")
bpy.ops.wm.save_as_mainfile(filepath=str(root/"Scene.blend"))
if data["render"]:
    if not cam:
        raise ValueError("No active camera")
    scene.use_nodes=False
    scene.render.use_sequencer=False
    scene.render.image_settings.file_format="PNG"
    scene.render.use_file_extension=True
    for i in range(len(frames)):
        scene.frame_set(scene.frame_start+i)
        scene.render.filepath=str(root/f"{i}.png")
        bpy.ops.render.render(write_still=True)
