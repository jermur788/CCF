using System;
using System.Collections.Generic;
using UnityEngine;

// Decides where the rack walk's plants and loose floor pieces stand. Display
// only: nothing here reads or changes growth, regeneration, marks or saves.
//
// Everything follows the snapshot's own stems, crowns, stumps and the drawn
// floor. The rules are artistic, not ecological data: bracken in the brightest
// middle, bramble in patches, ferns towards the shaded edge, and thinner,
// smaller growth where the trees were felled only a year or two ago.
internal static class RackUndergrowthSites
{
    internal enum Kind
    {
        BrackenRise, BrackenSpread, FernVase, FernFan, BrambleArch, BrambleEdge,
        ConeLong, ConeShort, BarkFlakes, NeedleDrift, SitkaTwig, BroadleafFork, SnappedBranchlet,
        MossBanked, MossDomed, MossTrilobe,
        // Natural young trees, drawn from the sapling models (RackYoungForms) and not from the prefab's list.
        SitkaSapling, OakSapling, BeechSapling, PineSapling, BirchSapling, AlderSapling,
        // Mixed woodland only (RackMixedFlora): understorey trees, small flora, then cones and nuts.
        Hazel, Holly, Rowan,
        BucklerFern, HardFern, Sorrel, Bluebell, Heather, Bilberry,
        Acorns, BeechMast, PineConesA, PineConesB
    }
    // Kinds from Kinds on have a prefab of their own; the first Saplings of those are young trees.
    internal const int Kinds = 16, Plants = 6, Saplings = 6, Own = 19;

    // Measured from the delivered models at unit scale, in metres.
    readonly struct Shape
    {
        public readonly float reach;  // Furthest any leaf or tip lies from the pivot.
        public readonly float foot;   // Radius that must meet the soil.
        public readonly float skirt;  // Depth of the model below its pivot.
        public readonly float height;  // Only for the eight low plants fitted to the sight line.
        public Shape(float reach, float foot, float skirt, float height = 0)
        {
            this.reach = reach;
            this.foot = foot;
            this.skirt = skirt;
            this.height = height;
        }
    }

    static readonly Shape[] Shapes = {
        // The outer bracken stems root separately. Drooping fern and cane tips are not roots.
        new(.605f, .176f, .016f, .761f), new(.833f, .420f, .016f, .950f),
        new(.713f, .054f, .016f, .535f), new(.880f, .058f, .016f, .593f),
        new(1.095f, .140f, .016f, .763f), new(.901f, .190f, .016f, .576f),
        new(.047f, .030f, .011f), new(.035f, .024f, .011f), new(.075f, .055f, .011f), new(.240f, .190f, .012f),
        new(.200f, .100f, .011f), new(.205f, .100f, .011f), new(.170f, .090f, .011f),
        new(.300f, .240f, .012f), new(.200f, .180f, .012f), new(.215f, .190f, .012f),
        new(1.41f, .090f, .048f), new(1.47f, .067f, .048f), new(2.39f, .065f, .048f),
        new(2.357f, .113f, .048f), new(1.751f, .057f, .048f), new(1.886f, .068f, .048f),
        new(2.437f, .187f, .016f), new(1.825f, .164f, .016f), new(2.384f, .163f, .016f),
        new(.430f, .038f, .016f), new(.323f, .027f, .0165f), new(.244f, .171f, .016f, .174f),
        new(.369f, .218f, .016f, .314f), new(.416f, .236f, .016f), new(.392f, .107f, .016f),
        new(.076f, .070f, .003f), new(.100f, .090f, .003f), new(.192f, .170f, .004f), new(.208f, .180f, .004f)
    };

    internal static bool IsBramble(Kind kind) => kind is Kind.BrambleArch or Kind.BrambleEdge;

    const float MaxHeight = .7999f;  // A fraction below 80 cm to allow for rounding in the imported mesh.

    internal static float Limit(Kind kind, float scale)
    {
        float height = Shapes[(int)kind].height;
        return height > 0 ? Mathf.Min(scale, MaxHeight / height) : scale;
    }

    internal static Vector4 LeafStyle(float tone, float warmth) =>
        new(1, Mathf.Lerp(.96f, 1.04f, tone), 0, Mathf.Lerp(-.02f, .02f, warmth));

