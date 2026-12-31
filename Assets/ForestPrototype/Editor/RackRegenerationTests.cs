using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text.RegularExpressions;
using Newtonsoft.Json.Linq;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.TestTools;
using Object = UnityEngine.Object;
using Cut = RackUndergrowthSites.Cut;
using Kind = RackUndergrowthSites.Kind;
using Seedling = RackFloorCues.Seedling;
using Site = RackUndergrowthSites.Site;
using Trunk = RackUndergrowthSites.Trunk;

// What the walk reads from the snapshot's "regeneration" member and how it draws the forest floor
// from it. The two fixtures are synthetic snapshots with Management's exact field names: a sunlit
// gap at one end of the rack, closed canopy at the other, and one of every odd case.
public sealed class RackRegenerationTests
{
    const string Fixtures = "Assets/ForestPrototype/Editor/Fixtures/";
    static readonly string[] Planted = { "SessileOak", "EuropeanBeech", "SitkaSpruce", "ScotsPine", "DownyBirch", "CommonAlder" };

    static JObject Load(string name) => JObject.Parse(File.ReadAllText(Fixtures + name + ".json"));
    static JObject Floor() => Load("RackFloorFixture");
    static JToken CellOf(JObject snapshot, int column, int row) =>
        snapshot["regeneration"]["cells"].First(c => (int)c["column"] == column && (int)c["row"] == row);
    static RackRegeneration Read(JObject snapshot) => RackRegeneration.Read(snapshot["regeneration"]);
    static RackRegeneration.Cell At(RackRegeneration report, int column, int row) =>
        report.Cells.Single(c => c.Column == column && c.Row == row);

    HashSet<GameObject> before;

    [SetUp] public void Open() => before = new HashSet<GameObject>(Object.FindObjectsByType<GameObject>());

    [TearDown] public void Close()
    {
        foreach (var made in Object.FindObjectsByType<GameObject>())
            if (made && !before.Contains(made) && !made.transform.parent) Object.DestroyImmediate(made);
    }

    // ---- Reading ----

    [Test]
    public void EdgeBrambleFollowsBrambleEvenWhenBrackenIsUnreported()
    {
        var data = Floor();
        foreach (var cell in data["regeneration"]["cells"])
        {
            cell["bracken"] = null;
            cell["bramble"] = .5;
        }
        var s = Grow(data);
        Assert.That(s.report.Odd, Is.Zero);
        Assert.That(s.undergrowth.Select(p => p.kind).Distinct(), Is.EquivalentTo(new[] { Kind.BrambleArch, Kind.BrambleEdge }));
        var edge = s.undergrowth.Where(p => p.kind == Kind.BrambleEdge).ToList();
        Assert.That(edge, Is.Not.Empty);
        foreach (var site in edge) Assert.That(RackFloorCues.Contradicts(site, s.report), Is.True);
        foreach (var cell in data["regeneration"]["cells"])
        {
            cell["bracken"] = 0;
            cell["bramble"] = null;
        }
        var brackenOnly = Read(data);
        foreach (var site in edge) Assert.That(RackFloorCues.Contradicts(site, brackenOnly), Is.False);
        Assert.That(Grow(data).undergrowth, Is.Empty);
    }

    [Test]
    public void DrawnClumpAreasFollowReportedCover()
    {
        var data = Floor();
        data["trees"] = data["stumps"] = data["plantedSaplings"] = new JArray();
        data["regeneration"]["naturalPlants"] = new JArray();
        foreach (var cell in data["regeneration"]["cells"])
        {
            cell["bands"] = new JArray();
            cell["bramble"] = cell["bracken"] = (int)cell["column"] > 0 && (int)cell["row"] is > 0 and < 15 ? .35 : 0;
        }
        var s = Grow(data);
        Assert.That(s.report.Odd, Is.Zero);
        // An unobstructed stand removes the effect of tracks, stumps and seedlings.
        float target = s.report.Cells.Sum(c => c.Bramble.Value) * s.report.CellM * s.report.CellM;
        foreach (bool bramble in new[] { true, false })
        {
            var sites = s.undergrowth.Where(p => (p.kind is Kind.BrambleArch or Kind.BrambleEdge) == bramble);
            float drawn = sites.Sum(p => Mathf.PI * Mathf.Pow(.8f * p.Reach, 2));
            Assert.That(drawn / target, Is.InRange(.9f, 1.1f), bramble ? "bramble" : "bracken");
        }
    }

    [Test]
    public void TheFixtureHasTheLiveShapeAndEveryCase()
    {
        var data = Floor();
        Assert.That(((JObject)data["regeneration"]).Properties().Select(p => p.Name), Is.EqualTo(new[] { "gridCellM", "cells", "naturalPlants" }));
        foreach (JObject cell in data["regeneration"]["cells"])
        {
            Assert.That(cell.Properties().Select(p => p.Name), Is.EqualTo(new[] { "column", "row", "centreXM", "centreZM", "light", "bramble", "bracken", "bands" }));
            if (cell["bands"] is JArray bands)
                foreach (JObject band in bands)
                    Assert.That(band.Properties().Select(p => p.Name), Is.EqualTo(new[] { "speciesId", "heightM", "establishYear", "originYear",
                        "abundance", "represented", "expectedBrowsedFraction", "browseAssessmentYear" }));
        }
        foreach (JObject plant in data["regeneration"]["naturalPlants"])
            Assert.That(plant.Properties().Select(p => p.Name), Is.EqualTo(new[] { "id", "speciesId", "rackIndex", "inBuffer", "xM", "zM", "heightM", "establishYear" }));

        var report = Read(data);
        Assert.That(report.CellM, Is.EqualTo(2.5f));
        Assert.That(report.Cells.Count, Is.EqualTo(128));
        Assert.That(report.Odd + report.Unknown, Is.Zero);
        Assert.That(report.Cells.SelectMany(c => c.Bands).Select(b => b.Species).Distinct(), Is.EquivalentTo(new[] { "sitka-spruce", "sessile-oak", "beech" }));
        Assert.That(report.Plants.Select(p => p.Species).Distinct(), Is.EquivalentTo(new[] { "scots-pine", "downy-birch", "common-alder" }));
        Assert.That(data["plantedSaplings"].Select(p => (string)p["species"]), Is.EquivalentTo(Planted));
        Assert.That(Load("RackLegacyFixture").ContainsKey("regeneration"), Is.False);
    }

    [Test]
    public void EveryValueIsReadAsSent()
    {
        var report = Read(Floor());
        var cell = At(report, 4, 3);
        Assert.That((cell.Centre.x, cell.Centre.y), Is.EqualTo((11.25f, 8.75f)));
        Assert.That((cell.Light, cell.Bramble, cell.Bracken), Is.EqualTo(((float?)1f, (float?).15f, (float?).2f)));
        var band = cell.Bands[0];
        Assert.That((band.Species, band.HeightM, band.EstablishYear, band.OriginYear, band.Abundance, band.Represented),
            Is.EqualTo(("sitka-spruce", 1.24f, 2, 2, .11f, true)));
        Assert.That(At(report, 2, 11).Bands.Single().Represented, Is.False);
        var plant = report.Plants.Single(p => p.Id == "BA-0003");
        Assert.That((plant.Species, plant.X, plant.Z, plant.HeightM), Is.EqualTo(("common-alder", 12.6f, 13.6f, 1.3f)));
        Assert.That(report.At(11.2f, 8.8f), Is.SameAs(cell));
        Assert.That(report.At(-1, 5), Is.Null);
    }

