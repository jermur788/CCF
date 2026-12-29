// Tag only visible fragments of the rack's low plants, after opaque drawing.
// Cutout holes and plants hidden by a solid trunk have a different depth.
Shader "CCF/Rack Ring Cover"
{
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "Queue"="Transparent-10" }
        Pass
        {
            ColorMask 0
            Cull Off ZWrite Off ZTest Equal
            Stencil { Ref 1 WriteMask 1 Comp Always Pass Replace }
            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex Vert
            #pragma fragment Frag
            #pragma multi_compile_instancing
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

            struct Attributes
            {
                float3 position : POSITION;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            float4 Vert(Attributes input) : SV_POSITION
            {
                UNITY_SETUP_INSTANCE_ID(input);
                return TransformObjectToHClip(input.position);
            }

            half4 Frag() : SV_Target { return 0; }
            ENDHLSL
        }
    }
}