    internal readonly struct Site
    {
        public readonly Kind kind;
        public readonly Vector3 position;
        public readonly Quaternion rotation;
        public readonly float scale;
        public readonly Vector4 style;  // Spruce shader: stem fit, light, bark offset, warmth.
        public float Reach => Shapes[(int)kind].reach * scale;
        // Lean moves the highest leaves sideways. Keep even that extra reach off the wheels.
        public float TrackReach => Reach + Shapes[(int)kind].height * scale * Vector3.Cross(rotation * Vector3.up, Vector3.up).magnitude;
        // A rigid clump cannot follow a sharp crease without disappearing into the bank.
        public bool Fits(RackRelief relief) => Shapes[(int)kind].height == 0 || relief.Height(position.x, position.z) - position.y < .08f;
        public float Foot => Shapes[(int)kind].foot * scale;
        public float Skirt => Shapes[(int)kind].skirt * scale;
        public Matrix4x4 Matrix => Matrix4x4.TRS(position, rotation, Vector3.one * scale);

        public Site(Kind kind, Vector3 position, Quaternion rotation, float scale, Vector4 style)
        {
            this.kind = kind;
            this.position = position;
            this.rotation = rotation;
            this.scale = scale;
            this.style = style;
        }
    }

    internal readonly struct Trunk
    {
        public readonly Vector3 position;
        public readonly float dbh, crown;
        public readonly bool living, sitka;
        public readonly string species;  // The engine's ID, or null where only Sitka or not is known.
        public Trunk(Vector3 position, float dbh, float crown, bool living, bool sitka, string species = null)
        {
            this.species = species;
            this.position = position;
            this.dbh = dbh;
            this.crown = crown;
            this.living = living;
            this.sitka = sitka;
        }
    }

    internal readonly struct Cut
    {
        public readonly Vector3 position;
        public readonly float dbh, years;  // Years since felling.
        public readonly bool sitka;
        public readonly bool walked;  // Cut from the rack this walk shows, not from its buffer.
        public Cut(Vector3 position, float dbh, float years, bool sitka = true, bool walked = true)
        {
            this.walked = walked;
            this.position = position;
            this.dbh = dbh;
            this.years = years;
            this.sitka = sitka;
        }
    }

    internal static bool Broadleaf(string species) => species is "sessile-oak" or "beech" or "downy-birch" or "common-alder";

    // Least open canopy that shows any plants, in a gap and beside a worn rack.
    internal const float GapLight = .26f, EdgeLight = .16f;
    // Keep the pivot of every plant out from under the crowns.
    internal const float CrownMargin = .15f;
    const float RackEdge = 1.4f;
    internal const float BankClear = 1.5f;  // The banks reach 1.08 m in from the boundary.
    const float CellM = .65f, PieceCellM = 1.2f;
    // The safety limit on gap plants in one walk, by ground area and in total. It
    // guards the frame time, so no stand should ever come near it.
    internal const float MostPerSquareMetre = .4f;
    internal const int MostPlants = 1000;
    // What an open or nearly empty stand grows to, as a share of that limit. Every
    // cell there has full light, so without a target it would fill to the limit.
    // A thinned gap in a standing wood needs far fewer. Gameplay calibration.
    internal const float OpenStandShare = .7f;
    // Keep this much of every base under the drawn floor.
    internal const float Cover = .004f;

    // One reproducible stream per cell. The seed is the stand and cell, so a
    // plant keeps its place in every walk and every year it has light.
    internal struct Dice
    {
        uint state;
        public Dice(string cell) => state = WoodlandSpruce.Variation(cell) | 1u;
        public float Next()
        {
            state ^= state << 13;
            state ^= state >> 17;
            state ^= state << 5;
            return (state >> 8) / 16777216f;
        }
    }

