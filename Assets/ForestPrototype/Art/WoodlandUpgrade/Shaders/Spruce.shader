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
        [Toggle(_ROOT_MOSS)] _RootMoss("Standing bark", Float) = 0
        _Moss("Root moss", 2D) = "black" {}
        _Relief("Moss breakup", 2D) = "gray" {}
        [Toggle(_ALPHATEST_ON)] _AlphaClip("Foliage cutout", Float) = 0
        _Cutoff("Alpha threshold", Range(0,1)) = 0.45
        [Enum(UnityEngine.Rendering.CullMode)] _Cull("Cull", Float) = 2
        [PerRendererData] _TreeData("Stem fit, light, bark offset, warmth", Vector) = (1,1,0,0)
        [PerRendererData] _PruneCut("Pruning height in metres and mesh space", Vector) = (0,0,0,0)
        [PerRendererData] _RootGround("Soil plane and rack moss selection", Vector) = (0,0,0,0)
        [PerRendererData] _RootSlope("Ground slope east and north", Vector) = (0,0,0,0)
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
            UNITY_DEFINE_INSTANCED_PROP(float4, _RootSlope)
            UNITY_DEFINE_INSTANCED_PROP(float4, _PruneCut)
            #if !defined(_ALPHATEST_ON)
                UNITY_DEFINE_INSTANCED_PROP(float4, _RootGround)
            #endif
        UNITY_INSTANCING_BUFFER_END(Spruce)

        // The GLB splits the stem across Trunk and Crown. Both sides of the
        // joint use the same radial fit, in metres above the same soil pivot.
        // Leave the outer boughs at the simulation's full crown radius.
        void FitStem(inout float4 positionOS, float2 collar)
        {
            // UV4 holds the branch attachment height and a dead-limb flag.
            // All vertices of a cut limb collapse together in every pass.
            float2 cut = UNITY_ACCESS_INSTANCED_PROP(Spruce, _PruneCut).xy;
            if (cut.x > 0 && collar.y > 0 && collar.x <= cut.y)
            {
                positionOS.xyz = 0;
                return;
            }
            float fit = UNITY_ACCESS_INSTANCED_PROP(Spruce, _TreeData).x;
            float bough = smoothstep(0.35, 1.15, length(positionOS.xz));
            positionOS.xz *= lerp(fit, 1, bough);

            // On a hill the roots run down and up the slope with the soil, while the trunk above them stays plumb:
            // the whole slope at the soil, none of it from 0.8 m up (WoodlandSpruce.Root). Flat ground is all zeros.
            float2 slope = UNITY_ACCESS_INSTANCED_PROP(Spruce, _RootSlope).xy;
            UNITY_BRANCH if (any(slope))
            {
                float4x4 toWorld = GetObjectToWorldMatrix();
                float tall = toWorld._m11;
                float2 reach = mul(toWorld, float4(positionOS.x, 0, positionOS.z, 0)).xz;
                positionOS.y += dot(slope, reach) * (1 - smoothstep(0, .8, positionOS.y * tall)) / tall;
            }
        }
        ENDHLSL

        Pass
        {
            Name "ForwardLit"
            Tags { "LightMode"="UniversalForwardOnly" }
            HLSLPROGRAM
            #pragma vertex SpruceVertex
            #pragma shader_feature_local_vertex _BANK_ATLAS
            #pragma shader_feature_local_fragment _PROJECT_BARK
            #pragma shader_feature_local_fragment _ROOT_MOSS
            #pragma fragment SpruceFragment
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE _MAIN_LIGHT_SHADOWS_SCREEN
            #pragma multi_compile_fragment _ _SHADOWS_SOFT _SHADOWS_SOFT_LOW _SHADOWS_SOFT_MEDIUM _SHADOWS_SOFT_HIGH
            #pragma multi_compile_fragment _ _SCREEN_SPACE_OCCLUSION
            #pragma multi_compile _ _CLUSTER_LIGHT_LOOP
            #include_with_pragmas "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Fog.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/Shaders/LitForwardPass.hlsl"
            TEXTURE2D(_Roughness);
            #include "WoodlandMoss.hlsl"

            // Spray marks can inherit bark properties but use the cutout pass.
            #if defined(_ROOT_MOSS) && !defined(_ALPHATEST_ON)
            TEXTURE2D(_Moss);
            TEXTURE2D(_Relief);
            void RootMoss(float3 p, half3 normal, half3 tint, inout SurfaceData surface, inout half contact)
            {
                // The walk sends one decision for every distance of the model.
                // Zero is reserved for displays outside the walk.
                float4 ground = UNITY_ACCESS_INSTANCED_PROP(Spruce, _RootGround);
                bool rack = ground.w != 0;
                if (rack) surface.albedo *= tint;
                UNITY_BRANCH if (ground.w < 0) return;
                float soil = rack ? dot(ground.xy, p.xz) + ground.z : GetObjectToWorldMatrix()._m13;
                float height = p.y - soil;
                UNITY_BRANCH if (height > 1.18) return;

                // Shared across the fitted parts of one tree, independent of scale.
                float seed = UNITY_ACCESS_INSTANCED_PROP(Spruce, _TreeData).z;
                half shade = saturate(.5h - .5h * dot(normal, _MainLightPosition.xyz));
                float2 uv = p.xz + height * float2(.53, -.71);
                // Let the larger patches climb with the grain. Projecting
                // both masks diagonally can leave a stripe around a pale bole.
                float2 reachUV = rack ? p.xz * 1.12 + height * float2(.08, -.12) : uv * .71;
                half patches = SAMPLE_TEXTURE2D(_Relief, sampler_BaseMap, reachUV).r;
                half flecks = SAMPLE_TEXTURE2D(_Relief, sampler_BaseMap, (p.zx + height * float2(.18, .63)) * 3.2).r;
                half3 moss = SAMPLE_TEXTURE2D(_Moss, sampler_BaseMap, rack ? MossUV(uv) : uv * 1.58).rgb;
                half edge = .06h + .41h * seed + .33h * shade
                    + (patches - .46h) * 1.3h + (flecks - .46h) * .63h + (moss.g - .13h) * .69h;
                half cover = smoothstep(-.13h, .12h, edge - height) * (1 - smoothstep(.89h, 1.18h, height));
                if (rack)
                {
                    // The bark meets the apron even on a face with little moss above it.
                    half foot = 1 - smoothstep(.055h, .29h, height);
                    WoodlandMoss(moss, max(foot, cover * .95h), surface);
                    contact = foot;
                    return;
                }
                // Keep the older displays and their vertex tint unchanged.
                half3 velvet = moss * half3(1.25h, 1.04h, 1.14h) + half3(.012h, .018h, .009h);
                surface.albedo = lerp(surface.albedo, velvet, .88h * cover);
                surface.smoothness = lerp(surface.smoothness, .075h, cover);
            }
            #endif

            #if defined(_PROJECT_BARK)
            // The older beech has very small bark UV islands. Sample the Pass 5
            // maps in metres on three planes so the grain also follows the forks.
            half3 BeechBark(float3 p, half3 n, inout SurfaceData surface)
            {
                half3 weights = n * n;
                weights *= weights;
                weights /= dot(weights, half3(1, 1, 1));
                half3 x = SAMPLE_TEXTURE2D(_BaseMap, sampler_BaseMap, p.zy).rgb;
                half3 y = SAMPLE_TEXTURE2D(_BaseMap, sampler_BaseMap, p.xz).rgb;
                half3 z = SAMPLE_TEXTURE2D(_BaseMap, sampler_BaseMap, p.xy).rgb;
                surface.albedo = (weights.x * x + weights.y * y + weights.z * z) * _BaseColor.rgb;

                half2 a = SampleNormal(p.zy, TEXTURE2D_ARGS(_BumpMap, sampler_BumpMap), _BumpScale).xy;
                half2 b = SampleNormal(p.xz, TEXTURE2D_ARGS(_BumpMap, sampler_BumpMap), _BumpScale).xy;
                half2 c = SampleNormal(p.xy, TEXTURE2D_ARGS(_BumpMap, sampler_BumpMap), _BumpScale).xy;
                half3 detail = weights.x * half3(0, a.y, a.x) + weights.y * half3(b.x, 0, b.y)
                    + weights.z * half3(c.x, c.y, 0);
                return normalize(n + detail - n * dot(detail, n));
            }
            #endif

            Varyings SpruceVertex(Attributes input, half4 colour : COLOR,
                float2 collar : TEXCOORD3, out half3 tint : TEXCOORD9)
            {
                UNITY_SETUP_INSTANCE_ID(input);
                float4 style = UNITY_ACCESS_INSTANCED_PROP(Spruce, _TreeData);
                FitStem(input.positionOS, collar);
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
                #if defined(_ALPHATEST_ON)
                    input.normalWS *= IS_FRONT_VFACE(face, 1, -1);
                #endif
                // Monochrome bark and the glTF bank atlas share this channel.
                half rough = SAMPLE_TEXTURE2D(_Roughness, sampler_BaseMap, input.uv).g;
                surface.smoothness *= 1 - rough;

                InputData lighting;
                InitializeInputData(input, surface.normalTS, lighting);
                #if defined(_PROJECT_BARK)
                    float3 p = input.positionWS * _BaseMap_ST.xyx;
                    lighting.normalWS = BeechBark(p, normalize(input.normalWS), surface);
                #endif
                #if defined(_ROOT_MOSS) && !defined(_ALPHATEST_ON)
                    half contact = 0;
                    RootMoss(input.positionWS, normalize(input.normalWS), tint, surface, contact);
                    if (UNITY_ACCESS_INSTANCED_PROP(Spruce, _RootGround).w == 0) surface.albedo *= tint;
                #else
                    surface.albedo *= tint;
                #endif
                InitializeBakedGIData(input, lighting);
                #if defined(_ROOT_MOSS) && !defined(_ALPHATEST_ON)
                    MossContact(contact, lighting, surface);
                #endif
                #if defined(_ALPHATEST_ON)
                    // Diffuse sky fill and a little sunlight through the back of a spray.
                    Light sun = GetMainLight(lighting.shadowCoord);
                    half through = saturate(-dot(lighting.normalWS, sun.direction));
                    half3 sky = SampleSH(half3(0,1,0));
                    lighting.bakedGI = lerp(lighting.bakedGI, sky, 0.35h);
                    surface.emission = surface.albedo * (0.055h + 0.26h * through * sun.color * sun.shadowAttenuation);
                #endif
                half4 result = UniversalFragmentPBR(lighting, surface);
                result.rgb *= RackFloorLight(input.positionWS);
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
            Varyings SpruceShadow(Attributes input, float2 collar : TEXCOORD3)
            {
                UNITY_SETUP_INSTANCE_ID(input);
                FitStem(input.positionOS, collar);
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
            Varyings SpruceDepth(Attributes input, float2 collar : TEXCOORD3)
            {
                UNITY_SETUP_INSTANCE_ID(input);
                FitStem(input.position, collar);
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
            Varyings SpruceNormal(Attributes input, float2 collar : TEXCOORD3)
            {
                UNITY_SETUP_INSTANCE_ID(input);
                FitStem(input.positionOS, collar);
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
