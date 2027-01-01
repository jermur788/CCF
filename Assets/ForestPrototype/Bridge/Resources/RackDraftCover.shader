// Continue the textured draft through bracken tagged by RackRingCover.
// Untagged pixels (including visible trunks) keep ordinary depth testing.
Shader "CCF/Rack Draft Cover"
{
    Properties
    {
        _BaseMap("Colour and coverage", 2D) = "white" {}
        _Cutoff("Leaf cutout", Float) = 0
    }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "Queue"="Transparent-5" }
        Pass
        {
            Cull Off ZWrite Off ZTest Greater
            Stencil { Ref 1 ReadMask 1 Comp Equal }
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            TEXTURE2D(_BaseMap);
            SAMPLER(sampler_BaseMap);
            float _Cutoff;

            struct Varyings
            {
                float4 position : SV_POSITION;
                float2 uv : TEXCOORD0;
                half shade : TEXCOORD1;
            };

            Varyings Vert(float3 position : POSITION, float3 normal : NORMAL, float2 uv : TEXCOORD0)
            {
                Varyings o;
                o.position = TransformObjectToHClip(position);
                o.uv = uv;
                o.shade = .68h + .65h * abs(TransformObjectToWorldNormal(normal).y);
                return o;
            }

            half4 Frag(Varyings i) : SV_Target
            {
                half4 texel = SAMPLE_TEXTURE2D(_BaseMap, sampler_BaseMap, i.uv);
                clip(texel.a - _Cutoff);
                half3 tint = _Cutoff > 0 ? half3(4.2, .94, .65) : half3(1.1, .85, .68);
                return half4(texel.rgb * tint * i.shade, 1);
            }
            ENDHLSL
        }
    }
}