    [Test]
    public void NullIsNoValueAndNeverZero()
    {
        var report = Read(Floor());
        var nothing = At(report, 0, 15);
        Assert.That((nothing.Bramble, nothing.Bracken), Is.EqualTo(((float?)null, (float?)null)));
        Assert.That(nothing.Bands, Is.Empty);
        Assert.That(nothing.Light, Is.Not.Null);
        Assert.That(At(report, 0, 14).Bramble, Is.EqualTo(0f));
        var half = At(report, 7, 8);
        Assert.That((half.Bramble, half.Bracken), Is.EqualTo(((float?)0f, (float?)null)));

        // Everything that may be null at once: light alone still finds its cells.
        var data = Floor();
        data["regeneration"]["gridCellM"] = null;
        data["regeneration"]["naturalPlants"] = null;
        foreach (var cell in data["regeneration"]["cells"]) cell["bramble"] = cell["bracken"] = cell["bands"] = null;
        var light = Read(data);
        Assert.That((light.Odd, light.Plants.Count, light.CellM), Is.EqualTo((0, 0, 2.5f)));
        Assert.That(light.Brightness(11.25f, 8.75f).tone, Is.EqualTo(1).Within(.001f));
    }

    // The wire names are camelCase. A name in another case is another field, so it brings nothing.
    [TestCase("light", "Light")]
    [TestCase("bramble", "Bramble")]
    [TestCase("bracken", "Bracken")]
    [TestCase("column", "Column")]
    [TestCase("centreXM", "centreXm")]
    [TestCase("bands", "Bands")]
    public void NamesAreReadWithTheirExactCasing(string name, string other)
    {
        var data = Floor();
        var cell = (JObject)CellOf(data, 3, 3);
        cell[other] = cell[name].DeepClone();
        cell.Remove(name);
        var report = Read(data);
        var read = report.Cells.SingleOrDefault(c => c.Column == 3 && c.Row == 3);
        Assert.That(name switch {
            "light" => read.Light == null,
            "bramble" => read.Bramble == null,
            "bracken" => read.Bracken == null,
            "bands" => read.Bands.Count == 0,
            _ => read == null && report.Odd == 1
        }, Is.True);
    }

    [Test]
    public void WithoutTheMemberNothingIsReadOrLogged()
    {
        Assert.That(Read(Load("RackLegacyFixture")), Is.Null);
        var data = Floor();
        data["regeneration"] = null;
        Assert.That(Read(data), Is.Null);
        LogAssert.NoUnexpectedReceived();
    }

    [TestCase("5")]
    [TestCase("'soon'")]
    [TestCase("[]")]
    [TestCase("{}")]
    [TestCase("{cells:null}")]
    [TestCase("{cells:{}}")]
    public void AMemberThatCannotBeReadIsIgnoredWithOneLogLine(string json)
    {
        LogAssert.Expect(LogType.Log, new Regex("^CCF_RACK_REGENERATION ignored"));
        Assert.That(RackRegeneration.Read(JToken.Parse(json)), Is.Null);
        LogAssert.NoUnexpectedReceived();
    }

    [TestCase("cells", "5")]
    [TestCase("cells", "{column:1.5,row:0,centreXM:0,centreZM:0,light:0}")]
    [TestCase("cells", "{column:3,row:3,centreXM:8.75,centreZM:8.75,light:0}")]      // the same cell twice
    [TestCase("cells", "{column:99999999999999999999999,row:0,centreXM:0,centreZM:0,light:0}")]
    [TestCase("cells", "{column:90,row:0,centreXM:1e300,centreZM:0,light:0}")]
    [TestCase("bands", "null")]
    [TestCase("bands", "{speciesId:'beech',heightM:-1,establishYear:1,originYear:1,abundance:.1,represented:true}")]
    [TestCase("bands", "{speciesId:'beech',heightM:'1',establishYear:1,originYear:1,abundance:.1,represented:true}")]
    [TestCase("bands", "{speciesId:'beech',heightM:1,establishYear:1,originYear:1,abundance:NaN,represented:true}")]
    [TestCase("bands", "{speciesId:'beech',heightM:1,establishYear:1,originYear:1,abundance:.1,represented:null}")]
    [TestCase("bands", "{speciesId:'beech',heightM:1,establishYear:1,originYear:1,abundance:.1}")]
    [TestCase("naturalPlants", "{id:'x',speciesId:'scots-pine',xM:1,zM:null,heightM:1}")]
    [TestCase("naturalPlants", "{id:'SP-0001',speciesId:'scots-pine',xM:9.2,zM:14.6,heightM:.74}")]          // the same plant twice
    [TestCase("naturalPlants", "{id:' ',speciesId:'scots-pine',xM:1,zM:1,heightM:1}")]
    public void AnOddItemIsLeftOutAndTheRestStays(string list, string item)
    {
        var whole = Read(Floor());
        var data = Floor();
        var target = list == "bands" ? CellOf(data, 3, 3)["bands"] : data["regeneration"][list];
        ((JArray)target).Add(JToken.Parse(item));
        var report = Read(data);
        Assert.That(report.Odd, Is.EqualTo(1));
        Assert.That((report.Cells.Count, report.Plants.Count, report.Cells.Sum(c => c.Bands.Count)),
            Is.EqualTo((whole.Cells.Count, whole.Plants.Count, whole.Cells.Sum(c => c.Bands.Count))));
    }

    [TestCase("light", "1.5")]
    [TestCase("bramble", "-.1")]
    [TestCase("bracken", "'much'")]
    [TestCase("bands", "7")]
    public void AnOddValueLosesOnlyItself(string name, string json)
    {
        var data = Floor();
        CellOf(data, 3, 3)[name] = JToken.Parse(json);
        var report = Read(data);
        var cell = At(report, 3, 3);
        Assert.That(report.Odd, Is.EqualTo(1));
        Assert.That((cell.Light == null, cell.Bramble == null, cell.Bracken == null, cell.Bands.Count == 0),
            Is.EqualTo((name == "light", name == "bramble", name == "bracken", name == "bands")));
    }

    // ---- One grid for all cells ----

    // One cell in a closed corner, with everything a cell can have, whose centre or index is wrong.
    static JToken Spoil(JObject data, string where, string name, float by)
    {
        var cells = (JArray)data["regeneration"]["cells"];
        var cell = CellOf(data, 0, 0);
        cell.Remove();
        cell["light"] = 1.0;
        cell["bramble"] = cell["bracken"] = .8;
        cell["bands"] = CellOf(data, 3, 3)["bands"].DeepClone();
        cell[name] = name is "column" or "row" ? new JValue((long)cell[name] + (long)by) : new JValue((double)cell[name] + by);
        cells.Insert(where == "first" ? 0 : where == "last" ? cells.Count : cells.Count / 2, cell);
        return cell;
    }

