# Linked rack stump art, 20 December 2026

These six stump meshes, their six cut-face maps and the shared moss map are original procedural outputs of [generate.py](../../../Tools/Verification/SpeciesStumps/generate.py), written with Codex assistance. The script runs in Blender 4.0.2 with its bundled NumPy. It uses no downloaded models, reference photographs or external image inputs. The moss palette was chosen against the existing SectionFive Ground_Moss colour. Ring counts, checking, moss distribution, buttress forms and ageing are illustrative visual choices. They do not measure age or model decay.

[ImportStumps.cs](../../../Tools/Verification/SpeciesStumps/ImportStumps.cs) creates one collider-free prefab per model and shared URP Lit materials. Each bark material references the existing colour and normal textures from SitkaB11Bark, SessileOakP5Bark or BeechP5Bark. Their source terms still apply. See [broadleaf provenance](../Unity-OakBeech-Variations-20261218/PROVENANCE-AND-LICENCES.md). This work grants no new licence and establishes no commercial clearance.

## Reproduction

From the repository root, run `blender -b --factory-startup --python-exit-code 1 --python Tools/Verification/SpeciesStumps/generate.py`. The output is under `Assets/ForestPrototype/Art/Stumps`. The geometry and texture seeds are fixed. FBX export metadata can vary. With the Unity lane free, stage only ImportStumps.cs under Assets/ForestPrototype/Editor, run Unity 6000.6.0f1 with `-batchmode -nographics -quit -projectPath "$PWD" -executeMethod ImportStumps.Run`, check for STUMP_IMPORT_PASS and remove the staged script and its generated .meta. Keep the generated art and its .meta files together. Never stage the diagnostic capture script for a release build.
