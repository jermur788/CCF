using System;
using System.Collections.Generic;
using UnityEngine;
using Object = UnityEngine.Object;
using Cut = RackUndergrowthSites.Cut;
using Trunk = RackUndergrowthSites.Trunk;

// Fallen logs on the floor of an old or thinned stand. Scenery only: Management
// sends no fallen deadwood, so these are not records, are not counted anywhere
// and say nothing about the stand's real deadwood. No colliders or marks.
internal static class RackFallenLogs
{
    // Gameplay calibration, not ecology.
    internal const float FreshForYears = 2;    // The same limit as a fresh stump.
    internal const float MatureHeightM = 18;   // Median height of an old stand.
    const float FreshReach = 6;                // A fresh log lies near the cut it came from.
    const float CellM = 9, Chance = .6f;
    const float SquareMetresPerLog = 150;
    const int Most = 12;
    const float RackClear = .15f, StartClear = 3.5f;

    // Measured from the delivered models at unit scale, in metres.
    internal const float HalfLength = 2.65f, HalfWidth = .37f;
    const float FreshSkirt = .025f, MossySkirt = .045f;
    // The broadleaf log, which is a little shorter and thicker.
    internal const float BroadleafHalfLength = 2.13f, BroadleafHalfWidth = .42f;
    const float BroadleafSkirt = .04f;
    const float Cover = .006f;
    // Reject ground so uneven that a stiff log would sink from sight.
    const float DeepestBurial = .15f;

    internal readonly struct Log
    {
        public readonly bool fresh, broadleaf;
        public readonly Vector3 position;
        public readonly Quaternion rotation;
        public readonly float scale;
        public Log(bool fresh, Vector3 position, Quaternion rotation, float scale, bool broadleaf = false)
        {
            this.broadleaf = broadleaf;
            this.fresh = fresh;
            this.position = position;
            this.rotation = rotation;
            this.scale = scale;
        }

        // A point on the log's underside line, a share of its half length from the middle.
        public Vector3 Under(float along) =>
            position + rotation * new Vector3(along * Half, -Skirt(fresh, broadleaf), 0) * scale;
        public float Half => broadleaf ? BroadleafHalfLength : HalfLength;
        public float Width => broadleaf ? BroadleafHalfWidth : HalfWidth;
    }

    static float Skirt(bool fresh, bool broadleaf) => broadleaf ? BroadleafSkirt : fresh ? FreshSkirt : MossySkirt;

    public static void Lay(string stand, Rect area, RackRelief relief, List<Trunk> trunks, List<Cut> cuts, bool matureStand, Vector2 start, RackSightline line = null)
    {
        var logs = Choose(stand, area, relief, trunks, cuts, matureStand, start, line);
        if (logs.Count > 0)
        {
            var parent = new GameObject("Fallen logs").transform;
            var fresh = Resources.Load<GameObject>("AgedWood/LogFresh");
            var mossy = Resources.Load<GameObject>("AgedWood/LogMossy");
            var broadleaf = Resources.Load<GameObject>("MixedWoodland/BroadleafLog");
            foreach (var log in logs)
            {
                var shown = Object.Instantiate(log.broadleaf ? broadleaf : log.fresh ? fresh : mossy, log.position, log.rotation, parent);
                shown.transform.localScale = Vector3.one * log.scale;
                for (int i = -3; i <= 3; i++) relief.Obstacles.Add((log.Under(i / 3f), log.Width * log.scale));
                Debug.Log(FormattableString.Invariant(
                    $"CCF_RACK_LOG fresh={log.fresh} broadleaf={log.broadleaf} x={log.position.x:F2} z={log.position.z:F2} yaw={log.rotation.eulerAngles.y:F0} scale={log.scale:F2}"));
            }
        }
        Debug.Log($"CCF_RACK_LOGS count={logs.Count} fresh={logs.FindAll(l => l.fresh).Count} broadleaf={logs.FindAll(l => l.broadleaf).Count}");
    }