    // Every untouched cell keeps its place, light and cover, and the bad cell shows nothing anywhere.
    [Test]
    public void OneMisplacedCellMovesNothingElse([Values("first", "middle", "last")] string where, [Values] bool stated,
        [Values("centreXM 25", "centreZM 25", "centreXM 2.5", "centreZM -1", "centreXM -.02", "column 3", "row 9", "column 40")] string change)
    {
        // The same floor without that cell at all is what must remain.
        var without = Floor();
        CellOf(without, 0, 0).Remove();
        // No cover reported in the open end, so that any decoration there would show.
        void Bare(JObject d) { foreach (var c in d["regeneration"]["cells"]) c["bramble"] = c["bracken"] = 0; }
        Bare(without);
        var data = Floor();
        Bare(data);
        if (!stated) data["regeneration"]["gridCellM"] = without["regeneration"]["gridCellM"] = null;
        Spoil(data, where, change.Split(' ')[0], float.Parse(change.Split(' ')[1], System.Globalization.CultureInfo.InvariantCulture));

        var expected = Grow(without);
        var s = Grow(data);
        Assert.That((s.report.Odd, s.report.CellM, s.report.Cells.Count), Is.EqualTo((1, 2.5f, 127)));
        foreach (var cell in s.report.Cells)
        {
            var same = At(expected.report, cell.Column, cell.Row);
            Assert.That(s.report.At(cell.Centre.x, cell.Centre.y), Is.SameAs(cell));
            Assert.That((cell.Centre, cell.Light, cell.Bramble, cell.Bracken, cell.Bands.Count),
                Is.EqualTo((same.Centre, same.Light, same.Bramble, same.Bracken, same.Bands.Count)));
        }
        for (float x = -1; x < 32; x += .7f)
        for (float z = -1; z < 45; z += .7f)
            Assert.That(s.report.Brightness(x, z), Is.EqualTo(expected.report.Brightness(x, z)));
        var decoration = RackUndergrowthSites.Understorey("MA-A", s.area, s.relief,
            new RackCanopy(s.area, s.trunks.Select(t => (t.position, t.crown))), s.trunks, s.cuts);
        Assert.That(decoration.Where(p => RackFloorCues.Contradicts(p, s.report)), Is.EqualTo(decoration.Where(p => RackFloorCues.Contradicts(p, expected.report))));
        Assert.That(decoration.Count(p => RackFloorCues.Contradicts(p, s.report)), Is.GreaterThan(3));
        Assert.That(s.undergrowth, Is.Empty);
        Assert.That(s.seedlings, Is.EqualTo(expected.seedlings));
        Assert.That(Layout(s), Is.EqualTo(Layout(expected)));
    }

    [Test]
    public void SeveralMisplacedCellsAreLeftOutAndTheRestStays([Values] bool stated)
    {
        var data = Floor();
        var cells = (JArray)data["regeneration"]["cells"];
        if (!stated) data["regeneration"]["gridCellM"] = null;
        for (int i = 0; i < 50; i++) cells[i]["centreXM"] = (double)cells[i]["centreXM"] + 1 + i;
        var report = Read(data);
        Assert.That((report.Odd, report.CellM, report.Cells.Count), Is.EqualTo((50, 2.5f, 78)));
        foreach (var cell in report.Cells) Assert.That(report.At(cell.Centre.x, cell.Centre.y), Is.SameAs(cell));
    }

    // Two of three witnesses are enough: the stated size and one cell, or two cells.
    [Test]
    public void AShortListStillFindsItsBadCell([Values] bool stated, [Values] bool badFirst)
    {
        var data = Floor();
        var good = new[] { CellOf(data, 3, 3), CellOf(data, 4, 9) }.Take(stated ? 1 : 2);
        var bad = CellOf(data, 5, 5);
        bad["centreXM"] = 60;
        data["regeneration"]["cells"] = new JArray(badFirst ? good.Prepend(bad) : good.Append(bad));
        if (!stated) data["regeneration"]["gridCellM"] = null;
        var report = Read(data);
        Assert.That((report.Odd, report.CellM, report.Cells.Count), Is.EqualTo((1, 2.5f, stated ? 1 : 2)));
        Assert.That(report.At(8.75f, 8.75f).Row, Is.EqualTo(3));
    }

    // A report of two cells and no size. One centre asks for one size across and another along, so it
    // is wrong on any grid and cannot outvote its sound neighbour, which reports no cover at all.
    [Test]
    public void AContradictoryCellDoesNotTakeItsOnlyNeighbourWithIt([Values] bool badFirst, [Values("centreXM", "centreZM")] string axis)
    {
        JObject Pair(bool both)
        {
            var data = Floor();
            JToken bad = CellOf(data, 4, 0), sound = CellOf(data, 4, 1);
            foreach (var cell in new[] { bad, sound }) cell["bramble"] = cell["bracken"] = 0;
            bad[axis] = (double)bad[axis] + 25;   // 36.25 across, or 26.25 along.
            data["regeneration"]["gridCellM"] = null;
            data["regeneration"]["cells"] = !both ? new JArray(sound) : badFirst ? new JArray(bad, sound) : new JArray(sound, bad);
            return data;
        }
        var alone = Grow(Pair(false));
        var s = Grow(Pair(true));
        Assert.That(s.report, Is.Not.Null, "the whole report was dropped");
        Assert.That((s.report.Odd, s.report.CellM, s.report.Cells.Count), Is.EqualTo((1, 2.5f, 1)));
        var kept = At(s.report, 4, 1);
        Assert.That((kept.Centre, kept.Bramble, kept.Bracken), Is.EqualTo((new Vector2(11.25f, 3.75f), (float?)0f, (float?)0f)));
        Assert.That(s.report.At(11.25f, 1.25f), Is.Null);

        // A wide arch may miss the small test cell. Exercise both bramble silhouettes
        // right at its centre as well as every naturally placed clump round it.
        var decoration = RackUndergrowthSites.Understorey("MA-A", s.area, s.relief,
            new RackCanopy(s.area, s.trunks.Select(t => (t.position, t.crown))), s.trunks, s.cuts);
        foreach (var kind in new[] { Kind.BrambleArch, Kind.BrambleEdge })
            decoration.Add(RackUndergrowthSites.Seat(s.relief, kind, kept.Centre.x, kept.Centre.y, 0, 1, 1, Vector4.one));
        var inside = decoration.Where(p => kept == s.report.At(p.position.x, p.position.z)).ToList();
        Assert.That(inside.Select(p => p.kind), Is.SupersetOf(new[] { Kind.BrambleArch, Kind.BrambleEdge }));
        var removed = decoration.Where(p => RackFloorCues.Contradicts(p, s.report)).ToList();
        Assert.That(removed, Is.SupersetOf(inside));
        Assert.That(removed, Is.EqualTo(decoration.Where(p => RackFloorCues.Contradicts(p, alone.report))));
        Assert.That(Layout(s), Is.EqualTo(Layout(alone)));
    }

    // Two cells that each make sense, but on different grids, still say nothing together. A third
    // that contradicts itself does not settle it. Nor is a report used when most of its cells are wrong.
    [TestCase("4 1 2.5 2.5", "3 3 5 5")]
    [TestCase("4 1 2.5 2.5", "3 3 5 5", "5 5 9 2.5")]
    [TestCase("4 1 2.5 2.5", "4 0 8 2.5", "5 5 9 2.5")]
    [TestCase("4 1 2.5 2.5", "3 3 2.5 2.5", "4 0 8 2.5", "5 5 2.5 9", "6 6 5 5")]
    [TestCase("4 0 8 2.5")]
    public void ShortListsWithoutOneGridAreIgnored(params string[] cells)
    {
        foreach (var order in new[] { cells, cells.Reverse() })
        {
            var data = Floor();
            data["regeneration"]["gridCellM"] = null;
            data["regeneration"]["cells"] = new JArray(order.Select(text =>
            {
                var part = text.Split(' ').Select(v => double.Parse(v, System.Globalization.CultureInfo.InvariantCulture)).ToArray();
                return new JObject { ["column"] = (int)part[0], ["row"] = (int)part[1], ["centreXM"] = (part[0] + .5) * part[2],
                    ["centreZM"] = (part[1] + .5) * part[3], ["light"] = .5, ["bramble"] = 0.0, ["bracken"] = 0.0 };
            }));
            LogAssert.Expect(LogType.Log, new Regex("^CCF_RACK_REGENERATION ignored: its cells do not stand on one grid$"));
            Assert.That(Read(data), Is.Null);
        }
        LogAssert.NoUnexpectedReceived();
    }

