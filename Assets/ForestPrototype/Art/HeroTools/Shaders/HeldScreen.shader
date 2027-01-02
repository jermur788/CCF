Shader "CCF/Held Tool Screen"
{
    // The tablet's live display. It glows by itself, so forest shade never dims it.
    // Drawn with the tablet round it: see HeldTool.shader for the queue.
    Properties
    {
        [MainTexture] _MainTex ("Display", 2D) = "black" {}
        [Toggle] _Turned ("Tablet held upright", Float) = 0
        [HideInInspector] _Case ("Glass half size, bezel, depth", Vector) = (0,0,0,0)
        [HideInInspector] _CaseScale ("Case scale", Vector) = (1,1,1,0)
    }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry+501" }
        Pass
        {
            Tags { "LightMode"="UniversalForwardOnly" }
            Cull Back ZWrite On Offset -1, -1
            Blend SrcAlpha OneMinusSrcAlpha
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "HeldDepth.hlsl"
            TEXTURE2D(_MainTex);
            SAMPLER(sampler_MainTex);
            float _Turned;
            float4 _Case, _CaseScale;
            struct Varyings
            {
                float4 position : SV_POSITION;
                float2 uv : TEXCOORD0;
                float4 faces : TEXCOORD1;
            };
            Varyings Vert(float3 position : POSITION, float2 uv : TEXCOORD0)
            {
                Varyings o;
                o.position = NearestDepth(TransformObjectToHClip(position));
                // A tablet turned a quarter anticlockwise shows its page the right way up.
                o.uv = _Turned > 0.5 ? float2(1 - uv.y, uv.x) : uv;
                // The imported quad faces local +Z. Intersect the same camera ray
                // with the two parallel faces in metres, before the hand's scale.
                float3 eye = TransformWorldToObject(GetCameraPositionWS());
                float2 ray = (position.xy - eye.xy) / (eye.z - position.z);
                o.faces = float4(position.xy, position.xy + ray * _Case.w) * _CaseScale.xyxy;
                return o;
            }

            // Distance from the corner centres, with straight runs between them.
            float rounded(float2 p, float2 centres)
            {
                return length(max(abs(p) - centres, 0));
            }

            static const half3 graphite = half3(.007, .009, .009);
            half4 CaseColour(float4 faces)
            {
                const float radius = .0048;
                float2 centres = _Case.xy - radius;
                float outer = radius + _Case.z;
                float front = rounded(faces.xy, centres) - outer;
                float back = rounded(faces.zw, centres) - outer;
                float edge = min(front, back);
                float pixel = max(fwidth(edge), .00001);
                clip(.5 * pixel - edge);

                // A satin lip with a broad reflection towards the upper left.
                float2 normal = sign(faces.xy) * max(abs(faces.xy) - centres, 0) / outer;
                float sky = saturate(.52 + dot(normal, float2(-.37, .24)));
                float bevel = smoothstep(-.00175, -.00072, front) * (1 - smoothstep(-.00072, .0001, front));
                half3 lip = graphite + half3(.16, .18, .17) * bevel * (.13 + sky);
                half3 side = half3(.012, .016, .015) + .014 * sky;
                return half4(lerp(lip, side, smoothstep(-pixel, pixel, front)), saturate(.5 - edge / pixel));
            }

            half4 Frag(Varyings i) : SV_Target
            {
                if (_Case.w > 0) return CaseColour(i.faces);
                half3 page = SAMPLE_TEXTURE2D(_MainTex, sampler_MainTex, i.uv).rgb;
                // Match the rounded inner rim without changing page UVs or hit testing.
                float2 corner = abs(i.uv - .5) * float2(500, 800) - float2(235, 385);
                float rim = smoothstep(14.25, 15.75, length(max(corner, 0)));
                return half4(lerp(page, graphite, rim), 1);
            }
            ENDHLSL
        }
    }
}
