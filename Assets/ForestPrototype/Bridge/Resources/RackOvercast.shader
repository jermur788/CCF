Shader "CCF/Rack/Overcast"
{
    Properties
    {
        _MainTex("Scene panorama", 2D) = "white" {}
        // Linear limits before the walk exposure and tone curve.
        _CloudRange("Cloud luminance range", Vector) = (.76,1.42,0,0)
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
                // The panorama already contains openings. Its blue fraction separates
                // clear sky from shaded cloud without turning the HDR sun into glare.
                half3 sky = SAMPLE_TEXTURE2D_LOD(_MainTex, sampler_MainTex, uv, 2).rgb;
                half blue = (sky.b - sky.r) / max(sky.b, .001h);
                half opening = smoothstep(.34h, .65h, blue);
                half light = Luminance(sky);
                half cloud = lerp(_CloudRange.x, _CloudRange.y, light / (.48h + light));
                half3 silver = half3(.99h, 1, 1.02h) * cloud;
                half3 clearSky = lerp(half3(.69h, .87h, 1.05h), half3(.37h, .68h, 1.14h), saturate(d.y));
                // Meet the same haze as the distant trees at the horizon.
                half3 daylight = lerp(silver, clearSky, opening);
                return half4(lerp(unity_FogColor.rgb, daylight, smoothstep(0, .18h, d.y)), 1);
            }
            ENDHLSL
        }
    }
}
