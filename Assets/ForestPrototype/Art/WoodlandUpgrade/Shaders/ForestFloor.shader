Shader "CCF/Woodland/Forest Floor"
{
    Properties
    {
        [MainTexture] _BaseMap("Litter or scatter atlas", 2D) = "white" {}
        [MainColor] _BaseColor("Tint", Color) = (1,1,1,1)
        [Normal] _BumpMap("Normal", 2D) = "bump" {}
        _BumpScale("Relief", Range(0,2)) = 1
        _Roughness("Roughness", 2D) = "white" {}
        _Smoothness("Smoothness multiplier", Range(0,1)) = 1
        _Soil("Exposed track soil", 2D) = "white" {}
        _Relief("Hummocks and hollows", 2D) = "gray" {}
        [Toggle(_ALPHATEST_ON)] _AlphaClip("Scatter atlas", Float) = 0
        _Cutoff("Alpha threshold", Range(0,1)) = 0.5
        [Enum(UnityEngine.Rendering.CullMode)] _Cull("Cull", Float) = 2
    }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "UniversalMaterialType"="Lit" }
        Cull [_Cull]
        ZWrite On
        Pass
        {
            Name "ForwardLit"
            Tags { "LightMode"="UniversalForwardOnly" }
            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex LitPassVertex
            #pragma fragment FloorFragment
            #pragma multi_compile_instancing
            #pragma shader_feature_local _ALPHATEST_ON
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE _MAIN_LIGHT_SHADOWS_SCREEN
            #pragma multi_compile_fragment _ _SHADOWS_SOFT _SHADOWS_SOFT_LOW _SHADOWS_SOFT_MEDIUM _SHADOWS_SOFT_HIGH
            #pragma multi_compile_fragment _ _SCREEN_SPACE_OCCLUSION
            #pragma multi_compile _ _CLUSTER_LIGHT_LOOP
            #include_with_pragmas "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Fog.hlsl"
            #define _NORMALMAP 1
            #include "Packages/com.unity.render-pipelines.universal/Shaders/LitForwardPass.hlsl"
            TEXTURE2D(_Soil);
            TEXTURE2D(_Relief);
            SAMPLER(sampler_Relief);
            TEXTURE2D(_Roughness);

            // The grid carries signed track distance in metres. Blend two
            // differently oriented samplings of the four-metre needle bake.
            void Litter(float2 p, float distanceToTrack, out SurfaceData surface)
            {
                half macro = SAMPLE_TEXTURE2D(_Relief, sampler_Relief, p / 20).r;
                half detail = SAMPLE_TEXTURE2D(_Relief, sampler_Relief, p / 7.7).r;
                float2 shift = (float2(macro, detail) - .46) * .10;
                float2 a = p * .25 + shift;
                float2 b = float2(-p.y, p.x) * .323 - shift;
                half blend = smoothstep(.29h, .65h, macro * .65h + detail * .35h);
                half3 first = SAMPLE_TEXTURE2D(_BaseMap, sampler_BaseMap, a).rgb;
                half3 second = SAMPLE_TEXTURE2D(_BaseMap, sampler_BaseMap, b).rgb;
                half3 needles = lerp(first, second, blend);
                half3 soil = SAMPLE_TEXTURE2D(_Soil, sampler_BaseMap, p * .38 + shift).rgb;
                half edge = (macro - .46h) * 1.15h + (detail - .46h) * .73h + (first.r - second.r) * 1.7h;
                half worn = 1 - smoothstep(-.64h, .38h, distanceToTrack + edge);
                half3 damp = lerp(half3(.52,.56,.58), half3(1.05,1,.93), smoothstep(.1h,.69h,macro));
                half3 normalA = SampleNormal(a, TEXTURE2D_ARGS(_BumpMap, sampler_BumpMap), _BumpScale);
                half3 normalB = SampleNormal(b, TEXTURE2D_ARGS(_BumpMap, sampler_BumpMap), _BumpScale);
                normalB.xy = half2(normalB.y, -normalB.x);

                surface = (SurfaceData)0;
                surface.albedo = lerp(needles * damp * _BaseColor.rgb, soil * half3(1.36,1.22,1.05), worn * .87h);
                surface.normalTS = normalize(lerp(normalA, normalB, blend));
                surface.normalTS = normalize(lerp(surface.normalTS, half3(0,0,1), worn * .70h));
                surface.smoothness = (1 - SAMPLE_TEXTURE2D(_Roughness, sampler_BaseMap, a).r) * _Smoothness;
                surface.occlusion = lerp(.75h,1.0h,saturate(macro * 1.6h));
                surface.alpha = 1;
            }

            half4 FloorFragment(Varyings input, FRONT_FACE_TYPE face : FRONT_FACE_SEMANTIC) : SV_Target
            {
                UNITY_SETUP_INSTANCE_ID(input);
                UNITY_SETUP_STEREO_EYE_INDEX_POST_VERTEX(input);
                SurfaceData surface;
                #if defined(_ALPHATEST_ON)
                    InitializeStandardLitSurfaceData(input.uv, surface);
                    surface.smoothness *= 1 - SAMPLE_TEXTURE2D(_Roughness, sampler_BaseMap, input.uv).r;
                    input.normalWS *= IS_FRONT_VFACE(face, 1, -1);
                #else
                    Litter(input.positionWS.xz, input.uv.x, surface);
                #endif
                InputData lighting;
                InitializeInputData(input, surface.normalTS, lighting);
                InitializeBakedGIData(input, lighting);
                half4 result = UniversalFragmentPBR(lighting, surface);
                result.rgb = MixFog(result.rgb, lighting.fogCoord);
                return result;
            }
            ENDHLSL
        }
        UsePass "Universal Render Pipeline/Lit/ShadowCaster"
        UsePass "Universal Render Pipeline/Lit/DepthOnly"
        UsePass "Universal Render Pipeline/Lit/DepthNormals"
    }
}