    public static List<Site> Understorey(string stand, Rect area, RackRelief relief, RackCanopy canopy,
        List<Trunk> trunks, List<Cut> cuts)
    {
        var sites = new List<Site>();
        var claims = new List<float>();
        foreach (var (cell, x0, z0) in Cells(area, CellM))
        {
            var dice = new Dice($"{stand}/plant/{cell}");
            float x = x0 + dice.Next() * CellM, z = z0 + dice.Next() * CellM;
            float roll = dice.Next(), pick = dice.Next(), size = dice.Next(), yaw = dice.Next() * 360, tone = dice.Next();
            if (canopy.Clearance(x, z) < CrownMargin) continue;
            float light = canopy.Light(x, z), track = relief.Distance(x, z);
            float least = track < RackEdge ? EdgeLight : GapLight;
            if (light < least) continue;

            float vigour = Mathf.InverseLerp(least, .8f, light);
            float settled = Settled(x, z, cuts);
            // Broad drifts, so species gather in patches instead of salt and pepper.
            float patch = Mathf.PerlinNoise(211 + x * .21f, 97 + z * .21f);
            float thick = Mathf.PerlinNoise(43 + x * .37f, 151 + z * .37f);
            if (roll > Mathf.Lerp(.42f, .95f, vigour) * (.45f + thick) * settled) continue;

            Kind kind;
            if (vigour < .3f) kind = pick < .5f ? Kind.FernVase : Kind.FernFan;
            else if (patch > .53f) kind = pick < .18f ? Kind.FernFan : pick < .60f ? Kind.BrackenRise : Kind.BrackenSpread;
            else if (patch < .41f) kind = pick < .72f ? Kind.BrambleArch : Kind.FernFan;
            else kind = pick < .34f ? Kind.FernVase : pick < .70f ? Kind.FernFan : pick < .88f ? Kind.BrackenSpread : Kind.BrambleArch;

            float scale = Mathf.Lerp(.74f, 1.12f, vigour) * Mathf.Lerp(.85f, 1.12f, size) * Mathf.Lerp(.7f, 1, settled);
            if (IsBramble(kind) && dice.Next() < .5f) kind = Kind.BrambleEdge;
            scale = Limit(kind, scale);
            float reach = Shapes[(int)kind].reach * scale;
            // No frond may hang over the worn strip, crowd a base ring or hide a sapling.
            if (track < reach || !Inside(area, x, z, BankClear + reach) ||
                !Clear(x, z, .75f * reach, .4f, trunks, cuts, relief)) continue;
            var site = Seat(relief, kind, x, z, yaw, scale, 1, LeafStyle(tone, dice.Next()));
            if (!site.Fits(relief) || track < site.TrackReach) continue;
            sites.Add(site);
            claims.Add(thick + .3f * dice.Next());
        }
        return Thin(sites, claims, OpenStandTarget(area));
    }

    internal static int MostAllowed(Rect area) =>
        Mathf.Min(MostPlants, Mathf.FloorToInt(area.width * area.height * MostPerSquareMetre));

    internal static int OpenStandTarget(Rect area) => Mathf.FloorToInt(MostAllowed(area) * OpenStandShare);

    // Keep the plants with the strongest claim. Claims follow the broad drifts, so
    // an open stand keeps whole patches with bare glades between them rather than
    // an even sprinkle. The same stand always keeps the same plants.
    internal static List<Site> Thin(List<Site> sites, List<float> claims, int most)
    {
        if (sites.Count <= most) return sites;
        var order = new List<int>();
        for (int i = 0; i < sites.Count; i++) order.Add(i);
        order.Sort((a, b) => claims[a] != claims[b] ? claims[b].CompareTo(claims[a]) : a.CompareTo(b));
        order.RemoveRange(most, order.Count - most);
        order.Sort();
        return order.ConvertAll(i => sites[i]);
    }

    // Loose pieces join the clustered litter and cushions already on the floor.
    // They keep off root flares, stump collars and the worn strip.
    public static List<Site> Pieces(string stand, Rect area, RackRelief relief, List<Trunk> trunks, List<Cut> cuts)
    {
        var sites = new List<Site>();
        foreach (var (cell, x0, z0) in Cells(area, PieceCellM))
        {
            var dice = new Dice($"{stand}/floor/{cell}");
            float x = x0 + dice.Next() * PieceCellM, z = z0 + dice.Next() * PieceCellM;
            float roll = dice.Next(), pick = dice.Next();
            float shelter = relief.Shelter(x, z);
            Trunk? near = Nearest(x, z, trunks);
            if (near == null || roll > .30f + .45f * shelter) continue;
            bool sitka = near.Value.sitka;

            Kind kind;
            int count = 1;
            if (pick < .22f && shelter > .3f) kind = Kind.MossBanked + (int)(dice.Next() * 2.99f);
            else if (pick < .42f)
            {
                // What each species drops: Sitka cones, pine cones, acorns or beech husks. Birch and alder drop twigs here.
                kind = sitka ? Kind.ConeLong : near.Value.species switch
                {
                    "scots-pine" => dice.Next() < .5f ? Kind.PineConesA : Kind.PineConesB,
                    "sessile-oak" => Kind.Acorns,
                    "beech" => Kind.BeechMast,
                    _ => Kind.BroadleafFork
                };
                if (sitka) count = 1 + (int)(dice.Next() * 2.99f);
            }
            else if (pick < .60f) kind = sitka || near.Value.species == "scots-pine" ? Kind.SitkaTwig : Kind.BroadleafFork;
            else if (pick < .78f) kind = Kind.SnappedBranchlet;
            else if (pick < .93f || !sitka) kind = Kind.BarkFlakes;
            else kind = Kind.NeedleDrift;

            for (int i = 0; i < count; i++)
            {
                float px = x, pz = z;
                if (i > 0)
                {
                    px += (dice.Next() - .5f) * .7f;
                    pz += (dice.Next() - .5f) * .7f;
                }
                var piece = kind == Kind.ConeLong && dice.Next() < .5f ? Kind.ConeShort : kind;
                float scale = Mathf.Lerp(.82f, 1.15f, dice.Next()), yaw = 360 * dice.Next();
                float reach = Shapes[(int)piece].reach * scale;
                var style = new Vector4(1, 1, 0, 0);
                if (relief.Distance(px, pz) < reach || !Inside(area, px, pz, BankClear + reach) ||
                    !Clear(px, pz, reach, .22f, trunks, cuts, relief)) continue;
                sites.Add(Seat(relief, piece, px, pz, yaw, scale, 1, style));
            }
        }
        return sites;
    }

