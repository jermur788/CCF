// The walk primes opaque depth before shading it. Keep the distant trees
// just after that work, before rings and thin wood. A single cutout pass
// writes depth so each tree still hides the ones behind it.
Shader "CCF/Rack/Surround"
{
    Properties
    {
        [MainTexture] _BaseMap("Colour and coverage", 2D) = "white" {}
        _BaseColor("Tint", Color) = (1,1,1,1)
        _Cutoff("Alpha threshold", Float) = 0
        _Cull("Cull mode", Float) = 2
        [PerRendererData] _TreeData("Tree variation", Vector) = (1,1,0,0)
    }
    SubShader
    {
        Tags { "Queue"="Transparent-499" "RenderType"="TransparentCutout" "RenderPipeline"="UniversalPipeline" }
        Pass
        {
            Cull [_Cull]
            ZWrite On
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #pragma multi_compile_instancing
            #include_with_pragmas "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Fog.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"

            TEXTURE2D(_BaseMap);
            SAMPLER(sampler_linear_repeat);
            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor;
                float _Cutoff;
            CBUFFER_END
            UNITY_INSTANCING_BUFFER_START(Edge)
                UNITY_DEFINE_INSTANCED_PROP(float4, _TreeData)
            UNITY_INSTANCING_BUFFER_END(Edge)

            struct Input
            {
                float3 position : POSITION;
                float3 normal : NORMAL;
                half4 colour : COLOR;
                float2 uv : TEXCOORD0;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };
            struct Output
            {
                float4 position : SV_POSITION;
                float2 uv : TEXCOORD0;
                half4 light : TEXCOORD1;
            };

            Output Vert(Input v)
            {
                UNITY_SETUP_INSTANCE_ID(v);
                float4 style = UNITY_ACCESS_INSTANCED_PROP(Edge, _TreeData);
                Output o;
                o.position = TransformObjectToHClip(v.position);
                // Only bark tiles. Moving a spray's UVs would cut holes in its silhouette.
                o.uv = v.uv + float2(0, _Cutoff == 0 ? style.z : 0);
                float3 normal = TransformObjectToWorldNormal(v.normal);
                half sky = saturate(.6h + .4h * normal.y);
                half3 diffuse = SampleSH(half3(0,1,0)) * (.5h + .55h * sky);
                Light sun = GetMainLight();
                diffuse += sun.color * (.16h + .26h * saturate(dot(normal, sun.direction)));
                half3 tint = style.y * half3(1 + style.w, 1, 1 - style.w);
                o.light.rgb = v.colour.rgb * _BaseColor.rgb * tint * diffuse;
                o.light.a = ComputeFogFactor(o.position.z);
                return o;
            }

            half4 Frag(Output i) : SV_Target
            {
                half4 colour = SAMPLE_TEXTURE2D(_BaseMap, sampler_linear_repeat, i.uv);
                clip(colour.a - _Cutoff);
                return half4(MixFog(colour.rgb * i.light.rgb, i.light.a), 1);
            }
            ENDHLSL
        }
    }
}