    // The engine's rule: (index + 0.5) * size as a float, from the world's origin, only for cells inside the rack.
    [Test]
    public void EveryGridTheEngineCanSendIsRead([Values(2.5f, 5f, 1.7f)] float size, [Values(0, -7, 1990, 3980, -3980)] int offset, [Values] bool stated)
    {
        var cells = new JArray();
        for (int row = 0; row < 14; row++)
        for (int column = 0; column < 9; column++)
        {
            if ((column - 4) * (column - 4) + (row - 7) * (row - 7) > 30) continue;   // A rack that is not a rectangle.
            float x = (float)((column + offset + .5) * (double)size), z = (float)((row - offset + .5) * (double)size);
            cells.Add(JObject.Parse(FormattableString.Invariant($"{{column:{column + offset},row:{row - offset},centreXM:{x:R},centreZM:{z:R},light:.5}}")));
        }
        var data = new JObject { ["gridCellM"] = stated ? new JValue((double)size) : null, ["cells"] = cells };
        var report = RackRegeneration.Read(JToken.Parse(data.ToString()));
        Assert.That((report.Odd, report.Cells.Count), Is.EqualTo((0, cells.Count)));
        Assert.That(report.CellM, Is.EqualTo(size).Within(1e-5f));
        foreach (var cell in report.Cells) Assert.That(report.At(cell.Centre.x, cell.Centre.y), Is.SameAs(cell));
    }

    static IEnumerable<TestCaseData> NoCommonGrid()
    {
        TestCaseData Case(string name, Action<JObject> change) => new TestCaseData(change).SetName("CellsWithoutOneGridAreIgnored(" + name + ")");
        void Each(JObject d, Action<JToken, int> change)
        {
            int i = 0;
            foreach (var cell in d["regeneration"]["cells"]) change(cell, i++);
        }
        foreach (double size in new[] { 5, 2.4, 2.501, 2.5004, 1.25, 19 }) yield return Case("size " + size, d => d["regeneration"]["gridCellM"] = size);
        foreach (bool stated in new[] { true, false })
        {
            string with = stated ? " with a size" : " without a size";
            Action<JObject> And(Action<JObject> change) => d => { if (!stated) d["regeneration"]["gridCellM"] = null; change(d); };
            yield return Case("another origin" + with, And(d => Each(d, (c, i) => c["centreXM"] = (double)c["centreXM"] + 1)));
            yield return Case("scattered" + with, And(d => Each(d, (c, i) => c["centreZM"] = 3 + i * 7 % 31)));
            yield return Case("most cells wrong" + with, And(d => Each(d, (c, i) => { if (i < 70) c["centreXM"] = 100 + i; })));
            yield return Case("all in one place" + with, And(d => Each(d, (c, i) => c["centreXM"] = c["centreZM"] = 0)));
            yield return Case("no readable cell" + with, And(d => Each(d, (c, i) => c["row"] = null)));
        }
    }

    // As with a member that cannot be read: one line, and the walk keeps the floor it has without a report.
    [TestCaseSource(nameof(NoCommonGrid))]
    public void CellsWithoutOneGridAreIgnored(Action<JObject> change)
    {
        var data = Floor();
        change(data);
        LogAssert.Expect(LogType.Log, new Regex("^CCF_RACK_REGENERATION ignored: its cells do not stand on one grid$"));
        Assert.That(Read(data), Is.Null);
        LogAssert.NoUnexpectedReceived();
    }

    [Test]
    public void ACellWithAnothersIndexDoesNotTakeItsPlace()
    {
        var data = Floor();
        var wrong = CellOf(data, 0, 0);
        (wrong["column"], wrong["row"], wrong["light"]) = (3, 3, 0);   // Before the real one in the list.
        var report = Read(data);
        Assert.That((report.Odd, report.Cells.Count), Is.EqualTo((1, 127)));
        Assert.That(At(report, 3, 3).Centre, Is.EqualTo(new Vector2(8.75f, 8.75f)));
        Assert.That(At(report, 3, 3).Light, Is.EqualTo(1));
    }

    [Test]
    public void APlantWithAnothersIdDoesNotPushItOut([Values] bool first)
    {
        var data = Floor();
        var plants = (JArray)data["regeneration"]["naturalPlants"];
        plants[first ? 0 : plants.Count - 1]["id"] = (string)plants[1]["id"];
        var report = Read(data);
        Assert.That(report.Odd, Is.EqualTo(1));
        Assert.That(report.Plants.Select(p => (p.X, p.Z)), Is.EqualTo(Read(Floor()).Plants.Select(p => (p.X, p.Z))));
    }

    // Includes both bramble forms, the fitted transforms, kind indices and all four style components.
    [Test]
    public void TheFixtureKeepsTheSamePlantsAndStylesWithOrWithoutFloorLight()
    {
        var data = Floor();
        var expected = Layout(Grow(data));
        Assert.That(expected.ToString("X8"), Is.EqualTo("77C568F5"));
        foreach (var cell in data["regeneration"]["cells"]) cell["light"] = null;
        Assert.That(Layout(Grow(data)), Is.EqualTo(expected), "the shader alone lights these plants");
    }

    [Test]
    public void LaterFieldsAndSpeciesAreTolerated()
    {
        var data = Floor();
        data["regeneration"]["surface"] = "moss";
        CellOf(data, 3, 3)["flush"] = new JObject();
        ((JArray)CellOf(data, 3, 3)["bands"]).Add(JObject.Parse("{speciesId:'rowan',heightM:1,establishYear:1,originYear:1,abundance:.1,represented:true}"));
        ((JArray)data["regeneration"]["naturalPlants"]).Add(JObject.Parse("{id:'R1',speciesId:'rowan',xM:1,zM:1,heightM:1}"));
        var report = Read(data);
        Assert.That((report.Unknown, report.Odd, report.Plants.Count), Is.EqualTo((2, 0, Read(Floor()).Plants.Count)));
    }

    // ---- The floor drawn from it ----

    sealed class Stand
    {
        public Rect area;
        public List<Trunk> trunks;
        public List<Cut> cuts;
        public RackRelief relief;
        public RackRegeneration report;
        public List<Seedling> seedlings;
        public List<Site> undergrowth;
        public IEnumerable<Seedling> Bands => seedlings.Where(s => !s.own);
    }

    // The fixture's floor, with the same relief, stems and stumps as the walk.
    static Stand Grow(JObject data)
    {
        var bounds = data["stand"]["bounds"];
        var s = new Stand { area = Rect.MinMaxRect((float)bounds["minXM"], (float)bounds["minZM"], (float)bounds["maxXM"], (float)bounds["maxZM"]) };
        s.trunks = data["trees"].Select(t => new Trunk(new Vector3((float)t["xM"], 0, (float)t["zM"]), (float)t["dbhCm"],
            (float)t["crownRadiusM"], (bool)t["isLiving"], true)).ToList();
        s.cuts = data["stumps"].Select(t => new Cut(new Vector3((float)t["xM"], 0, (float)t["zM"]), (float)t["dbhCm"], 6)).ToList();
        var ground = new GameObject("test floor").transform;
        ground.position = new Vector3(s.area.center.x, -.5f, s.area.center.y);
        ground.localScale = new Vector3(s.area.width, 1, s.area.height);
        s.relief = new RackRelief(ground, s.trunks.Select(t => (t.position, t.dbh)).ToList(),
            Resources.Load<GameObject>("Woodland/ForestFloor").GetComponent<WoodlandFloor>().relief, RackSaplings.Feet(data["plantedSaplings"]));
        foreach (var sapling in data["plantedSaplings"])
            s.relief.SaplingBases.Add((new Vector3((float)sapling["xM"], 0, (float)sapling["zM"]), true));
        s.report = Read(data);
        if (s.report == null) return s;
        s.seedlings = RackFloorCues.Seedlings("MA-A", s.area, s.relief, s.trunks, s.cuts, s.report);
        s.undergrowth = RackFloorCues.Undergrowth("MA-A", s.area, s.relief, s.trunks, s.cuts, s.seedlings, s.report);
        return s;
    }