    internal static IEnumerable<(string cell, float x, float z)> Cells(Rect area, float size)
    {
        // Number cells from the stand's datum, not from this walk's own edge.
        int left = Mathf.FloorToInt(area.xMin / size), right = Mathf.CeilToInt(area.xMax / size);
        int bottom = Mathf.FloorToInt(area.yMin / size), top = Mathf.CeilToInt(area.yMax / size);
        for (int row = bottom; row < top; row++)
        for (int col = left; col < right; col++)
            yield return (FormattableString.Invariant($"{col}/{row}"), col * size, row * size);
    }

    internal static bool Inside(Rect area, float x, float z, float margin) =>
        x > area.xMin + margin && x < area.xMax - margin && z > area.yMin + margin && z < area.yMax - margin;

    internal static float Reach(Kind kind) => Shapes[(int)kind].reach;

    internal static float Flat(Vector3 p, float x, float z) => new Vector2(p.x - x, p.z - z).magnitude;

    internal static bool Clear(float x, float z, float reach, float gap, List<Trunk> trunks, List<Cut> cuts, RackRelief relief)
    {
        // A root flare spreads to roughly one and a half times breast height girth.
        foreach (var trunk in trunks)
            if (Flat(trunk.position, x, z) < trunk.dbh * .0075f + gap + reach) return false;
        foreach (var cut in cuts)
            if (Flat(cut.position, x, z) < cut.dbh * .0125f + .1f + reach) return false;
        foreach (var (position, _) in relief.SaplingBases)
            if (Flat(position, x, z) < .3f + reach) return false;
        foreach (var (position, radius) in relief.Obstacles)
            if (Flat(position, x, z) < radius + reach) return false;
        return true;
    }

    // How far plants have filled the ground the latest nearby felling opened.
    static float Settled(float x, float z, List<Cut> cuts)
    {
        float years = float.PositiveInfinity;
        foreach (var cut in cuts)
            if (Flat(cut.position, x, z) < 2.5f) years = Mathf.Min(years, cut.years);
        return Mathf.Clamp01((years + .5f) / 4);
    }

    internal static Trunk? Nearest(float x, float z, List<Trunk> trunks)
    {
        Trunk? nearest = null;
        float best = 4;
        foreach (var trunk in trunks)
        {
            float distance = Flat(trunk.position, x, z);
            if (distance >= best) continue;
            best = distance;
            nearest = trunk;
        }
        return nearest;
    }

    // Lean the piece with the ground, then sink it until its whole foot is
    // under the drawn triangles, even where they fall away on one side.
    internal static Site Seat(RackRelief relief, Kind kind, float x, float z, float yaw, float scale, float lean, Vector4 style)
    {
        var shape = Shapes[(int)kind];
        scale = Limit(kind, scale);
        var (up, drop) = relief.Rest(x, z, shape.foot * scale, lean);
        if (shape.height > 0)
        {
            // A tilted plant may lift a tip above its upright height. Bound the whole
            // cylinder and shrink uniformly. The original, wider foot still bounds it.
            float rise = shape.height * up.y + shape.reach * Vector3.Cross(up, Vector3.up).magnitude;
            scale = Mathf.Min(scale, MaxHeight / Mathf.Max(shape.height, rise));
        }
        float centre = relief.Height(x, z);
        // A clump of flowers is a wide, stiff ring of stems, so it needs a little more than one stem does.
        float cover = shape.height > 0 || kind >= Kind.BucklerFern && kind <= Kind.Bilberry ? 2.5f * Cover : Cover;
        float sink = Mathf.Max(0, drop + cover - shape.skirt * scale * up.y);
        return new Site(kind, new Vector3(x, centre - sink, z),
            Quaternion.FromToRotation(Vector3.up, up) * Quaternion.Euler(0, yaw, 0), scale, style);
    }
}
