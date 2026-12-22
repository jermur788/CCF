using UnityEngine;
using UnityEngine.UIElements;

// Camera foreground illustration. The cuff continues behind the controls.
// Draw only on a colour change, never add a scene object or an aim collider.
internal static class RackCanister
{
    static readonly Color Ink = new Color32(25, 30, 29, 255);
    static readonly Color Leather = new Color32(179, 123, 66, 255);
    static readonly Color Seam = new Color32(86, 54, 35, 255);
    static readonly Color Light = new Color32(228, 172, 99, 255);
    static readonly Color Steel = new Color32(174, 193, 193, 255);

    public static void Draw(Painter2D p, string spray)
    {
        if (spray == null) return;
        Color paint = spray switch {
            "CropTree" => new Color32(47, 134, 241, 255),
            "HabitatTree" => new Color32(245, 246, 239, 255),
            _ => new Color32(250, 116, 35, 255)
        };
        // A slight inward cant keeps the nozzle clear of the index finger.
        Vector2 At(float x, float y) => new(x + y * .14f, y);
        Vector2 start = default, last = default;
        void Begin(float x, float y)
        {
            p.BeginPath();
            start = last = At(x, y);
            p.MoveTo(start);
        }
        void Line(float x, float y)
        {
            last = At(x, y);
            p.LineTo(last);
        }
        void Bend(float x, float y, float endX, float endY)
        {
            // Keep the fill and outline on exactly the same vertices. Closing
            // a stroked quadratic can otherwise draw a spike to panel origin.
            Vector2 control = At(x, y), end = At(endX, endY);
            for (int i = 1; i <= 6; i++)
            {
                float t = i / 6f;
                p.LineTo((1 - t) * (1 - t) * last + 2 * t * (1 - t) * control + t * t * end);
            }
            last = end;
        }
        void Fill(Color colour, float edge = 0)
        {
            p.LineTo(start);
            p.ClosePath();
            p.fillColor = colour;
            p.Fill();
            if (edge <= 0) return;
            p.strokeColor = Ink;
            p.lineWidth = edge;
            p.Stroke();
        }

        // Palm and raised index behind the cylinder.
        Begin(60, 33); Bend(47, 12, 72, 10); Line(104, 13);
        Bend(120, 15, 137, 54); Line(163, 98); Bend(180, 122, 173, 165);
        Line(194, 205); Line(91, 249); Line(44, 197); Line(53, 105);
        Line(105, 78); Line(92, 40); Line(60, 33); Fill(Leather, 4);
        Begin(64, 16); Bend(82, 10, 106, 19); Line(123, 43);
        Line(100, 26); Line(63, 23); Fill(Light);
        Begin(115, 64); Bend(182, 134, 148, 183); Line(89, 217);
        Line(90, 101); Fill(Seam);

        // Press button, ferrule and domed shoulder.
        Begin(39, 49); Line(39, 25); Bend(40, 20, 67, 25);
        Line(68, 51); Fill(Steel, 3);
        RackInk.Disc(p, At(45, 33), 4, Ink);
        Begin(13, 69); Bend(18, 51, 34, 49); Line(34, 43);
        Bend(53, 39, 76, 43); Line(76, 49); Bend(95, 55, 97, 69); Fill(Steel, 3);
        RackInk.Stroke(p, Color.white, 3, At(26, 61), At(40, 51), At(68, 51));
        Begin(12, 65); Bend(55, 72, 98, 65); Line(98, 220);
        Bend(54, 231, 12, 220); Fill(paint, 4);
        Begin(73, 70); Line(96, 68); Line(96, 219); Line(73, 222);
        Fill(new Color(0, .05f, .12f, .26f));
        Begin(23, 69); Line(34, 70); Line(34, 221); Line(23, 220);
        Fill(new Color(1, 1, 1, .32f));
        RackInk.Stroke(p, Steel, 5, At(13, 219), At(54, 223), At(95, 219));
        RackInk.Disc(p, At(54, 101), 24, Ink);
        RackInk.Symbol(p, At(54, 101), spray, 14);

        // Three curled fingers and the thumb on the near side.
        for (int i = 2; i >= 0; i--)
        {
            int y = 124 + i * 27, tip = 54 - i * 5;
            Begin(12, y); Line(tip, y + 3); Bend(tip + 16, y + 17, tip, y + 27);
            Line(11, y + 26); Bend(-3, y + 21, 4, y + 6); Fill(Leather, 3);
            Begin(9, y + 5); Line(tip - 2, y + 8); Line(tip, y + 13);
            Line(7, y + 11); Fill(Light);
            RackInk.Stroke(p, Seam, 2, At(26, y + 13), At(24, y + 23));
        }
        Begin(99, 204); Bend(72, 178, 79, 143); Line(92, 91);
        Bend(101, 72, 118, 89); Bend(127, 97, 121, 124);
        Bend(155, 151, 152, 187); Line(137, 219); Fill(Leather, 3);
        Begin(84, 146); Line(96, 94); Bend(103, 81, 113, 93);
        Line(105, 122); Fill(Light);
        RackInk.Stroke(p, Seam, 2, At(91, 118), At(104, 122), At(116, 120));
        Begin(71, 233); Line(171, 177); Line(260, 321); Line(94, 321);
        Fill(new Color32(49, 77, 65, 255), 4);
        Begin(67, 225); Line(172, 168); Line(184, 197); Line(77, 253);
        Fill(Ink, 2);
        RackInk.Stroke(p, Steel, 3, At(76, 231), At(172, 180));
    }
}
