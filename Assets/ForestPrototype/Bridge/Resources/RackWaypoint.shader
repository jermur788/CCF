// The open sleeve marks a destination even through intervening bark.
// Thin vertical strips leave the paint readable from inside the barrel.
Shader "CCF/Rack Waypoint"
{
    Properties
    {
        [Enum(UnityEngine.Rendering.CompareFunction)] _ZTest ("Depth test", Float) = 8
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

            struct Varyings
            {
                float4 position : SV_POSITION;
                float2 uv : TEXCOORD0;
            };

            Varyings Vert(float3 position : POSITION, float2 uv : TEXCOORD0)
            {
                Varyings o;
                o.position = TransformObjectToHClip(position);
                o.uv = uv;
                return o;
            }

            half4 Frag(Varyings i) : SV_Target
            {
                float rim = min(i.uv.y, 1 - i.uv.y);
                float band = max(.022, fwidth(i.uv.y) * 1.6);
                float stave = abs(frac(i.uv.x * 12 + .5) - .5);
                float alpha = rim < band ? .94 : stave < .025 ? .48 : .055;
                return half4(1, .63, .065, alpha);
            }
            ENDHLSL
        }
    }
}