    static float Flat(Vector3 a, Vector2 b) => new Vector2(a.x - b.x, a.z - b.y).magnitude;
    static uint Layout(Stand s) => RackUndergrowth.Layout(s.undergrowth, s.seedlings.ConvertAll(p => RackFloorCues.Stand(p, s.relief)));

    [Test]
    public void EveryRepresentedBandStandsInItsOwnCellAtTheEnginesHeight()
    {
        var s = Grow(Floor());
        int bands = 0;
        foreach (var cell in s.report.Cells)
        {
            var here = s.Bands.Where(p => s.report.At(p.position.x, p.position.y) == cell).ToList();
            var represented = cell.Bands.Where(b => b.Represented).ToList();
            Assert.That(here.Select(p => p.species).Distinct(), Is.EquivalentTo(represented.Select(b => b.Species).Distinct()));
            Assert.That(here.Count, Is.LessThanOrEqualTo(RackFloorCues.MostPerCell));
            foreach (var band in represented)
            {
                bands++;
                Assert.That(here.Any(p => p.species == band.Species && p.height == band.HeightM), Is.True, "the engine's height is shown");
            }
            foreach (var plant in here)
                Assert.That(represented.Any(b => b.Species == plant.species && plant.height <= b.HeightM && plant.height >= .77f * b.HeightM), Is.True);
        }
        Assert.That(bands, Is.GreaterThan(20));
    }

    [Test]
    public void TheEnginesTinyRemainderIsNotShownAsAGroup()
    {
        var s = Grow(Floor());
        Assert.That(At(s.report, 2, 11).Bands, Has.Count.EqualTo(1));
        Assert.That(s.Bands.Where(p => s.report.At(p.position.x, p.position.y) == At(s.report, 2, 11)), Is.Empty);
        // Beside a real band, only the real one stands.
        Assert.That(s.Bands.Where(p => s.report.At(p.position.x, p.position.y) == At(s.report, 5, 11)).Select(p => p.species).Distinct(),
            Is.EqualTo(new[] { "sitka-spruce" }));
    }

    [Test]
    public void NaturalPineBirchAndAlderStandExactlyWhereTheEngineHasThem()
    {
        var data = Floor();
        ((JArray)data["regeneration"]["naturalPlants"]).Add(JObject.Parse("{id:'far',speciesId:'scots-pine',xM:900,zM:1,heightM:1}"));
        var s = Grow(data);
        var own = s.seedlings.Where(p => p.own).Select(p => (p.species, p.position.x, p.position.y, p.height));
        Assert.That(own, Is.EquivalentTo(s.report.Plants.Where(p => p.Id != "far").Select(p => (p.Species, p.X, p.Z, p.HeightM))));
    }

    [Test]
    public void MoreAbundanceNeverShowsFewerPlantsAndNeverACount()
    {
        int last = 0;
        for (float abundance = .0025f; abundance < 2; abundance *= 1.3f)
        {
            int shown = RackFloorCues.Shown(abundance, 2.5f);
            Assert.That(shown, Is.GreaterThanOrEqualTo(last).And.InRange(1, RackFloorCues.MostPerBand));
            last = shown;
        }
        Assert.That(last, Is.EqualTo(RackFloorCues.MostPerBand));
        // The same abundance per square metre looks the same on a coarser grid.
        Assert.That(RackFloorCues.Shown(.04f, 5), Is.EqualTo(RackFloorCues.Shown(.01f, 2.5f)));
    }

    [Test]
    public void TheSameReportAlwaysGivesTheSameFloor()
    {
        var first = Grow(Floor());
        Assert.That(Layout(Grow(Floor())), Is.EqualTo(Layout(first)));

        // Neither the order of the lists nor a change in one cell moves a seedling elsewhere.
        var data = Floor();
        data["regeneration"]["cells"] = new JArray(data["regeneration"]["cells"].Reverse());
        ((JArray)CellOf(data, 3, 2)["bands"]).Clear();
        var other = Grow(data);
        var changed = At(other.report, 3, 2);
        Assert.That(other.Bands.Select(p => (p.position, p.height, p.yaw)), Is.EquivalentTo(first.Bands
            .Where(p => other.report.At(p.position.x, p.position.y) != changed).Select(p => (p.position, p.height, p.yaw))));
        Assert.That(other.seedlings.Count, Is.LessThan(first.seedlings.Count));
    }

    [Test]
    public void SeedlingsKeepClearOfTrunksStumpsSheltersAndWheelMarks()
    {
        var data = Floor();
        // The same young growth in every cell, under the crowns and on the worn rack as well.
        foreach (var cell in data["regeneration"]["cells"]) cell["bands"] = CellOf(data, 3, 3)["bands"].DeepClone();
        var s = Grow(data);
        Assert.That(s.Bands.Count(), Is.GreaterThan(600));
        foreach (var plant in s.Bands)
        {
            foreach (var trunk in s.trunks) Assert.That(Flat(trunk.position, plant.position), Is.GreaterThan(trunk.dbh * .0075f + .2f));
            foreach (var cut in s.cuts) Assert.That(Flat(cut.position, plant.position), Is.GreaterThan(cut.dbh * .0125f));
            foreach (var (position, _) in s.relief.SaplingBases) Assert.That(Flat(position, plant.position), Is.GreaterThan(.3f));
            float track = s.relief.Distance(plant.position.x, plant.position.y);
            Assert.That(track is >= 0 or <= -1.1f, Is.True, "never on a wheel mark");
            var site = RackFloorCues.Stand(plant, s.relief);
            Assert.That(site.position.y - site.Skirt, Is.LessThan(s.relief.Height(plant.position.x, plant.position.y)), "rooted");
            Assert.That(s.relief.Height(plant.position.x, plant.position.y) - site.position.y, Is.LessThan(.05f), "and not buried");
        }
    }

    [Test]
    public void BrambleAndBrackenStandOnlyWhereTheEngineHasThem()
    {
        var s = Grow(Floor());
        foreach (bool bramble in new[] { true, false })
        {
            var here = s.undergrowth.Where(p => (p.kind is Kind.BrambleArch or Kind.BrambleEdge) == bramble).ToList();
            Assert.That(here, Is.Not.Empty);
            foreach (var clump in here)
            {
                var cell = s.report.At(clump.position.x, clump.position.z);
                Assert.That(bramble ? cell.Bramble : cell.Bracken, Is.GreaterThan(0));
            }
            // The western cells have seven times the bramble of the eastern ones, and the other way round.
            int west = here.Count(p => p.position.x < 7.5f), east = here.Count(p => p.position.x > 12.5f);
            Assert.That(bramble ? west : east, Is.GreaterThan(2 * (bramble ? east : west)));
        }
        Assert.That(s.undergrowth.All(p => p.kind is Kind.BrambleArch or Kind.BrambleEdge or Kind.BrackenRise or Kind.BrackenSpread), Is.True);
    }

