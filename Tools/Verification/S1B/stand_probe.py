"""Instrument a disposable *copy* after building each revision's Linux Mono Player.
From checkout root: python3 stand_probe.py UNITY PLAYER_FOLDER NEW_COPY
Run the copy with a fresh profile and press F5. For comparison pass two pairs
of player.log and forest-save.json to compare_stands.py. Never package the copy.
"""
import pathlib
import shutil
import subprocess
import sys

unity, player, copy = map(pathlib.Path, sys.argv[1:])
rsp = next(path for path in pathlib.Path('Library/Bee/artifacts').glob('*P.dag/Assembly-CSharp.rsp')
           if '-define:UNITY_STANDALONE_LINUX' in path.read_text()).read_text()
shutil.copytree(player, copy)
sdk = unity.parent / 'Data/DotNetSdk'
dll = copy / 'CCF_Data/Managed/Assembly-CSharp.dll'
scratch = copy.with_suffix('.probe')
scratch.mkdir()
sources = pathlib.Path('Assets/ForestPrototype')


def insert(path, markers, extra=''):
    global rsp
    src = path.read_text()
    for phrase, label in markers.items():
        assert phrase in src, phrase
        src = src.replace(phrase, f'Debug.Log("BENCH {label} " + Time.realtimeSinceStartupAsDouble);\n        ' + phrase, 1)
    probe = scratch / path.name
    probe.write_text(src + extra)
    rsp = rsp.replace(str(path), str(probe))


insert(sources / 'UI/StandaloneSessionMenu.Walk.cs', {
    'deferredStand = null;': 'before-scene',
    'opening = new VisualElement': 'build-ui',
    'Debug.Log("CCF_OPENING_SCREEN_SHOWN': 'ui-shown',
    'deferredStand.SetActive(true);': 'activate',
    '// The after-scene bootstrap': 'planted',
    'yield return StartCoroutine(OpenStartupWhenReady());': 'presentation',
    'if (IsOpen)': 'opened',
    'cardScroll.style.display = DisplayStyle.None;': 'fade',
    'Close();': 'playable',
    'Debug.Log($"CCF_WALK_THE_STAND_STARTED': 'dump',
}, '''
public sealed partial class StandaloneSessionMenu
{
    static void DumpStand()
    {
        foreach (var cell in FindAnyObjectByType<ForestEcologyController>().Cells)
        {
            string row = cell.Center.ToString("R") + " " + cell.Canopy.ToString("R") + " " + cell.Light.ToString("R")
                + " " + cell.SiteProductivity.ToString("R") + " " + cell.SoilStability.ToString("R")
                + " " + cell.EstablishmentSuitability.ToString("R") + " " + cell.RecentOpening.ToString("R");
            foreach (var pair in cell.SeedRainBySpecies) row += " " + pair.Key + "=" + pair.Value.ToString("R");
            foreach (var cohort in cell.Regeneration)
                row += " " + Newtonsoft.Json.JsonConvert.SerializeObject(new { cohort.SpeciesId, cohort.SeedRain,
                    cohort.Density, cohort.Height, cohort.EstablishYear, cohort.Origin, cohort.OriginYear,
                    cohort.LastBrowsedFraction, cohort.LastBrowseAssessmentYear });
            Debug.Log("CELL " + row);
        }
        foreach (var t in FindObjectsByType<ForestTree>())
        {
            var form = t.GetComponentInChildren<WoodlandSpruce>(true);
            Debug.Log("STEM " + t.TreeId + " " + TransformData(t.transform) + " " +
                (form ? form.name + " " + TransformData(form.transform) : "MISSING"));
        }
    }

    static string TransformData(Transform t) =>
        t.position.ToString("R") + t.rotation.ToString("R") + t.lossyScale.ToString("R") +
        t.localRotation.ToString("R") + t.localScale.ToString("R");
}
''')
walk = scratch / 'StandaloneSessionMenu.Walk.cs'
walk.write_text(walk.read_text().replace("Camera view = Camera.main;", """Camera view = Camera.main;
        bool rendered = false;
        UnityEngine.Rendering.RenderPipelineManager.endContextRendering += (_, cameras) =>
        {
            if (rendered || !view || view.cullingMask == 0 || !cameras.Contains(view)) return;
            rendered = true; Debug.Log("BENCH first-render " + Time.realtimeSinceStartupAsDouble);
        };"""))
walk.write_text(walk.read_text().replace('Debug.Log("BENCH dump', 'if (!RackSession.Requested) DumpStand(); Debug.Log("BENCH dump'))
insert(sources / 'ForestStartingStand.cs', {
    'for (int i = 0; i < coreSlots.Count; i++)\n        {\n            if (coreOmitted.Contains(i))': 'first-stem',
    'Debug.Log($"STARTING_STAND: {spawned} stems planted ({spawned / ecology.StandAreaHectares:F0} stems/ha), age {canonicalAgeYears}, Enlarged80': 'ecology-ready',
})
stand = scratch / 'ForestStartingStand.cs'
stand.write_text(stand.read_text().replace('ecology.InvalidateCompetition();',
    'Debug.Log("BENCH last-stem " + Time.realtimeSinceStartupAsDouble); ecology.InvalidateCompetition();'))
insert(sources / 'ScenarioOne/ScenarioOneManager.cs', {
    'ApplyBrowsingConfiguration();': 'scenario-start',
    'referenceArchive = ScenarioReferenceArchive.Load();': 'archive',
})
args = scratch / 'probe.rsp'
args.write_text('\n'.join(line for line in rsp.splitlines() if not line.startswith(('-out:', '-refout:'))) +
                f'\n-out:"{dll}"\n')
subprocess.run([sdk / 'dotnet', next(sdk.glob('sdk/*/Roslyn/bincore/csc.dll')), '@' + str(args)], check=True)
