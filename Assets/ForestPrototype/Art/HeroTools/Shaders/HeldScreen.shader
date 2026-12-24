Shader "CCF/Held Tool Screen"
{
    // The tablet's live display. It glows by itself, so forest shade never dims it.
    // Drawn with the tablet round it: see HeldTool.shader for the queue.
    Properties
    {
        [MainTexture] _MainTex ("Display", 2D) = "black" {}
        [Toggle] _Turned ("Tablet held upright", Float) = 0
    }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry+501" }
        Pass
        {
            Tags { "LightMode"="UniversalForwardOnly" }
            Cull Back ZWrite On Offset -1, -1
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "HeldDepth.hlsl"
            TEXTURE2D(_MainTex);
            SAMPLER(sampler_MainTex);
            float _Turned;
            struct Varyings
            {
                float4 position : SV_POSITION;
                float2 uv : TEXCOORD0;
            };
            Varyings Vert(float3 position : POSITION, float2 uv : TEXCOORD0)
            {
                Varyings o;
                o.position = NearestDepth(TransformObjectToHClip(position));
                // A tablet turned a quarter anticlockwise shows its page the right way up.
                o.uv = _Turned > 0.5 ? float2(1 - uv.y, uv.x) : uv;
                return o;
            }
            half4 Frag(Varyings i) : SV_Target
            {
                return half4(SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, i.uv).rgb, 1);
            }
            ENDHLSL
        }
    }
}
