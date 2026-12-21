Shader "CCF/Rack Tablet"
{
    Properties { _MainTex ("Display", 2D) = "white" {} }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "Queue"="Overlay" "RenderType"="Transparent" }
        Pass
        {
            // Held equipment must stay in front of branches and nearby bark.
            ZWrite Off ZTest Always Cull Off
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            TEXTURE2D(_MainTex);
            SAMPLER(sampler_MainTex);
            struct Varyings
            {
                float4 position : SV_POSITION;
                float2 uv : TEXCOORD0;
                half4 colour : COLOR;
            };
            Varyings Vert(float3 position : POSITION, float2 uv : TEXCOORD0, half4 colour : COLOR)
            {
                Varyings o;
                o.position = TransformObjectToHClip(position);
                o.uv = uv;
                o.colour = colour;
                return o;
            }
            half4 Frag(Varyings i) : SV_Target
            {
                if (i.colour.a > 0.5) return half4(i.colour.rgb, 1);
                return half4(SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, i.uv).rgb, 1);
            }
            ENDHLSL
        }
    }
}
