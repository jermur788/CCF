"""Read-only validator for a S1B woodland release ZIP and its adjacent .sha256 file.

Run with Python 3.10 or later. No Unity install or extraction is required.
"""
import io
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import stat
import struct
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "Tools/Build/S1B"))
import private_ids  # noqa: E402  (the same ID list and search the build wrappers use)


# Inspected 6000.6.0f1 Windows Mono Minimal assemblies. These contain event
# types and native callbacks. Do not admit SDKs or unstripped variants.
UNITY_CALLBACKS = {
    "CCF_Data/Managed/UnityEngine.UnityAnalyticsCommonModule.dll":
        "0f88063d84f5b903a3f4cbc37fcf8d55180de242b459fd37901d9e86dd50412b",
    "CCF_Data/Managed/UnityEngine.UnityAnalyticsModule.dll":
        "b50461d6f5b3cbb6261cf6b20b545beaa5585f28d1b765f6b37a1eec047374e9",
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def sha256(stream):
    digest = hashlib.sha256()
    for block in iter(lambda: stream.read(1024 * 1024), b""):
        digest.update(block)
    return digest.hexdigest()


NATIVE_PLUGINS = {"lib_burst_generated.dll"}

IMAGE_FILE = r"(?i)\.(png|jpe?g|webp|tga|psd|exr|tiff?|bmp|gif|hdr)$"

# Every image the reviewed B10 build (3daea92) packs, plus the four maps of the B11 Sitka forms;
# review and update this deliberately for each release.
PACKED_IMAGES = frozenset({
    "Assets/ForestPrototype/Art/CropTreePruning/Textures/Beech_Bark_Albedo.png",
    "Assets/ForestPrototype/Art/CropTreePruning/Textures/Oak_Bark_Albedo.png",
    "Assets/ForestPrototype/Art/CropTreePruning/Textures/Pruning_ExposedWood.png",
    "Assets/ForestPrototype/Art/CropTreePruning/Textures/Pruning_HealedScar.png",
    "Assets/ForestPrototype/Art/CropTreePruning/Textures/Sitka_Bark_Albedo.png",
    "Assets/ForestPrototype/Art/CropTreePruning/Textures/Sitka_Needles_Albedo.png",
    "Assets/ForestPrototype/Art/ForestryGround/Textures/Forest_RootPlate_Soil_BaseColor.png",
    "Assets/ForestPrototype/Art/ForestryGround/Textures/Sitka_Bark_BaseColor_v2.png",
    "Assets/ForestPrototype/Art/ForestryGround/Textures/Sitka_Bark_Normal_v2.png",
    "Assets/ForestPrototype/Art/ForestryGround/Textures/Sitka_CutWood_BaseColor.png",
    "Assets/ForestPrototype/Art/ForestryGround/Textures/Sitka_NeedleSprigs_BaseColorAlpha.png",
    "Assets/ForestPrototype/Art/ForestryGround/Textures/Woodland_DecayedWood_Albedo.png",
    "Assets/ForestPrototype/Art/ForestryGround/Textures/Woodland_Moss_Albedo.png",
    "Assets/ForestPrototype/Art/SectionFive/Bilberry_Type_Cover_01/Textures/Bilberry_Leaf_BaseColor.png",
    "Assets/ForestPrototype/Art/SectionFive/Bilberry_Type_Cover_01/Textures/Bilberry_Leaf_MetallicSmoothness.png",
    "Assets/ForestPrototype/Art/SectionFive/Bilberry_Type_Cover_01/Textures/Bilberry_Leaf_Normal.png",
    "Assets/ForestPrototype/Art/SectionFive/Deadwood_Fungi_01/Textures/Bracket_Cap_BaseColor.png",
    "Assets/ForestPrototype/Art/SectionFive/Deadwood_Fungi_01/Textures/Bracket_Cap_MetallicSmoothness.png",
    "Assets/ForestPrototype/Art/SectionFive/Deadwood_Fungi_01/Textures/Bracket_Cap_Normal.png",
    "Assets/ForestPrototype/Art/SectionFive/Deadwood_Fungi_01/Textures/Bracket_Pores_BaseColor.png",
    "Assets/ForestPrototype/Art/SectionFive/Deadwood_Fungi_01/Textures/Bracket_Pores_MetallicSmoothness.png",
    "Assets/ForestPrototype/Art/SectionFive/Deadwood_Fungi_01/Textures/Bracket_Pores_Normal.png",
    "Assets/ForestPrototype/Art/SectionFive/Deadwood_Fungi_01/Textures/Fungi_Cap_BaseColor.png",
    "Assets/ForestPrototype/Art/SectionFive/Deadwood_Fungi_01/Textures/Fungi_Cap_MetallicSmoothness.png",
    "Assets/ForestPrototype/Art/SectionFive/Deadwood_Fungi_01/Textures/Fungi_Cap_Normal.png",
    "Assets/ForestPrototype/Art/SectionFive/Deadwood_Fungi_01/Textures/Fungi_Underside_BaseColor.png",
    "Assets/ForestPrototype/Art/SectionFive/Deadwood_Fungi_01/Textures/Fungi_Underside_MetallicSmoothness.png",
    "Assets/ForestPrototype/Art/SectionFive/Deadwood_Fungi_01/Textures/Fungi_Underside_Normal.png",
    "Assets/ForestPrototype/Art/SectionFive/Forest_Floor_Detail/Textures/Broadleaf_Litter_BaseColorAlpha_v2.png",
    "Assets/ForestPrototype/Art/SectionFive/Forest_Floor_Detail/Textures/Woodland_DecayedWood_Albedo.png",
    "Assets/ForestPrototype/Art/SectionFive/Ground_Moss_Shoots_03/Textures/Moss_Crown_Atlas_BaseColorAlpha.png",
    "Assets/ForestPrototype/Art/SectionFive/Ground_Moss_Shoots_03/Textures/Moss_Crown_Atlas_Normal.png",
    "Assets/ForestPrototype/Art/SectionFive/Ground_Moss_Shoots_03/Textures/Moss_Tuft_Atlas_BaseColorAlpha.png",
    "Assets/ForestPrototype/Art/SectionFive/Ground_Moss_Shoots_03/Textures/Moss_Tuft_Atlas_Normal.png",
    "Assets/ForestPrototype/Art/SectionFive/Ground_Moss_Shoots_03/Textures/Moss_Tuft_MetallicSmoothness.png",
    "Assets/ForestPrototype/Art/SectionFive/SS_Bent_Refined_Set/Textures/Sitka_Bark_BaseColor_v2.png",
    "Assets/ForestPrototype/Art/SectionFive/SS_Bent_Refined_Set/Textures/Sitka_Bark_Normal_v2.png",
    "Assets/ForestPrototype/Art/SectionFive/SS_Bent_Refined_Set/Textures/Sitka_NeedleSprigs_BaseColorAlpha.png",
    "Assets/ForestPrototype/Art/SectionFive/SS_Cavity_Refined_Set/Textures/Sitka_Bark_BaseColor_v2.png",
    "Assets/ForestPrototype/Art/SectionFive/SS_Cavity_Refined_Set/Textures/Sitka_Bark_Normal_v2.png",
    "Assets/ForestPrototype/Art/SectionFive/SS_Cavity_Refined_Set/Textures/Sitka_Cavity_DecayedWood_BaseColor.png",
    "Assets/ForestPrototype/Art/SectionFive/SS_Cavity_Refined_Set/Textures/Sitka_NeedleSprigs_BaseColorAlpha.png",
    "Assets/ForestPrototype/Art/SectionFive/Tree_Variation_Additions/Textures/Beech_Bark_Albedo.png",
    "Assets/ForestPrototype/Art/SectionFive/Woodland_Assets/Textures/Woodland_DecayedWood_Albedo.png",
    "Assets/ForestPrototype/Art/SectionFive/Woodland_Assets/Textures/Woodland_Endgrain_Albedo.png",
    "Assets/ForestPrototype/Art/SectionFive/Woodland_Assets/Textures/Woodland_Leaf_Albedo.png",
    "Assets/ForestPrototype/Art/SectionFive/Woodland_Assets/Textures/Woodland_Moss_Albedo.png",
    "Assets/ForestPrototype/Art/SectionFive/Woodland_Assets/Textures/Woodland_Sitka_Bark_Albedo.png",
    "Assets/ForestPrototype/Art/SectionFive/Woodland_Forbs_01/Textures/Woodland_Forb_Leaf_BaseColor.png",
    "Assets/ForestPrototype/Art/SectionFive/Woodland_Forbs_01/Textures/Woodland_Forb_Leaf_MetallicSmoothness.png",
    "Assets/ForestPrototype/Art/SectionFive/Woodland_Forbs_01/Textures/Woodland_Forb_Leaf_Normal.png",
    "Assets/ForestPrototype/Art/SectionFive/Woodland_Grass_Rush/Textures/Woodland_Leaf_Albedo.png",
    "Assets/ForestPrototype/Art/SitkaMatureBenchmark/Textures/Sitka_Bark_BaseColor_v2.png",
    "Assets/ForestPrototype/Art/SitkaMatureBenchmark/Textures/Sitka_Bark_Normal_v2.png",
    "Assets/ForestPrototype/Art/SitkaMatureBenchmark/Textures/Sitka_CutWood_BaseColor.png",
    "Assets/ForestPrototype/Art/SitkaMatureBenchmark/Textures/Sitka_NeedleSprigs_BaseColorAlpha.png",
    "Assets/ForestPrototype/Art/SitkaPlantation02/Textures/Sitka_Bark_BaseColor_v2.png",
    "Assets/ForestPrototype/Art/SitkaPlantation02/Textures/Sitka_Bark_Normal_v2.png",
    "Assets/ForestPrototype/Art/SitkaPlantation02/Textures/Sitka_CutWood_BaseColor.png",
    "Assets/ForestPrototype/Art/SitkaPlantation02/Textures/Sitka_NeedleSprigs_BaseColorAlpha.png",
    "Assets/ForestPrototype/Art/SitkaVariationsB11/Textures/sitka_bark_albedo_1k.jpg",
    "Assets/ForestPrototype/Art/SitkaVariationsB11/Textures/sitka_bark_nor_gl_1k.jpg",
    "Assets/ForestPrototype/Art/SitkaVariationsB11/Textures/sitka_foliage_albedo_1k.png",
    "Assets/ForestPrototype/Art/SitkaVariationsB11/Textures/sitka_foliage_normal_1k.png",
    "Assets/ForestPrototype/Art/Trees/Beech_Mature_01/Textures/Beech_Bark_Albedo.png",
    "Assets/ForestPrototype/Art/Trees/Sessile_Oak_Three_Stages/Textures/Oak_Bark_Albedo.png",
    "Assets/ForestPrototype/Art/Trees/Sitka_Mature_01/Textures/Sitka_Needles_Albedo.png",
    "Assets/ForestPrototype/Art/Trees/Sitka_Seedling_01/Textures/Sitka_Pole_Bark_Albedo.png",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Boundary/hawthorn_bark.png",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Boundary/hawthorn_spring.png",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Boundary/stonehedge_bank_basecolor_1k.jpg",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Boundary/stonehedge_bank_mr_1k.jpg",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Boundary/stonehedge_bank_normal_1k.jpg",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Boundary/stonehedge_shrub_basecolor_alpha_1k.png",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Boundary/stonehedge_shrub_mr_1k.jpg",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Boundary/stonehedge_shrub_normal_1k.jpg",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Broadleaves/BeechBarkColour.png",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Broadleaves/BeechBarkNormal.png",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Broadleaves/OakBarkColour.png",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Broadleaves/OakBarkNormal.png",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Floor/Moss002_2K-JPG_Color.jpg",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Floor/Moss002_2K-JPG_NormalGL.jpg",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Floor/sitka_floor_microrelief_height.png",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Floor/sitka_floor_scatter_atlas_1024_albedo.png",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Floor/sitka_floor_scatter_atlas_1024_normal.png",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Floor/sitka_floor_scatter_atlas_1024_roughness.png",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Floor/sitka_needle_litter_2048_albedo.png",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Floor/sitka_needle_litter_2048_normal.png",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Floor/sitka_needle_litter_2048_roughness.png",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Shelters/ccf_regen_wood_albedo.jpg",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Shelters/ccf_regen_wood_normal.png",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Sitka/Bark006_2K-JPG_Color.jpg",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Sitka/Bark006_2K-JPG_NormalGL.jpg",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Sitka/Bark006_2K-JPG_Roughness.jpg",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Sitka/EarlySprays.png",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Sitka/Sprays.png",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Sitka/SpraysNormal.png",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Sky/kloofendal_48d_partly_cloudy_puresky_2k.hdr",
    "Assets/ForestPrototype/Art/WoodlandUpgrade/Splash/Resources/CcfOpeningTitle.png",
    "Assets/ForestPrototype/UI/Resources/Onboarding/page-1.png",
    "Assets/ForestPrototype/UI/Resources/Onboarding/page-2.png",
    "Assets/ForestPrototype/UI/Resources/Onboarding/page-3.png",
    "Assets/InnerverseInteractive/Ultimate Nature – Starter/Environment/Shared/Palettes/Textures/UNS_Color_Palette.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BayerMatrix.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_0.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_1.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_10.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_11.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_12.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_13.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_14.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_15.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_16.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_17.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_18.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_19.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_2.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_20.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_21.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_22.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_23.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_24.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_25.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_26.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_27.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_28.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_29.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_3.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_30.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_31.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_4.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_5.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_6.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_7.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_8.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise16/L/LDR_LLL1_9.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise256/LDR_LLL1_0.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise256/LDR_LLL1_1.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise256/LDR_LLL1_2.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise256/LDR_LLL1_3.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise256/LDR_LLL1_4.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise256/LDR_LLL1_5.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise256/LDR_LLL1_6.png",
    "Packages/com.unity.render-pipelines.universal/Textures/BlueNoise64/L/LDR_LLL1_0.png",
    "Packages/com.unity.render-pipelines.universal/Textures/DebugFont.tga",
    "Packages/com.unity.render-pipelines.universal/Textures/SMAA/AreaTex.tga",
    "Packages/com.unity.render-pipelines.universal/Textures/SMAA/SearchTex.tga",
})


def check_amd64(stream, path):
    data = stream.read(4096)
    offset = struct.unpack_from("<I", data, 60)[0]
    require(data[:2] == b"MZ" and data[offset:offset+6] == b"PE\0\0d\x86"
            and data[offset+24:offset+26] == b"\x0b\x02", "Expected AMD64 PE32+ in " + path)


def verify(archive, commit=None):
    settings = ROOT / private_ids.SETTINGS
    require(settings.is_file(), "Run from a full checkout: the account IDs to search for come from " + private_ids.SETTINGS)
    wanted = private_ids.needles({**private_ids.read(settings.read_bytes()), **private_ids.local_terms(), **private_ids.paths(Path.home(), ROOT)})
    with archive.open("rb") as stream:
        checksum = sha256(stream)
    sidecar = archive.with_suffix(".zip.sha256").read_text(encoding="utf-8").strip()
    require(sidecar == checksum + "  " + archive.name, "ZIP checksum or filename mismatch")
    root = archive.stem + "/"
    with zipfile.ZipFile(archive) as package:
        names = package.namelist()
        require(len(names) == len({n.casefold() for n in names}), "Duplicate archive path")
        for name in names:
            require(not private_ids.search(io.BytesIO(name.encode()), wanted), "Private ZIP file name")
            require(not stat.S_ISLNK(package.getinfo(name).external_attr >> 16), "Link in ZIP " + name)
            require(name.startswith(root) and "\\" not in name and ":" not in name
                    and ".." not in PurePosixPath(name).parts and str(PurePosixPath(name)) == name,
                    "Unexpected ZIP path " + name)

        def read(name):
            return package.read(root + name)

        manifest = json.loads(read("package-manifest.json"))
        identity = json.loads(read("build-identity.json"))
        sha = identity["gitSha"]
        require(re.fullmatch(r"[a-f0-9]{40}", sha) and (not commit or commit == sha), "Unexpected Git revision")
        require(identity == manifest["identity"] and identity["buildId"].endswith("-" + sha[:7])
                and re.fullmatch(r"CCF-S1-[0-9]{8}-B[0-9]+-[0-9a-f]{7}", identity["buildId"])
                and identity["buildId"] + "-Windows-x64" == archive.stem
                and identity["platform"] == "Windows-x64" and identity["unity"] == "6000.6.0f1"
                and identity.get("managedStripping") == "Minimal" and identity.get("analyticsStartup") is False
                and identity["artPack"]["verified"] and manifest["looseSourceOrSecretsOrSavesFound"] is False,
                "Invalid build identity or art-pack check")
        files = manifest["files"]
        require({n[len(root):] for n in names} == set(files) | {"package-manifest.json"},
                "File list does not match package manifest")
        for name, info in files.items():
            path = PurePosixPath(name)
            lower = name.casefold()
            require(not re.search(r"\.(cs|pdb|meta|unitypackage|zip|save|ulf|lic|log|fbx|glb|hdr|blend|unity|prefab|mat|shader|psd)$"
                                  r"|forest-save|performancetestrun|dontship|donotship|backupthisfolder|woodlandwalkprobe",
                                  lower), "Forbidden file " + name)
            if name in UNITY_CALLBACKS:
                require(info["sha256"] == UNITY_CALLBACKS[name], "Non-release assembly " + name)
            elif path.suffix.casefold() == ".dll":
                require(not re.search(r"nunit|test|smoke|diagnostic|unityeditor|codecoverage|analytics"
                                      r"|crashreporting|performancereporting",
                                      path.name, re.IGNORECASE), "Non-release assembly " + name)
            require(package.getinfo(root + name).file_size == info["bytes"], "Size mismatch " + name)
            # Reading to EOF also verifies the ZIP entry's CRC.
            with package.open(root + name) as f:
                require(sha256(f) == info["sha256"], "SHA-256 mismatch " + name)
            with package.open(root + name) as f:
                private = private_ids.review_paths(f, name, wanted)
            require(not private, "Account ID or local path (%s) in %s" % (", ".join(sorted(private)), name))
            # Managed code is under Managed. Anything else here came from a package's native plug-in folder.
            if lower.startswith("ccf_data/plugins/") and path.suffix.casefold() == ".dll":
                require(path.name in NATIVE_PLUGINS, "Unexpected native plug-in " + name)
            require("onigwrap" not in lower and "collab-proxy" not in lower, "Editor-only native library " + name)

        with package.open(root + "package-manifest.json") as f:
            require(not private_ids.search(f, wanted), "Account ID or local path in package-manifest.json")

        for name in ("CCF.exe", "UnityPlayer.dll", "MonoBleedingEdge/EmbedRuntime/mono-2.0-bdwgc.dll"):
            with package.open(root + name) as f:
                check_amd64(f, name)
        for name in ("build-identity.json", "package-manifest.json", "README.txt", "build-result.txt",
                     "included-assets.txt", "Notices/RightsAudit.md", "Notices/AssetCredits.txt",
                     "Notices/LiberationSerif-LICENSE.txt"):
            text = read(name).decode("utf-8-sig")
            # Input System lists a project-relative Plugins/Users directory.
            require(not re.search(r"(?i)(?<![\w.-])/(home|media|mnt|users|usr/share)/"
                                  r"|(?<![A-Z])[A-Z]:[\\/]|@BUILD_ID@|@GIT_SHA@", text),
                    "Local path or unresolved template in " + name)
        result = read("build-result.txt").decode("utf-8-sig").splitlines()
        require(result[:2] == ["Succeeded", "Errors: 0"], "Build did not succeed cleanly")
        assets = read("included-assets.txt").decode("utf-8-sig").splitlines()
        require(not any(re.search(r"performanceTestRun|WoodlandWalkProbe|S1BStandalonePlayerSmoke"
                                  r"|CCFIntegrationVerificationTemp", s, re.IGNORECASE) for s in assets),
                "Disposable resource in packed source list")
        scenes = [s for s in assets if s.endswith(".unity")]
        require(scenes == ["Assets/Scenes/ForestTest.unity"], "Unexpected scene list")
        # Compare every packed image with the reviewed list, so an unused or renamed picture
        # anywhere in the project, or a missing one, stops the release.
        images = {s for s in assets if re.search(IMAGE_FILE, s)}
        extra, missing = sorted(images - PACKED_IMAGES), sorted(PACKED_IMAGES - images)
        require(not extra and not missing, "Packed images differ from the reviewed list. Extra: "
                + (", ".join(extra) or "none") + ". Missing: " + (", ".join(missing) or "none"))
        startup = read("CCF_Data/Managed/UnityEngine.AdaptivePerformanceModule.dll")
        require(b"AutoInitializeAdaptivePerformanceManaged" in startup and b"RegisterDescriptor" in startup,
                "Missing Windows Mono startup methods")
        game = read("CCF_Data/Managed/Assembly-CSharp.dll")
        for key in (b"WoodlandWalkProbe", b"ImportWoodland", b"StandalonePlayerSmoke",
                    b"WindowsCandidateBuilder", b"LinuxPlayerBuilder", b"ScenarioHabitatPresentationVerification",
                    b"ScenarioOneInteractionVerification", b"RecentAssetReviewVerification"):
            require(key not in game, "Staged or Editor-only code in Player " + key.decode())
        require(b"WoodlandSpruce" in game and b"WoodlandFloor" in game, "Missing woodland runtime")
        local_path = rb"(?i)/(home|media|mnt|users)/|[A-Z]:\\Users\\"
        require(not re.search(local_path, game) and not re.search(local_path, game.replace(b"\0", b"")),
                "Absolute local path in game assembly")
        print(identity["buildId"], sha)
        print("ZIP SHA-256", checksum)
        print(" | ".join(result))
        print("Verified", len(files), "files, including", sum(name.endswith(".dll") and
              name.startswith("CCF_Data/Managed/") for name in files), "managed assemblies")
        print("Privacy hits: 0")
        print("WOODLAND_WINDOWS_ARCHIVE_PASS")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--commit", help="expected full build source commit")
    options = parser.parse_args()
    verify(options.archive, options.commit)
