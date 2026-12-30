// The physical tubes still cast their original shadows. Only a sub-pixel
// silhouette gets a wider sampling footprint in the colour pass.
Shader "CCF/Rack/Sitka deadwood"
{
    Properties
    {
        [MainTexture] _BaseMap("Bark", 2D) = "white" {}
        _BaseColor("Tint", Color) = (1,1,1,1)
        _Smoothness("Smoothness", Range(0,1)) = .15
        [PerRendererData] _TreeData("Tree variation", Vector) = (1,1,0,0)
        [PerRendererData] _PruneCut("Pruning height", Vector) = (0,0,0,0)
    }
    SubShader
    {
        Tags { "Queue"="Transparent-50" "RenderType"="Transparent" "RenderPipeline"="UniversalPipeline" }
        Pass
        {
            ZWrite Off
            Blend SrcAlpha OneMinusSrcAlpha
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #pragma multi_compile_instancing
            #include_with_pragmas "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Fog.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"

            TEXTURE2D(_BaseMap);
            SAMPLER(sampler_BaseMap);
            CBUFFER_START(UnityPerMaterial)
                half4 _BaseColor;
            CBUFFER_END
            UNITY_INSTANCING_BUFFER_START(Wood)
                UNITY_DEFINE_INSTANCED_PROP(float4, _TreeData)
                UNITY_DEFINE_INSTANCED_PROP(float4, _PruneCut)
            UNITY_INSTANCING_BUFFER_END(Wood)

            struct Input
            {
                float3 position : POSITION;
                float3 normal : NORMAL;
                half4 colour : COLOR;
                float2 uv : TEXCOORD0;
                float4 tube : TEXCOORD2;
                float2 collar : TEXCOORD3;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };
            struct Output
            {
                float4 position : SV_POSITION;
                float2 uv : TEXCOORD0;
                half4 light : TEXCOORD1;
                float2 coverage : TEXCOORD2;
            };

            Output Vert(Input v)
            {
                UNITY_SETUP_INSTANCE_ID(v);
                Output o = (Output)0;
                float2 cut = UNITY_ACCESS_INSTANCED_PROP(Wood, _PruneCut).xy;
                if (cut.x > 0 && v.collar.x <= cut.y) return o;
                float4 style = UNITY_ACCESS_INSTANCED_PROP(Wood, _TreeData);
                float3 p = TransformObjectToWorld(v.position);
                float3 normal = TransformObjectToWorldNormal(v.normal);
                float3 axis = TransformObjectToWorldDir(v.tube.xyz);
                float3 across = SafeNormalize(cross(axis, GetWorldSpaceViewDir(p)));
                float depth = max(.01, -TransformWorldToView(p).z);
                float pixels = .5 * _ScreenParams.y * abs(UNITY_MATRIX_P._m11) / depth;
                float radius = length(TransformObjectToWorldDir(v.normal * v.tube.w, false)) * pixels;
                // Even a triangular section reaches only half its radius on
                // one side. Make room for a filter one pixel either side.
                float footprint = max(radius, 1.65);
                float side = dot(normal, across);
                p += across * (side * (footprint - radius) / pixels);
                o.coverage = float2(side * footprint, radius);
                o.position = TransformWorldToHClip(p);
                o.uv = v.uv + float2(0, style.z);
                Light sun = GetMainLight();
                half3 diffuse = SampleSH(normal) + sun.color * saturate(dot(normal, sun.direction));
                o.light.rgb = diffuse * v.colour.rgb * style.y * half3(1 + style.w, 1, 1 - style.w);
                o.light.a = ComputeFogFactor(o.position.z);
                return o;
            }

            half4 Frag(Output i) : SV_Target
            {
                half3 bark = SAMPLE_TEXTURE2D(_BaseMap, sampler_BaseMap, i.uv).rgb;
                float distance = abs(i.coverage.x);
                float radius = i.coverage.y;
                float alpha = saturate(radius + .65 - distance) * saturate(2 * radius);
                return half4(MixFog(bark * _BaseColor.rgb * i.light.rgb, i.light.a), alpha);
            }
            ENDHLSL
        }
        UsePass "CCF/Woodland/Spruce/ShadowCaster"
    }
}
