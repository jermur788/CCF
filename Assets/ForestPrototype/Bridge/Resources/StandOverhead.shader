Shader "Hidden/CCF/StandOverhead"
{
    Properties
    {
        _Albedo ("Colour", 2D) = "white" {}
        _Bump ("Normal", 2D) = "bump" {}
        _Ruts ("Racks", 2D) = "white" {}
        _Tile ("Floor tile (m)", Float) = 4
        _Tone ("Floor tint", Vector) = (1,1,1,1)
        _Track ("Plain rack colour (w = 1 to use it)", Vector) = (0,0,0,0)
    }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" }
        Cull Off
        HLSLINCLUDE
        #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"

        sampler2D _Albedo, _Bump, _StandShadow, _Ruts;
        float4 _StandBounds, _StandFrame, _Stem, _Tint, _Strip;
        float _Threshold, _Strength, _Foliage, _Trunk, _Surface, _Tile;
        float4 _Tone, _Track;

        struct Input
        {
            float3 pos : POSITION;
            float3 normal : NORMAL;
            float2 uv : TEXCOORD0;
            float4 colour : COLOR;
        };
        struct Pixel
        {
            float4 clipPos : SV_POSITION;
            float3 world : TEXCOORD0;
            float3 normal : TEXCOORD1;
            float2 uv : TEXCOORD2;
            float3 colour : TEXCOORD3;
        };

        // Stand Map coordinates are east, height, north. Texture V increases northwards.
        float4 Project(float2 uv, float height)
        {
            #if UNITY_UV_STARTS_AT_TOP
            uv.y = 1 - uv.y;
            #endif
            float depth = (height + 2) / 64;
            #if !UNITY_REVERSED_Z
            depth = lerp(1, UNITY_NEAR_CLIP_VALUE, depth);
            #endif
            return float4(uv * 2 - 1, depth, 1);
        }

        // Shear along sunlight onto the ground plane. Allow room for the shadow beyond the edge.
        float2 ShadowUV(float3 world)
        {
            return (world.xz + world.y * float2(.62,.38) - _StandBounds.xy + 4) / (_StandBounds.zw + 22);
        }

        Pixel Tree(Input v)
        {
            Pixel o;
            // Fitted forms follow the stem profile. The two planted oak models
            // instead blend the trunk into the separately scaled crown at the joint.
            if (_Stem.w == 0)
                v.pos.xz *= lerp(_Stem.x, 1, smoothstep(.35, 1.15, length(v.pos.xz)));
            else if (_Trunk > 0)
            {
                v.pos.xz *= lerp(float2(1,1), _Stem.xz, saturate(3 * v.pos.y / _Stem.w - 2));
                v.pos.y += max(0, v.pos.y) * (_Stem.y - 1);
            }
            o.world = TransformObjectToWorld(v.pos) * float3(1,1,-1);
            o.normal = TransformObjectToWorldNormal(v.normal) * float3(1,1,-1);
            o.colour = v.colour.rgb * (_Foliage > 0 ? _Tint.rgb : float3(1,1,1));
            o.uv = v.uv;
            o.clipPos = Project((o.world.xz - _StandFrame.xy) / _StandFrame.zw, o.world.y);
            return o;
        }

        Pixel Sun(Input v)
        {
            Pixel o = Tree(v);
            o.clipPos = Project(ShadowUV(o.world), o.world.y);
            return o;
        }

        float4 Albedo(float2 uv)
        {
            float4 c = tex2D(_Albedo, float2(uv.x, 1 - uv.y));
            clip(c.a - _Threshold);
            return c;
        }
        float Cast(Pixel i) : SV_Target
        {
            Albedo(i.uv);
            return i.world.y;
        }

        float SunVisibility(float3 world, float3 n)
        {
            float2 uv = ShadowUV(world + .04 * n);
            float lit = 0;
            [unroll] for (int x = -1; x <= 1; x++)
            [unroll] for (int y = -1; y <= 1; y++)
                lit += step(tex2D(_StandShadow, uv + float2(x,y) * (1.5 / 2048)).r, world.y + .10);
            return lit / 9;
        }

        // Adapter's hemisphere, sun and fill colours in linear light, with their intensities applied.
        float3 Light(float3 world, float3 n, bool receiveShadow)
        {
            float3 sky = lerp(float3(.19849,.22716,.08748), float3(.84235,1.08939,1.35), n.y * .5 + .5);
            float3 fill = float3(.21882,.28841,.3835) * saturate(dot(n, normalize(float3(55,40,45))));
            float3 sun = float3(3.15,2.90298,2.34802) * saturate(dot(n, normalize(float3(-.62,1,-.38))));
            // Stand Map needles cast shadows in the Sun pass, but only wood and soil receive them.
            if (receiveShadow) sun *= SunVisibility(world, n);
            return (sky + fill + sun) / PI;
        }

        float4 Shade(Pixel i) : SV_Target
        {
            float3 albedo = Albedo(i.uv).rgb;
            float3 n = normalize(i.normal);
            // Only cutout leaves and needles skip received shadows. The
            // untextured cluster crowns receive them in the Stand Map.
            bool cutout = _Threshold > 0;
            float face = n.y < 0 ? -1 : 1;
            n *= face;
            // Cotangent frame from the same unflipped UVs as the glTF normal maps.
            float3 dx = ddx(i.world), dy = ddy(i.world);
            float2 du = ddx(i.uv), dv = ddy(i.uv);
            float3 a = cross(dy, n), b = cross(n, dx);
            float3 t = a * du.x + b * dv.x, v = a * du.y + b * dv.y;
            float scale = rsqrt(max(1e-12, max(dot(t,t), dot(v,v))));
            // Three flips both tangent axes on back faces. North is +Z here instead of -Z,
            // so the cross products above also have the opposite handedness.
            scale *= -face;
            float3 bump = tex2D(_Bump, float2(i.uv.x, 1 - i.uv.y)).rgb * 2 - 1;
            if (_Strength > 0) n = normalize(n * bump.z + (t * bump.x + v * bump.y) * (_Strength * scale));
            return float4(albedo * i.colour * Light(i.world, n, !cutout), 1);
        }

        Pixel Floor(Input v)
        {
            Pixel o = (Pixel)0;
            o.world.xz = _Strip.xy + v.pos.xy * _Strip.zw;
            o.clipPos = Project((o.world.xz - _StandFrame.xy) / _StandFrame.zw, 0);
            return o;
        }

        float4 Soil(Pixel i) : SV_Target
        {
            float2 p = i.world.xz - _StandBounds.xy;
            float3 soil = tex2D(_Albedo, p / _Tile).rgb * _Tone.rgb;
            if (_Surface == 1) soil *= float3(.39676,.43415,.38133);
            if (_Surface >= 2)
            {
                clip(min(p, _StandBounds.zw - p));
                float2 uv = _Surface == 2 ? float2(i.world.x - _Strip.x, p.y) : float2(i.world.z - _Strip.y, p.x);
                soil = tex2D(_Ruts, uv / 4).rgb;
                // Plain earth with two narrow ruts, 1.75 m apart.
                if (_Track.w > 0)
                    soil = _Track.rgb * (.56 + .44 * smoothstep(.05, .14, abs(abs(uv.x - 2) - .875)));
            }
            return float4(soil * Light(i.world, float3(0,1,0), true), 1);
        }
        ENDHLSL
        Pass
        {
            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex Sun
            #pragma fragment Cast
            ENDHLSL
        }
        Pass
        {
            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex Tree
            #pragma fragment Shade
            ENDHLSL
        }
        Pass
        {
            HLSLPROGRAM
            #pragma target 3.5
            #pragma vertex Floor
            #pragma fragment Soil
            ENDHLSL
        }
    }
}
