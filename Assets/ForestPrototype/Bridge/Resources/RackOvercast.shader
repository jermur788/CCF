Shader "CCF/Rack/Overcast"
{
    Properties
    {
        _MainTex("Scene panorama", 2D) = "white" {}
        // A 42% linear blend gives a halfway lift after the walk colour pass.
        _CloudRange("Cloud luminance range", Vector) = (.3127,.7977,0,0)
    }
    SubShader
    {
        Tags { "Queue"="Background" "RenderType"="Background" "PreviewType"="Skybox" "RenderPipeline"="UniversalPipeline" }
        Cull Off
        ZWrite Off
        Pass
        {
            HLSLPROGRAM
            #pragma vertex SkyVertex
            #pragma fragment SkyFragment
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.core/ShaderLibrary/Color.hlsl"

            TEXTURE2D(_MainTex);
            SAMPLER(sampler_MainTex);
            CBUFFER_START(UnityPerMaterial)
                float4 _CloudRange;
            CBUFFER_END

            float4 SkyVertex(float3 position : POSITION, out float3 direction : TEXCOORD0) : SV_POSITION
            {
                direction = position;
                return TransformObjectToHClip(position);
            }

            half4 SkyFragment(float3 direction : TEXCOORD0) : SV_Target
            {
                float3 d = normalize(direction);
                float2 uv = float2(.5 - atan2(d.z, d.x) / TWO_PI, 1 - acos(clamp(d.y, -1, 1)) / PI);
                // Keep the existing cloud shapes, soften fine edges and compress
                // the HDR sun into a bright patch in the cloud deck.
                half3 sky = SAMPLE_TEXTURE2D_LOD(_MainTex, sampler_MainTex, uv, 2).rgb;
                half value = Luminance(sky);
                half cloud = lerp(_CloudRange.x, _CloudRange.y, value / (.8h + value));
                half3 tint = lerp(half3(.9652,.9842,.9832), half3(.8358,.9158,1), saturate(d.y));
                return half4(cloud * tint, 1);
            }
            ENDHLSL
        }
    }
}