    [Test]
    public void DecorationNeverContradictsTheReport()
    {
        var data = Floor();
        // Open the closed end too, so that the decoration wants to grow there.
        data["trees"] = new JArray(data["trees"].Where(t => (float)t["xM"] > 20 || (float)t["zM"] < 17 || (float)t["xM"] < 4));
        foreach (var cell in data["regeneration"]["cells"]) cell["bramble"] = cell["bracken"] = 0;
        foreach (int row in new[] { 13, 14, 15 })
        for (int column = 3; column < 6; column++)
        {
            CellOf(data, column, row)["bracken"] = null;                  // No value: ferns and bracken may stay
        }
        var s = Grow(data);
        var crowns = s.trunks.Select(t => (t.position, t.crown));
        var decoration = RackUndergrowthSites.Understorey("MA-A", s.area, s.relief, new RackCanopy(s.area, crowns), s.trunks, s.cuts);
        bool Reported(Site p) => s.report.At(p.position.x, p.position.z) != null;
        Assert.That(decoration.Count(p => Reported(p) && (p.kind is Kind.BrambleArch or Kind.BrambleEdge)), Is.GreaterThan(3));

        var kept = decoration.Where(p => !RackFloorCues.Contradicts(p, s.report)).ToList();
        Assert.That(s.undergrowth, Is.Empty);
        Assert.That(kept.Count(p => Reported(p) && (p.kind is Kind.BrambleArch or Kind.BrambleEdge)), Is.Zero);
        var ferns = kept.Where(Reported).ToList();
        Assert.That(ferns, Is.Not.Empty);
        foreach (var fern in ferns) Assert.That(s.report.At(fern.position.x, fern.position.z).Bracken, Is.Null);
        // Ground the engine did not report keeps the look it had.
        Assert.That(kept.Where(p => p.position.x > 21), Is.EquivalentTo(decoration.Where(p => p.position.x > 21)));
    }

    [Test]
    public void UndergrowthLeavesSeedlingsAndSheltersInView()
    {
        var s = Grow(Floor());
        foreach (var clump in s.undergrowth)
        {
            foreach (var plant in s.seedlings)
                Assert.That(Flat(clump.position, plant.position), Is.GreaterThan(plant.height > .9f ? .14f : .14f + .6f * clump.Reach));
            foreach (var (position, _) in s.relief.SaplingBases)
                Assert.That(Flat(position, new Vector2(clump.position.x, clump.position.z)), Is.GreaterThan(.3f + .74f * clump.Reach));
        }
    }

    [Test]
    public void AFullFloorStaysWithinItsLimits()
    {
        var data = Floor();
        var cells = (JArray)data["regeneration"]["cells"];
        var full = CellOf(data, 3, 3);
        cells.Clear();
        for (int row = 0; row < 16; row++)
        for (int column = 0; column < 16; column++)
        {
            var cell = (JObject)full.DeepClone();
            cell.Merge(JObject.FromObject(new { column, row, centreXM = 2.5 * column + 1.25, centreZM = 2.5 * row + 1.25, bramble = 1, bracken = 1 }));
            var bands = (JArray)cell["bands"];
            bands.Clear();
            foreach (string species in new[] { "sitka-spruce", "sessile-oak", "beech" })
                for (int year = 1; year <= 4; year++)
                    bands.Add(JObject.FromObject(new { speciesId = species, heightM = .3 * year, establishYear = year, originYear = year, abundance = .37, represented = true }));
            cells.Add(JToken.Parse(cell.ToString()));  // Numbers as they come off the wire.
        }
        var s = Grow(data);
        Assert.That(s.Bands.Count(), Is.EqualTo(RackFloorCues.MostSeedlings));
        Assert.That(s.seedlings.Count(p => p.own), Is.EqualTo(s.report.Plants.Count), "the engine's own places are never cut");
        Assert.That(s.undergrowth.Count, Is.LessThanOrEqualTo(RackUndergrowthSites.MostPlants));
    }

    [Test]
    public void AcrossRacksTheWalkCapCannotStarveOneSide()
    {
        var ranks = new List<(int rack, int member, float claim)>();
        for (int i = 0; i < 1400; i++) ranks.Add((1, 0, .9f));
        for (int i = 0; i < 30; i++) ranks.Add((0, 0, .01f));
        var kept = RackFloorCues.WithinLimit(ranks);
        Assert.That(kept.Count, Is.EqualTo(1000));
        Assert.That(kept.Count(i => ranks[i].rack == 0), Is.EqualTo(30));
        for (int i = 0; i < 800; i++) ranks.Add((0, 1, .95f));
        kept = RackFloorCues.WithinLimit(ranks);
        Assert.That(kept.Count(i => ranks[i].rack == 0), Is.EqualTo(500));
        Assert.That(kept.Count(i => ranks[i].rack == 0 && ranks[i].member == 0), Is.EqualTo(30));
    }

    [Test]
    public void NeighbouringCellsLightTheirOwnGroundWithoutMovingTheLessonOrDuplicatingTheBuffer()
    {
        var floor = Read(Floor());
        var home = new RackMapSummary(0, new Rect(0, 0, 20, 40), Array.Empty<RackCrown>());
        var other = new RackMapSummary(1, new Rect(20, 0, 20, 40), Array.Empty<RackCrown>());
        var before = new RackFieldVisit(RackVisit.Gap, 8, home, new JObject(), floor);
        var extra = RackRegeneration.Read(JObject.Parse("{gridCellM:2.5,cells:[{column:8,row:0,centreXM:21.25,centreZM:1.25,light:1}]," +
            "naturalPlants:[{id:'P',speciesId:'scots-pine',xM:22,zM:12,heightM:1}]}"));
        int plants = floor.Plants.Count;
        Assert.That(floor.Include(extra, other, "MA-B"), Is.True);
        Assert.That(floor.Include(extra, other, "MA-B"), Is.False);
        Assert.That(floor.Cells.Count, Is.EqualTo(129));
        Assert.That(floor.Plants.Count, Is.EqualTo(plants));
        Assert.That(floor.Brightness(21.25f, 1.25f).known, Is.EqualTo(1));
        Assert.That(floor.At(21.25f, 1.25f).Light, Is.EqualTo(1));
        Assert.That(new RackFieldVisit(RackVisit.Gap, 8, home, new JObject(), floor).Destination, Is.EqualTo(before.Destination));
    }

    [Test]
    public void ClosedCanopyIsDarkerThanTheGap()
    {
        var report = Read(Floor());
        var gap = report.Brightness(10, 8.75f);
        var closed = report.Brightness(10, 30);
        Assert.That((gap.known, closed.known), Is.EqualTo((1f, 1f)));
        Assert.That(gap.tone, Is.GreaterThan(.9f));
        Assert.That(closed.tone, Is.LessThan(.2f));
        float last = 0;
        for (float light = 0; light <= 1; light += .05f)
        {
            Assert.That(RackRegeneration.Tone(light), Is.GreaterThanOrEqualTo(last).And.InRange(0, 1));
            last = RackRegeneration.Tone(light);
        }
    }

    // Match the exact colour packing used by WoodlandFloor and the mound grid.
    static float Gain(RackRegeneration report, float x, float z)
    {
        var (tone, known) = report.Brightness(x, z);
        Color32 packed = new Color(0, 0, tone * known, known);
        return RackRegeneration.FloorGain(packed);
    }

