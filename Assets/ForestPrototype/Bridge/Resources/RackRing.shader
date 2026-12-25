// The thin ground rings of the rack walk (RackRings.cs builds their mesh).
//
// A painted line a few centimetres wide is thinner than one pixel from about ten metres away. Drawn as
// plain triangles it then appears and vanishes as the view moves, because a pixel is either hit or missed.
// So the line is never drawn thinner than _LeastPixels, and both its edges and its gaps are blended by how
// much of each pixel they cover. That keeps a far ring as calm as a near one.
Shader "CCF/Rack Ring"
{
    Properties
    {
        _LeastPixels ("Thinnest line, in pixels of a 720-line picture", Float) = 1.5
        _Rise ("Extra height for each metre away, against bumps in the floor", Float) = .003
        _Nearer ("Depth moved towards the eye for each metre away", Float) = .01
    }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "Queue"="Transparent" "RenderType"="Transparent" }
        Pass
        {
            // Lies on the floor behind trunks, plants and stumps: tested against depth, never written to it.
            ZWrite Off ZTest LEqual Cull Off
            Blend SrcAlpha OneMinusSrcAlpha
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            float _LeastPixels, _Rise, _Nearer;

            struct Attributes
            {
                float3 position : POSITION;     // On the middle of the line, in world metres.
                float4 edge : TEXCOORD0;        // xy: the way outwards (x, z). z: which side, -1 or 1. w: floor height there.
                float3 pattern : TEXCOORD1;     // x: place in the dash pattern. y: drawn share of each dash. z: half the line's width.
                half4 colour : COLOR;
            };

            struct Varyings
            {
                float4 position : SV_POSITION;
                float across : TEXCOORD0;       // Metres from the middle of the line.
                float3 pattern : TEXCOORD1;
                half4 colour : COLOR;
            };

            float LeastPixels() { return _LeastPixels * _ScreenParams.y / 720; }

            Varyings Vert(Attributes input)
            {
                float3 outward = float3(input.edge.x, 0, input.edge.y);
                float3 view = input.position - _WorldSpaceCameraPos;
                float away = max(length(view), .01);
                // How many metres across the line one pixel covers here. A line seen end on covers many.
                float pixelsPerMetre = UNITY_MATRIX_P._m11 * .5 * _ScreenParams.y * length(cross(outward, view / away)) / away;
                float metresPerPixel = 1 / max(abs(pixelsPerMetre), .001);
                // Room for the line and for a blended pixel on either side of it.
                float reach = max(input.pattern.z, .5 * LeastPixels() * metresPerPixel) + .75 * metresPerPixel;
                reach = min(reach, 2.5);

                float3 position = input.position + outward * (input.edge.z * reach);
                // Follow the slope to that side. Far away one pixel spans half a metre of floor, and any bump in it
                // would cut the line for a frame or two, so the line also rises a little with distance.
                position.y += input.edge.w * min(1, reach / .3) + _Rise * away;

                Varyings o;
                o.position = TransformWorldToHClip(position);
                // Judge its depth a little nearer the eye as well. Not much, or it would show through trunks.
                float4 nearer = TransformWorldToHClip(position - view / away * (.02 + _Nearer * away));
                if (o.position.w > 0 && nearer.w > 0) o.position.z = nearer.z / nearer.w * o.position.w;
                o.across = input.edge.z * reach;
                o.pattern = input.pattern;
                o.colour = input.colour;
                return o;
            }

            // The drawn length of a dash pattern from 0 to x, where every whole step holds one dash of length fill.
            float Drawn(float x, float fill) { return floor(x) * fill + min(frac(x), fill); }

            half4 Frag(Varyings i) : SV_Target
            {
                float pixel = max(length(float2(ddx(i.across), ddy(i.across))), 1e-5);
                float halfLine = max(i.pattern.z, .5 * LeastPixels() * pixel);
                float line_ = saturate((halfLine - abs(i.across)) / pixel + .5);

                float step_ = max(length(float2(ddx(i.pattern.x), ddy(i.pattern.x))), 1e-5);
                float dash = i.pattern.y >= 1 ? 1 : saturate((Drawn(i.pattern.x + .5 * step_, i.pattern.y) - Drawn(i.pattern.x - .5 * step_, i.pattern.y)) / step_);

                return half4(i.colour.rgb, i.colour.a * line_ * dash);
            }
            ENDHLSL
        }
    }
}
