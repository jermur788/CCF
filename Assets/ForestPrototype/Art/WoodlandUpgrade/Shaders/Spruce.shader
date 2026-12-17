Shader "CCF/Woodland/Spruce"
{
    Properties
    {
        [MainTexture] _BaseMap("Colour and coverage", 2D) = "white" {}
        [MainColor] _BaseColor("Tint", Color) = (1,1,1,1)
        [Normal] _BumpMap("Normal", 2D) = "bump" {}
        _BumpScale("Relief", Range(0,2)) = 1
        _Roughness("Roughness (green)", 2D) = "black" {}
        _Smoothness("Smoothness", Range(0,1)) = 0.18
        [Toggle(_ALPHATEST_ON)] _AlphaClip("Foliage cutout", Float) = 0
        _Cutoff("Alpha threshold", Range(0,1)) = 0.45
        [Enum(UnityEngine.Rendering.CullMode)] _Cull("Cull", Float) = 2
        [PerRendererData] _TreeData("Stem fit, light, bark offset, warmth", Vector) = (1,1,0,0)
    }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "UniversalMaterialType"="Lit" }
        Cull [_Cull]
        ZWrite On

        HLSLINCLUDE
        #pragma target 3.5
        #pragma multi_compile_instancing
        #pragma multi_compile _ LOD_FADE_CROSSFADE
        #pragma shader_feature_local _ALPHATEST_ON
        #define _NORMALMAP 1
        #include "Packages/com.unity.render-pipelines.universal/Shaders/LitInput.hlsl"

        UNITY_INSTANCING_BUFFER_START(Spruce)
            UNITY_DEFINE_INSTANCED_PROP(float4, _TreeData)
        UNITY_INSTANCING_BUFFER_END(Spruce)

        // The GLB splits the stem across Trunk and Crown. Both sides of the
        // joint use the same radial fit, in metres above the same soil pivot.
        // Leave the outer boughs at the simulation's full crown radius.
        void FitStem(inout float4 positionOS)
        {
            float fit = UNITY_ACCESS_INSTANCED_PROP(Spruce, _TreeData).x;
            float bough = smoothstep(0.35, 1.15, length(positionOS.xz));
            positionOS.xz *= lerp(fit, 1, bough);
        }
        ENDHLSL

        Pass
        {
            Name "ForwardLit"
            Tags { "LightMode"="UniversalForwardOnly" }
            HLSLPROGRAM
            #pragma vertex SpruceVertex
            #pragma shader_feature_local_vertex _BANK_ATLAS
            #pragma fragment SpruceFragment
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE _MAIN_LIGHT_SHADOWS_SCREEN
            #pragma multi_compile_fragment _ _SHADOWS_SOFT _SHADOWS_SOFT_LOW _SHADOWS_SOFT_MEDIUM _SHADOWS_SOFT_HIGH
            #pragma multi_compile_fragment _ _SCREEN_SPACE_OCCLUSION
            #pragma multi_compile _ _CLUSTER_LIGHT_LOOP
            #include_with_pragmas "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Fog.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/Shaders/LitForwardPass.hlsl"
            TEXTURE2D(_Roughness);

            Varyings SpruceVertex(Attributes input, half4 colour : COLOR, out half3 tint : TEXCOORD9)
            {
                UNITY_SETUP_INSTANCE_ID(input);
                float4 style = UNITY_ACCESS_INSTANCED_PROP(Spruce, _TreeData);
                FitStem(input.positionOS);
                #if !defined(_ALPHATEST_ON)
                    input.texcoord.y += style.z;
                #endif
                // Keep the workshop's baked exposure and the darker root flare.
                #if defined(_BANK_ATLAS)
                    // The atlas and its vertex colours both bake a dark canopy.
                    // Under real stand shadows, keep some diffuse light between the layers.
                    colour.rgb = lerp(.35h, 1.18h, sqrt(saturate(colour.rgb)));
                #endif
                tint = colour.rgb * style.y * half3(1 + style.w, 1, 1 - style.w);
                return LitPassVertex(input);
            }

            half4 SpruceFragment(Varyings input, half3 tint : TEXCOORD9,
                FRONT_FACE_TYPE face : FRONT_FACE_SEMANTIC) : SV_Target
            {
                UNITY_SETUP_INSTANCE_ID(input);
                UNITY_SETUP_STEREO_EYE_INDEX_POST_VERTEX(input);
                #if defined(LOD_FADE_CROSSFADE)
                    LODFadeCrossFade(input.positionCS);
                #endif
                SurfaceData surface;
                InitializeStandardLitSurfaceData(input.uv, surface);
                surface.albedo *= tint;
                #if defined(_ALPHATEST_ON)
                    input.normalWS *= IS_FRONT_VFACE(face, 1, -1);
                #endif
                // Monochrome bark and the glTF bank atlas share this channel.
                half rough = SAMPLE_TEXTURE2D(_Roughness, sampler_BaseMap, input.uv).g;
                surface.smoothness *= 1 - rough;

                InputData lighting;
                InitializeInputData(input, surface.normalTS, lighting);
                InitializeBakedGIData(input, lighting);
                #if defined(_ALPHATEST_ON)
                    // Diffuse sky fill and a little sunlight through the back of a spray.
                    Light sun = GetMainLight(lighting.shadowCoord);
                    half through = saturate(-dot(lighting.normalWS, sun.direction));
                    half3 sky = SampleSH(half3(0,1,0));
                    lighting.bakedGI = lerp(lighting.bakedGI, sky, 0.35h);
                    surface.emission = surface.albedo * (0.055h + 0.26h * through * sun.color * sun.shadowAttenuation);
                #endif
                half4 result = UniversalFragmentPBR(lighting, surface);
                result.rgb = MixFog(result.rgb, lighting.fogCoord);
                return result;
            }
            ENDHLSL
        }

        Pass
        {
            Name "ShadowCaster"
            Tags { "LightMode"="ShadowCaster" }
            ColorMask 0
            HLSLPROGRAM
            #pragma vertex SpruceShadow
            #pragma fragment ShadowPassFragment
            #include "Packages/com.unity.render-pipelines.universal/Shaders/ShadowCasterPass.hlsl"
            Varyings SpruceShadow(Attributes input)
            {
                UNITY_SETUP_INSTANCE_ID(input);
                FitStem(input.positionOS);
                return ShadowPassVertex(input);
            }
            ENDHLSL
        }

        Pass
        {
            Name "DepthOnly"
            Tags { "LightMode"="DepthOnly" }
            ColorMask R
            HLSLPROGRAM
            #pragma vertex SpruceDepth
            #pragma fragment DepthOnlyFragment
            #include "Packages/com.unity.render-pipelines.universal/Shaders/DepthOnlyPass.hlsl"
            Varyings SpruceDepth(Attributes input)
            {
                UNITY_SETUP_INSTANCE_ID(input);
                FitStem(input.position);
                return DepthOnlyVertex(input);
            }
            ENDHLSL
        }

        Pass
        {
            Name "DepthNormals"
            Tags { "LightMode"="DepthNormalsOnly" }
            HLSLPROGRAM
            #pragma vertex SpruceNormal
            #pragma fragment SpruceNormalFragment
            #include "Packages/com.unity.render-pipelines.universal/Shaders/LitDepthNormalsPass.hlsl"
            Varyings SpruceNormal(Attributes input)
            {
                UNITY_SETUP_INSTANCE_ID(input);
                FitStem(input.positionOS);
                #if !defined(_ALPHATEST_ON)
                    input.texcoord.y += UNITY_ACCESS_INSTANCED_PROP(Spruce, _TreeData).z;
                #endif
                return DepthNormalsVertex(input);
            }
            void SpruceNormalFragment(Varyings input, FRONT_FACE_TYPE face : FRONT_FACE_SEMANTIC,
                out half4 normal : SV_Target)
            {
                input.normalWS *= IS_FRONT_VFACE(face, 1, -1);
                DepthNormalsFragment(input, normal);
            }
            ENDHLSL
        }
    }
}