    [TestCase(0, .1f)]
    [TestCase(.01, .32f)]
    [TestCase(.25, 1.2f)]
    [TestCase(1, 2.3f)]
    public void SameScaleInUniformAndMixedStands(double light, float gain)
    {
        var data = Floor();
        foreach (var cell in data["regeneration"]["cells"]) cell["light"] = light;
        var uniform = Read(data);
        Assert.That(Gain(uniform, 8.75f, 8.75f), Is.EqualTo(gain).Within(.005f));
        CellOf(data, 4, 3)["light"] = 1;
        CellOf(data, 1, 3)["light"] = 0;
        var mixed = Read(data);
        Assert.That(Gain(mixed, 8.75f, 8.75f), Is.EqualTo(gain).Within(.005f));
        Assert.That(Gain(mixed, 10, 8.75f), Is.EqualTo((gain + 2.3f) / 2).Within(.005f));
    }

    [TestCase(.01, .32f)]
    [TestCase(1, 2.3f)]
    public void EdgeCellsKeepTheirLightOnAllFourSidesAndAtCorners(double light, float gain)
    {
        var data = Floor();
        foreach (var cell in data["regeneration"]["cells"]) cell["light"] = light;
        var report = Read(data);
        report.SetFloorBounds(new Rect(0, 0, 20, 40), new Rect(-.94f, -.85f, 22, 42));
        foreach (float x in new[] { .001f, 19.999f, 8.75f, 0, 20, -.94f, 21.06f })
        foreach (float z in new[] { .001f, 39.999f, 6.25f, 0, 40, -.85f, 41.15f })
            Assert.That(Gain(report, x, z), Is.EqualTo(gain).Within(.005f), $"at {x}, {z}");
    }

    [Test]
    public void TheBankFollowsItsOwnEdgeCellsAndNeverFillsAnUnavailableRack()
    {
        var data = Floor();
        CellOf(data, 0, 2)["light"] = 0;
        CellOf(data, 0, 3)["light"] = 1;
        var report = Read(data);
        report.SetFloorBounds(new Rect(0, 0, 40, 40), new Rect(-1, -1, 42, 42));
        Assert.That(Gain(report, -1.5f, 6.25f), Is.EqualTo(1f));
        Assert.That(Gain(report, -.9f, 6.25f), Is.EqualTo(.1f).Within(.005f));
        Assert.That(Gain(report, -.9f, 7.5f), Is.EqualTo(1.2f).Within(.005f));
        Assert.That(Gain(report, -.9f, 8.75f), Is.EqualTo(2.3f).Within(.005f));
        Assert.That(Gain(report, 19.999f, 6.25f), Is.EqualTo(Gain(report, 18.75f, 6.25f)));
        Assert.That(Gain(report, 20, 6.25f), Is.EqualTo(1f));
        Assert.That(Gain(report, 40, 6.25f), Is.EqualTo(1f));
    }

    [TestCase(false)]
    [TestCase(true)]
    public void MissingLightIsNeutralWithoutBrighteningItsDarkNeighbour(bool removeCell)
    {
        var data = Floor();
        foreach (var cell in data["regeneration"]["cells"]) cell["light"] = .01;
        if (removeCell) CellOf(data, 3, 3).Remove();
        else CellOf(data, 3, 3)["light"] = null;
        var report = Read(data);
        Assert.That(Gain(report, 8.75f, 8.75f), Is.EqualTo(1f));
        Assert.That(Gain(report, 9.95f, 8.75f), Is.EqualTo(1f));
        Assert.That(Gain(report, 10.01f, 8.75f), Is.EqualTo(.32f).Within(.005f));
        Assert.That(Gain(report, 7.49f, 8.75f), Is.EqualTo(.32f).Within(.005f));
        Assert.That(RackRegeneration.Read(null), Is.Null);
        Assert.That(RackRegeneration.FloorGain(default), Is.EqualTo(1f));
    }

    [Test]
    public void LightBlendsContinuouslyAcrossTheRackSeam()
    {
        var data = Floor();
        CellOf(data, 7, 0)["light"] = 0;
        var report = Read(data);
        var other = new RackMapSummary(1, new Rect(20, 0, 20, 40), Array.Empty<RackCrown>());
        var extra = RackRegeneration.Read(JObject.Parse("{gridCellM:2.5,cells:[{column:8,row:0,centreXM:21.25,centreZM:1.25,light:1}]}"));
        Assert.That(report.Include(extra, other, "MA-B"), Is.True);
        report.SetFloorBounds(new Rect(0, 0, 40, 40), new Rect(-1, -1, 42, 42));
        foreach (float x in new[] { 19.999f, 20, 20.001f })
            Assert.That(Gain(report, x, 1.25f), Is.EqualTo(1.2f).Within(.005f));
    }

    [Test]
    public void ACellWithoutALightValueIsNotDark()
    {
        var data = Floor();
        foreach (var cell in data["regeneration"]["cells"]) cell["light"] = null;
        Assert.That(Read(data).Brightness(10, 30).known, Is.Zero);
    }

    // ---- Planted saplings ----

    [Test]
    public void AllSixPlantedSpeciesStandWithTheirOwnShelters()
    {
        var data = Floor();
        ((JArray)data["plantedSaplings"]).Add(JObject.Parse("{id:'PJ9',species:'rowan',xM:8,zM:8,heightM:1,hasShelter:false,shelterActive:false}"));
        var s = Grow(data);
        s.relief.SaplingBases.Clear();
        LogAssert.Expect(LogType.Log, new Regex("CCF_BRIDGE_SAPLINGS oak=1 beech=1 active=4 expired=1 skipped=1 sitka=1 pine=1 birch=1 alder=1"));
        RackSaplings.Plant(data["plantedSaplings"], s.relief);
        var parent = GameObject.Find("Planted saplings").transform;
        Assert.That(s.relief.SaplingBases.Count, Is.EqualTo(6));
        foreach (var item in data["plantedSaplings"].Take(6))
        {
            var plant = parent.Find("Planted sapling " + item["id"]);
            Assert.That(plant, Is.Not.Null, (string)item["species"]);
            var bounds = plant.GetComponentsInChildren<Renderer>().Select(r => r.bounds).Aggregate((a, b) => { a.Encapsulate(b); return a; });
            Assert.That(bounds.size.y, Is.EqualTo((float)item["heightM"]).Within(.01f));
            Assert.That(parent.Find("Tree shelter " + item["id"]) != null, Is.EqualTo((bool)item["hasShelter"]));
        }
        Assert.That(parent.GetComponentsInChildren<Collider>().Where(c => c.enabled), Is.Empty);
    }

    [Test]
    public void PlantedNamesAndEngineIdsMeetInOneTable()
    {
        Assert.That(Planted.Select(RackSaplings.EngineId), Is.EqualTo(new[] { "sessile-oak", "beech", "sitka-spruce", "scots-pine", "downy-birch", "common-alder" }));
        foreach (string id in Planted.Select(RackSaplings.EngineId))
        {
            var look = RackYoungForms.Sapling(id).Value;
            Assert.That(look.standIn, Is.False, "every species has its own sapling");
            Assert.That(look.model, Is.EqualTo(look.kind.ToString()));
        }
        // Each list has its own names. An engine ID is not a planted name.
        Assert.That(RackSaplings.EngineId("beech"), Is.Null);
        Assert.That(RackYoungForms.Sapling("EuropeanBeech"), Is.Null);
    }

    // ---- The whole layer ----

    // One planting makes one drawer without colliders, stems or child objects, and says so once.
    [Test]
    public void TheFloorIsOneDrawerWithNothingToAimAtOrWalkInto()
    {
        var data = Floor();
        var s = Grow(data);
        LogAssert.Expect(LogType.Log, new Regex(@"^CCF_RACK_REGENERATION cells=128 cellM=2\.5 bands=\d+ remainders=2 seedlings=\d+ natural=7 bramble=\d+ bracken=\d+ unknown=0 odd=0"));
        RackUndergrowth.Plant(data, s.area, s.relief, s.trunks, false, s.report);
        var view = Object.FindObjectsByType<RackUndergrowth>().Single();
        Assert.That(view.transform.childCount, Is.Zero);
        Assert.That(view.GetComponentsInChildren<Collider>(true), Is.Empty);
    }

