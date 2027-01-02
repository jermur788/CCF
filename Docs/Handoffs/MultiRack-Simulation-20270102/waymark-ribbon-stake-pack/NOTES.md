# Ribbon stake · Option 1

Place **SurveyStake** upright at the ground hit for the square pinned on the Stand Map. Use unit scale. The origin is at the centre of the ground line. The closed timber extends 100 mm below it and rises 1.140 m above it. The slight bow is in the wood. Allow 0.58 m of clearance for the tails along local +X in the exported files and confirm their direction in the Unity Editor after FBX import, since Unity normally mirrors X and the tails should then point along local −X.

**Stake** and **Ribbon** are separate static meshes. Keep both opaque with backface culling, metallic and emission at zero. Base colour is sRGB. Use the +Y tangent normal as a normal map. Read the mask as linear data with metallic in R, occlusion in G and smoothness in A. B is unused. The standalone roughness map is an alternative to smoothness. The FBX uses relative texture paths and legacy Phong bindings. Assign the Unity mask explicitly. The GLB embeds base colour, normals and roughness.

The shade and sun comparisons use matched crops of the supplied Sitka views. The matte tape darkens in shade. The backing and pale stripe keep the tie legible when the tails overlap end-on. The close view uses a matching higher-magnification camera for both designs. The strip shows the upper stake at 45° intervals.

The tied pieces overlap inside the binding, including a small hidden inset into the timber. Each shell is closed. This is a single static tier without rigging, collision or a prefab. Unity import, material setup, terrain on slopes, walking visibility and runtime cost remain untested.
