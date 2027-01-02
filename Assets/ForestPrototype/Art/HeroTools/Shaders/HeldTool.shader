Shader "CCF/Held Tool"
{
    // A lit metal, rubber and glass surface for equipment in the player's hand.
    // It uses the nearest 2% of the depth range, so a branch or trunk that the
    // player walks up to never cuts through the tool, while the tool still
    // sorts against itself. It casts no shadow and stays out of the depth
    // prepass, so ambient occlusion from the wood behind never prints on it.
    // It is drawn just after the solid world (queue above 2500), because the
    // rack walk draws only what is already in that prepass before then.
    Properties
    {
        [MainTexture] _BaseMap("Colour", 2D) = "white" {}
        [MainColor] _BaseColor("Tint", Color) = (1,1,1,1)
        [Normal] _BumpMap("Normal", 2D) = "bump" {}
        _BumpScale("Relief", Range(0,2)) = 1
        _MetallicGlossMap("Metal (red), smoothness (alpha)", 2D) = "white" {}
        _Smoothness("Smoothness", Range(0,1)) = 1
        _OcclusionMap("Occlusion", 2D) = "white" {}
        _OcclusionStrength("Occlusion strength", Range(0,1)) = 1
    }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry+501" "UniversalMaterialType"="Lit" }
        Pass
        {
            Name "ForwardLit"
            Tags { "LightMode"="UniversalForwardOnly" }
            Cull Back ZWrite On
            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex HeldVertex
            #pragma fragment HeldFragment
            #pragma multi_compile_local_fragment _ _PLANTING_SOIL
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE _MAIN_LIGHT_SHADOWS_SCREEN
            #pragma multi_compile_fragment _ _SHADOWS_SOFT _SHADOWS_SOFT_LOW _SHADOWS_SOFT_MEDIUM _SHADOWS_SOFT_HIGH
            #pragma multi_compile _ _CLUSTER_LIGHT_LOOP
            #define _NORMALMAP 1
            #define _METALLICSPECGLOSSMAP 1
            #define _OCCLUSIONMAP 1
            #include "Packages/com.unity.render-pipelines.universal/Shaders/LitInput.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/Shaders/LitForwardPass.hlsl"
            #include "HeldDepth.hlsl"

            // The same transplant material goes from the pouch into the
            // ground. Only a seated stem needs normal world depth.
            float _Planted;

            Varyings HeldVertex(Attributes input)
            {
                Varyings output = LitPassVertex(input);
                if (_Planted < .5) output.positionCS = NearestDepth(output.positionCS);
                return output;
            }

            float4 _SoilPlane;

            half4 HeldFragment(Varyings input) : SV_Target
            {
                #if defined(_PLANTING_SOIL)
                    clip(dot(float4(input.positionWS, 1), _SoilPlane));
                #endif
                SurfaceData surface;
                InitializeStandardLitSurfaceData(input.uv, surface);
                InputData lighting;
                InitializeInputData(input, surface.normalTS, lighting);
                InitializeBakedGIData(input, lighting);
                return half4(UniversalFragmentPBR(lighting, surface).rgb, 1);
            }
            ENDHLSL
        }
    }
}