    // `line` is given in a mixed wood only. Its racks often have trees throughout, so the floor finds no worn
    // strip to keep off. There the logs keep off the rack's middle line instead (RackSightline).
    internal static List<Log> Choose(string stand, Rect area, RackRelief relief, List<Trunk> trunks, List<Cut> cuts, bool matureStand, Vector2 start,
        RackSightline line = null)
    {
        var logs = new List<Log>();
        // Without a rack in the floor there is no saying where machines drive.
        if (!relief.HasRacks && line == null || !matureStand && !cuts.Exists(cut => cut.years >= 0)) return logs;
        int most = Mathf.Min(Most, Mathf.FloorToInt(area.width * area.height / SquareMetresPerLog));
        foreach (var (cell, x0, z0) in RackUndergrowthSites.Cells(area, CellM))
        {
            if (logs.Count >= most) break;
            var dice = new RackUndergrowthSites.Dice($"{stand}/log/{cell}");
            if (dice.Next() > Chance) continue;
            for (int attempt = 0; attempt < 10; attempt++)
            {
                float x = x0 + dice.Next() * CellM, z = z0 + dice.Next() * CellM, yaw = dice.Next() * 360, size = dice.Next();
                Cut? cut = null;
                foreach (var item in cuts)
                    if (item.sitka && item.years is >= 0 and <= FreshForYears && RackUndergrowthSites.Flat(item.position, x, z) < FreshReach) cut = item;
                Trunk? near = RackUndergrowthSites.Nearest(x, z, trunks);
                if (cut == null && near == null) continue;
                // No thicker than the trees it could have come from.
                float girth = cut?.dbh ?? near.Value.dbh;
                float scale = Mathf.Clamp(girth / 40, .45f, 1.05f) * Mathf.Lerp(.85f, 1, size);
                // An old log among broadleaves is a broadleaf log.
                bool broadleaf = cut == null && RackUndergrowthSites.Broadleaf(near.Value.species);
                if (Fits(area, relief, line, trunks, cuts, logs, start, x, z, yaw, scale, broadleaf) && Rest(relief, cut != null, x, z, yaw, scale, broadleaf) is Log log)
                {
                    logs.Add(log);
                    break;
                }
            }
        }
        return logs;
    }

    static bool Fits(Rect area, RackRelief relief, RackSightline line, List<Trunk> trunks, List<Cut> cuts, List<Log> logs, Vector2 start, float x, float z, float yaw, float scale,
        bool broadleaf)
    {
        float half = (broadleaf ? BroadleafHalfWidth : HalfWidth) * scale;
        var along = Quaternion.Euler(0, yaw, 0) * Vector3.right * ((broadleaf ? BroadleafHalfLength : HalfLength) * scale);
        for (int i = -8; i <= 8; i++)
        {
            float px = x + along.x * i / 8, pz = z + along.z * i / 8;
            if ((line?.Distance(px, pz) ?? relief.Distance(px, pz)) < half + RackClear || !RackUndergrowthSites.Inside(area, px, pz, 1.6f + half)) return false;
            if (new Vector2(px - start.x, pz - start.y).magnitude < StartClear) return false;
            foreach (var trunk in trunks)
                if (RackUndergrowthSites.Flat(trunk.position, px, pz) < trunk.dbh * .0075f + .2f + half) return false;
            foreach (var cut in cuts)
                if (RackUndergrowthSites.Flat(cut.position, px, pz) < cut.dbh * .0125f + .1f + half) return false;
            foreach (var (position, _) in relief.SaplingBases)
                if (RackUndergrowthSites.Flat(position, px, pz) < .5f + half) return false;
            foreach (var other in logs)
                if (RackUndergrowthSites.Flat(other.position, px, pz) < 3) return false;
        }
        return true;
    }

    // Lay the stiff log along the slope, then sink it until its whole underside
    // is covered. Hollows never leave it bridging in the air.
    static Log? Rest(RackRelief relief, bool fresh, float x, float z, float yaw, float scale, bool broadleaf)
    {
        const int steps = 12;
        var along = Quaternion.Euler(0, yaw, 0) * Vector3.right;
        float length = (broadleaf ? BroadleafHalfLength : HalfLength) * scale, mean = 0, slope = 0, weight = 0;
        float Floor(int i) => relief.Height(x + along.x * length * i / steps, z + along.z * length * i / steps);
        for (int i = -steps; i <= steps; i++)
        {
            float t = length * i / steps;
            mean += Floor(i) / (2 * steps + 1);
            slope += t * Floor(i);
            weight += t * t;
        }
        slope /= weight;
        float highest = float.NegativeInfinity, lowest = float.PositiveInfinity;
        for (int i = -steps; i <= steps; i++)
        {
            float gap = mean + slope * length * i / steps - Floor(i);
            highest = Mathf.Max(highest, gap);
            lowest = Mathf.Min(lowest, gap);
        }
        if (highest - lowest > DeepestBurial * scale) return null;
        var direction = new Vector3(along.x, slope, along.z).normalized;
        var side = Vector3.Cross(direction, Vector3.up).normalized;
        return new Log(fresh, new Vector3(x, mean - highest - Cover + Skirt(fresh, broadleaf) * scale, z),
            Quaternion.LookRotation(side, Vector3.Cross(side, direction)), scale, broadleaf);
    }
}