    // Plants and saplings are batched by patches of ground, so those behind the player are not drawn. However often
    // the player's place is taken again, each one nearby is in exactly one batch.
    [Test]
    public void EveryPlantNearbyIsDrawnOnceAndItsBatchCoversOnePatch()
    {
        var data = Floor();
        var s = Grow(data);
        RackUndergrowth.Plant(data, s.area, s.relief, s.trunks, false, s.report);
        var view = Object.FindObjectsByType<RackUndergrowth>().Single();
        const BindingFlags hidden = BindingFlags.Instance | BindingFlags.NonPublic;
        object Of(object owner, string field) => owner.GetType().GetField(field, hidden | BindingFlags.Public).GetValue(owner);
        var planted = ((System.Collections.IDictionary)Of(view, "rooted")).Values.Cast<List<Site>>().SelectMany(patch => patch).ToList();
        var centre = new Vector3(10, 1.6f, 9);
        for (int visit = 0; visit < 2; visit++)
        {
            typeof(RackUndergrowth).GetMethod("Refresh", hidden).Invoke(view, new object[] { centre });
            var drawn = new List<Vector2>();
            foreach (object batch in ((System.Collections.IList)Of(view, "batches")).Cast<object>().Take((int)Of(view, "used")))
            {
                if ((int)Of(batch, "kind") is >= RackUndergrowthSites.Plants and < RackUndergrowthSites.Kinds) continue;
                var places = ((Matrix4x4[])Of(batch, "matrices")).Take((int)Of(batch, "count")).Select(m => new Vector2(m.m03, m.m23)).ToList();
                Assert.That(places.Select(p => (Mathf.FloorToInt(p.x / 10), Mathf.FloorToInt(p.y / 10))).Distinct().Count(), Is.EqualTo(1));
                drawn.AddRange(places);
            }
            Assert.That(drawn, Is.Unique);
            var near = planted.Where(site => (site.position - centre).magnitude < 14).ToList();
            Assert.That(near, Is.Not.Empty);
            foreach (var site in near) Assert.That(drawn.Count(p => (p - new Vector2(site.position.x, site.position.z)).magnitude < .001f), Is.EqualTo(1));
        }
    }

    // Turning on the spot only changes which nearby plants are sent to be drawn: each one in view exactly once,
    // unchanged, and every shadow that can reach the picture. A full turn shows them all.
    [Test]
    public void ATurningPlayerIsShownEveryNearbyPlantInView()
    {
        var data = Floor();
        var s = Grow(data);
        RackUndergrowth.Plant(data, s.area, s.relief, s.trunks, false, s.report);
        var view = Object.FindObjectsByType<RackUndergrowth>().Single();
        const BindingFlags hidden = BindingFlags.Instance | BindingFlags.NonPublic;
        object Of(object owner, string field) => owner.GetType().GetField(field, hidden | BindingFlags.Public).GetValue(owner);
        List<(int kind, Matrix4x4 place, Vector4 style, bool shadow)> Read(object owner) =>
            ((System.Collections.IList)Of(owner, "batches")).Cast<object>().Take((int)Of(owner, "used")).SelectMany(batch =>
                Enumerable.Range(0, (int)Of(batch, "count")).Select(k => ((int)Of(batch, "kind"),
                    ((Matrix4x4[])Of(batch, "matrices"))[k], ((Vector4[])Of(batch, "styles"))[k], (bool)Of(batch, "shadow")))).ToList();

        var holder = new GameObject("Turning eye", typeof(Camera), typeof(Light));
        var sunBefore = RenderSettings.sun;
        try
        {
            var eye = holder.GetComponent<Camera>();
            (eye.fieldOfView, eye.aspect, eye.nearClipPlane, eye.farClipPlane) = (75, 16 / 9f, .05f, 120);
            var sun = new GameObject("Sun", typeof(Light)).GetComponent<Light>();
            sun.transform.SetParent(holder.transform, false);
            sun.type = LightType.Directional;
            RenderSettings.sun = sun;
            holder.transform.position = new Vector3(10, 1.6f, 9);
            typeof(RackUndergrowth).GetMethod("Refresh", hidden).Invoke(view, new object[] { holder.transform.position });
            var near = Read(view);
            var ever = new HashSet<(int, Matrix4x4)>();
            for (int yaw = 0; yaw < 360; yaw += 20)
            {
                holder.transform.rotation = Quaternion.Euler(20, yaw, 0);
                sun.transform.rotation = Quaternion.Euler(50, -30, 0);
                typeof(RackUndergrowth).GetMethod("Choose", hidden).Invoke(view, new object[] { eye });
                var seen = Read(Of(view, "seen"));
                var shading = Read(Of(view, "shading"));
                foreach (var (sent, from) in new[] { (seen, near), (shading, near.Where(p => p.shadow).ToList()) })
                {
                    Assert.That(sent.Select(p => (p.kind, p.place)), Is.Unique);
                    Assert.That(sent.Select(p => (p.kind, p.place, p.style)), Is.SubsetOf(from.Select(p => (p.kind, p.place, p.style))));
                    Assert.That(sent.Count, Is.LessThan(from.Count));
                }
                var sentPlaces = seen.Select(p => (p.kind, p.place)).ToHashSet();
                var shadePlaces = shading.Select(p => (p.kind, p.place)).ToHashSet();
                foreach (var plant in near)
                {
                    var p = eye.WorldToViewportPoint(plant.place.GetPosition());
                    if (p.z < .05f || p.x is < 0 or > 1 || p.y is < 0 or > 1) continue;
                    Assert.That(sentPlaces, Does.Contain((plant.kind, plant.place)));
                    if (plant.shadow) Assert.That(shadePlaces, Does.Contain((plant.kind, plant.place)));
                }
                ever.UnionWith(sentPlaces);
            }
            Assert.That(ever.Count, Is.EqualTo(near.Count));
        }
        finally
        {
            RenderSettings.sun = sunBefore;
            Object.DestroyImmediate(holder);
        }
    }

    [Test]
    public void SaplingModelsMatchTheirMeasuredShapeAndCanBeInstanced()
    {
        foreach (var kind in new[] { Kind.SitkaSapling, Kind.OakSapling, Kind.BeechSapling })
        {
            var tree = RackYoungForms.Prefab(kind.ToString());
            Assert.That(tree.parts, Has.Length.EqualTo(2));
            var site = new Site(kind, Vector3.zero, Quaternion.identity, 1, Vector4.one);
            Assert.That(tree.parts.Max(p => Mathf.Max(p.bounds.extents.x, p.bounds.extents.z)), Is.EqualTo(site.Reach).Within(.25f * site.Reach), kind + " reach");
            Assert.That(-tree.parts.Min(p => p.bounds.min.y), Is.EqualTo(site.Skirt).Within(.004f), kind + " skirt");
            Assert.That(tree.parts.Max(p => p.bounds.max.y), Is.EqualTo(tree.sourceHeight).Within(.02f * tree.sourceHeight), kind + " height");
            foreach (var part in tree.parts)
            {
                Assert.That(part.sharedMaterial.enableInstancing, Is.True);
                Assert.That(part.transform.localToWorldMatrix, Is.EqualTo(Matrix4x4.identity), "drawn without its own transform");
            }
        }
    }
}
