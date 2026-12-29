// The thin ground rings of the rack walk (RackRings.cs builds their mesh).
//
// The floor is seen very flat: from about ten metres away a line a few centimetres wide is thinner than
// one pixel. Drawn as plain triangles it then appears and vanishes as the view moves, because each pixel is
// either hit or missed. So a line is never drawn thinner than _LeastPixels, and its edges and gaps are
// blended by how much of each pixel they cover. That keeps a far ring as calm as a near one.
Shader "CCF/Rack Ring"
{
    Properties
    {
        _Visibility ("Visibility", Range(0, 1)) = 1
        _LeastPixels ("Thinnest line, in pixels of a 720-line picture", Float) = 2
    }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "Queue"="Transparent" "RenderType"="Transparent" }
        ZWrite Off Cull Off
        Blend SrcAlpha OneMinusSrcAlpha

        HLSLINCLUDE
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            float _LeastPixels, _Visibility;

            struct Attributes
            {
                float3 position : POSITION;     // On the middle of the line, in world metres.
                float3 up : NORMAL;             // Straight out of the hill the line lies on. Up on flat ground.
                float4 along : TEXCOORD0;       // xyz: the way the line runs. w: which side of it this point is for, -1 or 1.
                float4 pattern : TEXCOORD1;     // Dash position, fill, half-width and partner distance (-1 for independent cues).
                float3 edge : TEXCOORD2;        // Sampled on this side of the line.
                half4 colour : COLOR;
            };

            struct Varyings
            {
                float4 position : SV_POSITION;
                float2 across : TEXCOORD0;      // Pixels from the middle of the line, and half the line's drawn width.
                float2 pattern : TEXCOORD1;
                half4 colour : COLOR;
            };

            float2 Pixels(float4 clip) { return clip.xy / max(clip.w, .01) * .5 * _ScreenParams.xy; }

            Varyings Vert(Attributes input)
            {
                float4 middle = TransformWorldToHClip(input.position);
                // Crown chevron. Offset in screen pixels while retaining the
                // actual crown depth for occlusion by nearer stems and foliage.
                if (input.pattern.w < -1.5)
                {
                    Varyings marker;
                    marker.position = middle;
                    marker.position.xy += input.along.xy * float2(_ScreenParams.y / _ScreenParams.x, UNITY_MATRIX_P._m11 < 0 ? -1 : 1)
                        * (middle.w / 360);
                    marker.across = float2(0, 1);
                    marker.pattern = float2(0, 1);
                    marker.colour = input.colour;
                    return marker;
                }
                float4 edge = TransformWorldToHClip(input.edge);
                // Project the tangent analytically. A finite probe can cross the eye plane
                // while walking through the ring and send its width across the screen.
                float4 tangent = mul(UNITY_MATRIX_VP, float4(input.along.xyz, 0));
                float2 run = (tangent.xy * middle.w - middle.xy * tangent.w) * _ScreenParams.xy;
                float2 side = normalize(float2(-run.y, run.x) + float2(0, 1e-6));
                float2 span = Pixels(edge) - Pixels(middle);
                float own = abs(dot(span, side));
                float perMetre = own / input.pattern.z;
                float drawn = max(own, .5 * _LeastPixels * _ScreenParams.y / 720);
                // Start at the edge's own position AND depth. Only extend for the
                // antialiased fringe and the distant minimum, away from the floor.
                float2 offset = side * sign(dot(span, side)) * (drawn - own + .5);
                offset.y += (drawn - own) * abs(side.y) * sign(UNITY_MATRIX_P._m11);
                Varyings o;
                o.position = edge;
                if (edge.w > .01)
                {
                    o.position.xy += offset / (.5 * _ScreenParams.xy) * edge.w;
                    // Keep the projected edge on the sampled floor. Test it a little
                    // nearer along the same sightline to clear moss, twigs and loose
                    // litter. Cap the allowance so nearer trunks still hide the line.
                    float allowance = min(.30, edge.w * .035);
                    float4 nearer = mul(UNITY_MATRIX_P, float4(0, 0, allowance - edge.w, 1));
                    o.position.z = nearer.z * (edge.w / nearer.w);
                }
                o.across = float2(input.along.w * (drawn + .5), drawn);
                o.pattern = input.pattern.xy;
                o.colour = input.colour;
                if (input.pattern.w >= 0) o.colour.a *= _Visibility;
                // A dotted ring beside a line fades where the two are too close on screen to tell apart.
                if (input.pattern.w > 0) o.colour.a *= saturate(input.pattern.w * perMetre / 2 - .5);
                return o;
            }

            // The drawn length of a dash pattern from 0 to x, where every whole step holds one dash of length fill.
            float Drawn(float x, float fill) { return floor(x) * fill + min(frac(x), fill); }

            half4 Frag(Varyings i) : SV_Target
            {
                float cover = saturate(i.across.y - abs(i.across.x) + .5);
                float pixel = max(length(float2(ddx(i.pattern.x), ddy(i.pattern.x))), 1e-5);
                float dash = i.pattern.y >= 1 ? 1 : saturate((Drawn(i.pattern.x + .5 * pixel, i.pattern.y) - Drawn(i.pattern.x - .5 * pixel, i.pattern.y)) / pixel);
                return half4(i.colour.rgb, i.colour.a * cover * dash);
            }
        ENDHLSL

        Pass
        {
            // Normal depth against the forest floor, trunks and foreground objects.
            ZTest LEqual
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            ENDHLSL
        }
        Pass
        {
            // Complete only the missing pixels where the visible surface was
            // low ground cover. RackRingCover writes this single stencil bit.
            Tags { "LightMode"="UniversalForward" }
            Stencil { Ref 1 ReadMask 1 Comp Equal }
            ZTest Greater
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            ENDHLSL
        }
    }
}
