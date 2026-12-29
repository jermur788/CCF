// The same depth test as the lens. Opaque bark and terrain hide this marker,
// and the tablet draws later in the Overlay queue.
Shader "CCF/Rack Waypoint"
{
    Properties
    {
        [Enum(UnityEngine.Rendering.CompareFunction)] _ZTest ("Depth test", Float) = 4
        _Opacity ("Visibility", Range(0,1)) = 1
        _Width ("Width at 720p", Float) = 2
    }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "Queue"="Transparent+10" "RenderType"="Transparent" }
        Pass
        {
            ZWrite Off ZTest [_ZTest] Cull Off
            Blend SrcAlpha OneMinusSrcAlpha
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            float _Opacity, _Width;

            struct Varyings
            {
                float4 position : SV_POSITION;
                float2 pixel : TEXCOORD0;
                float collar : TEXCOORD1;
            };

            Varyings Vert(float3 centre : POSITION, float4 along : TEXCOORD0, float4 pattern : TEXCOORD1)
            {
                Varyings o;
                float scale = _ScreenParams.y / 720;
                float width = (_Width * .5 + 1.8) * scale;
                o.collar = pattern.w;
                if (o.collar > 0)
                {
                    // Anchor the front face just clear of the bark. Its width
                    // follows the trunk, with a minimum for the diamond.
                    float2 front = normalize(_WorldSpaceCameraPos.xz - centre.xz);
                    centre.xz += front * o.collar;
                    o.position = TransformWorldToHClip(centre);
                    float radius = o.collar * abs(UNITY_MATRIX_P._m11) * .5 * _ScreenParams.y / max(o.position.w, .01);
                    float extent = max(10 * scale, radius);
                    o.pixel = along.xy * float2(extent, 10 * scale);
                    o.position.xy += o.pixel * 2 / _ScreenParams.xy * o.position.w;
                    o.collar = extent;
                }
                else
                {
                    // Project the terrain tangent as Rack Ring does. Widen
                    // above the ground so the lower edge doesn't sink into it.
                    float4 clip = TransformWorldToHClip(centre);
                    float4 tangent = mul(UNITY_MATRIX_VP, float4(along.xyz, 0));
                    float2 run = (tangent.xy * clip.w - clip.xy * tangent.w) * _ScreenParams.xy;
                    float2 side = normalize(float2(-run.y, run.x) + float2(0, 1e-6));
                    float2 offset = side * along.w * width;
                    offset.y += abs(side.y) * width * sign(UNITY_MATRIX_P._m11);
                    o.position = clip;
                    o.position.xy += offset * 2 / _ScreenParams.xy * clip.w;
                    o.pixel = float2(0, along.w * width);
                }
                return o;
            }

            half4 Frag(Varyings i) : SV_Target
            {
                float scale = _ScreenParams.y / 720;
                float distance = abs(i.pixel.y) - _Width * .5 * scale;
                float softness = 1;
                if (i.collar > 0)
                {
                    float diamond = (abs(i.pixel.x) + abs(i.pixel.y) - (4 + _Width) * scale) * .707;
                    distance = min(distance + .25 * scale, diamond);
                    softness = 1 - .5 * smoothstep(.5, 1, abs(i.pixel.x) / i.collar);
                }
                float cover = saturate(.5 + scale - distance);
                half3 gold = half3(1, .71, .24) + half3(0, .07, .08) * (_Width - 2);
                return half4(lerp(half3(.055,.032,.009), gold, saturate(.5 - distance)), cover * _Opacity * softness);
            }
            ENDHLSL
        }
    }
}
